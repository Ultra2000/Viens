<?php

namespace Tests\Feature;

use App\Models\GiftIdea;
use App\Models\Guest;
use App\Models\Party;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartyGiftTest extends TestCase
{
    use RefreshDatabase;

    private User $host;

    private Party $party;

    protected function setUp(): void
    {
        parent::setUp();

        $this->host = User::factory()->device()->create();
        $this->party = Party::factory()->for($this->host, 'host')->create(['title' => 'Les 25 ans d’Inès']);
    }

    /** Active le cadeau en mode surprise, avec deux idées. */
    private function enableGift(): void
    {
        $this->party->update([
            'gift_enabled' => true,
            'gift_for' => 'Inès',
            'gift_goal' => 200,
            'gift_surprise' => true,
            'gift_url' => 'https://lydia-app.com/pots?id=abc',
        ]);
        $this->party->forceFill(['gift_key' => 'cle-des-complices'])->save();
        GiftIdea::factory()->for($this->party)->create(['label' => 'Appareil photo']);
        GiftIdea::factory()->for($this->party)->create(['label' => 'Platine vinyle']);
    }

    /** Un invité qui a répondu, avec son jeton. */
    private function guest(string $name = 'Yanis'): string
    {
        $guest = Guest::factory()->for($this->party)->make(['name' => $name]);
        $token = $guest->issueToken();
        $guest->save();

        return $token;
    }

    private function invitation(string $path = ''): string
    {
        return "/api/v1/invitations/{$this->party->code}".$path;
    }

    public function test_a_new_party_has_the_gift_off_and_in_surprise_mode(): void
    {
        Sanctum::actingAs($this->host);

        $this->postJson('/api/v1/parties', [
            'title' => 'Mon anniv', 'color' => 'lime', 'kind' => 'anniv', 'poll' => false,
            'dates' => [now()->addDays(5)->toIso8601String()], 'bringEnabled' => false, 'kittyEnabled' => false,
        ])->assertCreated()
            ->assertJsonPath('gift.enabled', false)
            ->assertJsonPath('gift.surprise', true);
    }

    public function test_host_turns_on_the_gift_and_gets_an_accomplice_link(): void
    {
        Sanctum::actingAs($this->host);

        $response = $this->patchJson("/api/v1/parties/{$this->party->id}/gift", [
            'enabled' => true,
            'for' => ' Inès ',
            'goal' => 200,
            'surprise' => true,
            'url' => 'https://lydia-app.com/pots?id=abc',
        ])->assertOk()
            ->assertJsonPath('gift.enabled', true)
            ->assertJsonPath('gift.for', 'Inès')
            ->assertJsonPath('gift.goal', 200)
            ->assertJsonPath('gift.raised', 0);

        $key = $this->party->fresh()->gift_key;
        $this->assertNotNull($key);
        $response->assertJsonPath('gift.accompliceUrl', $this->party->shareUrl().'?k='.$key);

        // La clé ne change pas quand on modifie autre chose.
        $this->patchJson("/api/v1/parties/{$this->party->id}/gift", ['goal' => 150])->assertOk();
        $this->assertSame($key, $this->party->fresh()->gift_key);
    }

    public function test_host_adds_ideas_without_duplicates_and_deletes_them(): void
    {
        Sanctum::actingAs($this->host);
        $url = "/api/v1/parties/{$this->party->id}/gift/ideas";

        $this->postJson($url, ['label' => 'Appareil photo'])->assertCreated()->assertJsonPath('gift.ideas.0.label', 'Appareil photo');
        $this->postJson($url, ['label' => ' appareil PHOTO '])->assertJsonValidationErrors(['label' => 'déjà dans la liste']);

        $idea = $this->party->giftIdeas()->first();
        $this->deleteJson("{$url}/{$idea->id}")->assertOk()->assertJsonCount(0, 'gift.ideas');
    }

    public function test_surprise_hides_the_gift_from_the_normal_link(): void
    {
        $this->enableGift();

        $this->getJson($this->invitation())->assertOk()->assertJsonPath('gift', null);

        $this->withHeader('X-Gift-Key', 'mauvaise-cle')->getJson($this->invitation())->assertJsonPath('gift', null);

        $this->flushHeaders();
        $this->withHeader('X-Gift-Key', 'cle-des-complices')->getJson($this->invitation())
            ->assertJsonPath('gift.for', 'Inès')
            ->assertJsonPath('gift.goal', 200)
            ->assertJsonCount(2, 'gift.ideas')
            ->assertJsonPath('gift.url', null)
            ->assertJsonMissingPath('gift.accompliceUrl');
    }

    public function test_without_surprise_everyone_sees_the_gift(): void
    {
        $this->enableGift();
        $this->party->update(['gift_surprise' => false]);

        $this->getJson($this->invitation())->assertJsonPath('gift.for', 'Inès');
    }

    public function test_guest_votes_and_declares_an_amount(): void
    {
        $this->enableGift();
        $token = $this->guest();
        $sarah = $this->guest('Sarah');
        [$photo, $vinyl] = $this->party->giftIdeas()->get()->all();

        $this->withHeaders(['X-Gift-Key' => 'cle-des-complices', 'X-Guest-Token' => $sarah])
            ->postJson($this->invitation('/gift'), ['ideaId' => $photo->id, 'amount' => 20])->assertOk();

        $this->withHeaders(['X-Gift-Key' => 'cle-des-complices', 'X-Guest-Token' => $token])
            ->postJson($this->invitation('/gift'), ['ideaId' => $vinyl->id, 'amount' => 15])
            ->assertOk()
            ->assertJsonPath('gift.raised', 35)
            ->assertJsonPath('gift.contributors', 2)
            ->assertJsonPath('gift.me', ['ideaId' => (string) $vinyl->id, 'amount' => 15])
            ->assertJsonPath('gift.ideas.1.mine', true)
            ->assertJsonPath('gift.ideas.0.votes', 1)
            ->assertJsonPath('gift.url', 'https://lydia-app.com/pots?id=abc');

        // Changer d'avis : 0 € = je ne participe plus, le vote reste.
        $this->withHeaders(['X-Gift-Key' => 'cle-des-complices', 'X-Guest-Token' => $token])
            ->postJson($this->invitation('/gift'), ['amount' => 0])
            ->assertJsonPath('gift.raised', 20)
            ->assertJsonPath('gift.me.amount', null)
            ->assertJsonPath('gift.me.ideaId', (string) $vinyl->id);
    }

    public function test_guest_must_have_answered_and_have_the_key(): void
    {
        $this->enableGift();
        $token = $this->guest();
        $idea = $this->party->giftIdeas()->first();

        $this->withHeader('X-Gift-Key', 'cle-des-complices')
            ->postJson($this->invitation('/gift'), ['amount' => 10])
            ->assertForbidden();

        $this->flushHeaders();
        $this->withHeader('X-Guest-Token', $token)
            ->postJson($this->invitation('/gift'), ['ideaId' => $idea->id])
            ->assertNotFound();
    }

    public function test_votes_close_once_the_host_chooses_an_idea(): void
    {
        $this->enableGift();
        $token = $this->guest();
        [$photo, $vinyl] = $this->party->giftIdeas()->get()->all();
        Sanctum::actingAs($this->host);

        $this->patchJson("/api/v1/parties/{$this->party->id}/gift", ['chosenIdeaId' => $photo->id])
            ->assertJsonPath('gift.chosenIdeaId', (string) $photo->id);
        $this->patchJson("/api/v1/parties/{$this->party->id}/gift", ['chosenIdeaId' => $vinyl->id])
            ->assertJsonPath('gift.chosenIdeaId', (string) $vinyl->id);
        $this->assertNull($photo->fresh()->chosen_at);

        $this->app['auth']->forgetGuards();

        $this->withHeaders(['X-Gift-Key' => 'cle-des-complices', 'X-Guest-Token' => $token])
            ->postJson($this->invitation('/gift'), ['ideaId' => $photo->id])
            ->assertJsonValidationErrors(['ideaId' => 'déjà choisi']);

        // La participation reste possible.
        $this->withHeaders(['X-Gift-Key' => 'cle-des-complices', 'X-Guest-Token' => $token])
            ->postJson($this->invitation('/gift'), ['amount' => 10])
            ->assertOk();
    }

    public function test_only_the_host_manages_the_gift(): void
    {
        $this->enableGift();
        $idea = $this->party->giftIdeas()->first();
        $other = Party::factory()->create();
        $otherIdea = GiftIdea::factory()->for($other)->create();
        Sanctum::actingAs(User::factory()->device()->create());

        $this->patchJson("/api/v1/parties/{$this->party->id}/gift", ['enabled' => false])->assertForbidden();
        $this->postJson("/api/v1/parties/{$this->party->id}/gift/ideas", ['label' => 'Truc'])->assertForbidden();
        $this->deleteJson("/api/v1/parties/{$this->party->id}/gift/ideas/{$idea->id}")->assertForbidden();

        Sanctum::actingAs($this->host);
        $this->deleteJson("/api/v1/parties/{$this->party->id}/gift/ideas/{$otherIdea->id}")->assertNotFound();
        $this->patchJson("/api/v1/parties/{$this->party->id}/gift", ['chosenIdeaId' => $otherIdea->id])
            ->assertJsonValidationErrors('chosenIdeaId');
    }

    public function test_guests_never_see_the_gift_in_my_parties(): void
    {
        $this->enableGift();
        $guestUser = User::factory()->device()->create();
        Guest::factory()->for($this->party)->for($guestUser)->create();
        Sanctum::actingAs($guestUser);

        $this->getJson('/api/v1/parties')->assertOk()->assertJsonPath('0.gift', null);
    }
}
