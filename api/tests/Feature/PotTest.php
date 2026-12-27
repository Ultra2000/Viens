<?php

namespace Tests\Feature;

use App\Models\Pot;
use App\Models\PotContribution;
use App\Models\PotIdea;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PotTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private Pot $pot;

    private PotIdea $camera;

    private PotIdea $plant;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->device()->create(['name' => 'Karim']);
        $this->pot = Pot::factory()->for($this->owner, 'owner')->create();
        $this->camera = PotIdea::factory()->for($this->pot)->create(['label' => 'Un appareil photo']);
        $this->plant = PotIdea::factory()->for($this->pot)->create(['label' => 'Une grande plante']);
    }

    private function url(string $path = ''): string
    {
        return "/api/v1/cagnottes/{$this->pot->code}".$path;
    }

    /**
     * @param  array<string, mixed>  $body
     */
    private function contribute(array $body, ?string $token = null): string
    {
        return $this->withHeaders($token ? ['X-Pot-Token' => $token] : [])
            ->postJson($this->url('/me'), $body)
            ->assertOk()
            ->json('potToken');
    }

    public function test_organizer_creates_a_pot_with_ideas(): void
    {
        Sanctum::actingAs($this->owner);

        $response = $this->postJson('/api/v1/pots', [
            'title' => '  Naissance de Jade  ',
            'for' => 'Jade',
            'occasion' => 'naissance',
            'color' => 'lilac',
            'goal' => 120,
            'url' => 'https://lydia-app.com/pots/jade',
            'deadlineOn' => '2027-01-10',
            'ideas' => ['Une poussette', 'Un mobile'],
        ])
            ->assertCreated()
            ->assertJsonPath('title', 'Naissance de Jade')
            ->assertJsonPath('for', 'Jade')
            ->assertJsonPath('occasion', 'naissance')
            ->assertJsonPath('goal', 120)
            ->assertJsonPath('deadlineOn', '2027-01-10')
            ->assertJsonPath('raised', 0)
            ->assertJsonCount(2, 'ideas')
            ->assertJsonPath('ideas.0.label', 'Une poussette')
            ->assertJsonPath('participants', []);

        $this->assertMatchesRegularExpression('/^[a-z2-9]{20}$/', $response->json('code'));
        $this->assertSame('https://kichill.com/k/'.$response->json('code'), $response->json('shareUrl'));
    }

    public function test_a_pot_needs_a_title_a_person_and_a_valid_link(): void
    {
        Sanctum::actingAs($this->owner);

        $this->postJson('/api/v1/pots', [
            'color' => 'pink',
            'occasion' => 'bapteme',
            'url' => 'pas un lien',
            'ideas' => ['Vélo', 'vélo'],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['title', 'for', 'occasion', 'url', 'ideas.1']);
    }

    public function test_only_the_organizer_manages_the_pot(): void
    {
        Sanctum::actingAs(User::factory()->device()->create());

        $this->getJson("/api/v1/pots/{$this->pot->id}")->assertForbidden();
        $this->postJson("/api/v1/pots/{$this->pot->id}/ideas", ['label' => 'Intrus'])->assertForbidden();
        $this->deleteJson("/api/v1/pots/{$this->pot->id}")->assertForbidden();
    }

    public function test_anyone_opens_the_link_without_an_account(): void
    {
        $this->getJson($this->url())
            ->assertOk()
            ->assertJsonPath('title', 'Le pot de départ de Léa')
            ->assertJsonPath('for', 'Léa')
            ->assertJsonPath('owner.name', 'Karim')
            ->assertJsonPath('isOwner', false)
            ->assertJsonPath('url', null)
            ->assertJsonPath('me', null)
            ->assertJsonPath('ideas.0.votes', 0)
            ->assertJsonMissingPath('participants');
    }

    public function test_a_friend_joins_votes_and_pledges(): void
    {
        $token = $this->contribute(['name' => '  Sarah ', 'ideaId' => $this->camera->id, 'amount' => 20]);

        $this->withHeader('X-Pot-Token', $token)->getJson($this->url())
            ->assertJsonPath('me.name', 'Sarah')
            ->assertJsonPath('me.amount', 20)
            ->assertJsonPath('me.ideaId', (string) $this->camera->id)
            ->assertJsonPath('ideas.0.mine', true)
            ->assertJsonPath('ideas.0.votes', 1)
            ->assertJsonPath('raised', 20)
            ->assertJsonPath('contributors', 1)
            ->assertJsonPath('names.0.name', 'Sarah')
            // Une fois qu'on a rejoint, on voit le lien de paiement.
            ->assertJsonPath('url', 'https://lydia-app.com/pots/exemple');

        // Les autres voient les prénoms, pas les montants.
        $this->flushHeaders()->getJson($this->url())
            ->assertJsonPath('ideas.0.mine', false)
            ->assertJsonMissingPath('names.0.amount');
    }

    public function test_joining_needs_a_name(): void
    {
        $this->postJson($this->url('/me'), ['amount' => 10])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');
    }

    public function test_the_same_device_changes_its_vote_and_amount(): void
    {
        $token = $this->contribute(['name' => 'Sarah', 'ideaId' => $this->camera->id, 'amount' => 20]);

        $this->assertSame($token, $this->contribute(['ideaId' => $this->plant->id, 'amount' => 30], $token));

        $this->getJson($this->url())
            ->assertJsonPath('ideas.0.votes', 0)
            ->assertJsonPath('ideas.1.votes', 1)
            ->assertJsonPath('raised', 30);
        $this->assertSame(1, $this->pot->contributions()->count());

        // 0 € : je ne mets plus rien, mais mon vote reste.
        $this->contribute(['amount' => 0], $token);
        $this->getJson($this->url())
            ->assertJsonPath('raised', 0)
            ->assertJsonPath('contributors', 0)
            ->assertJsonPath('ideas.1.votes', 1);
    }

    public function test_a_signed_in_friend_is_recognised_by_their_account(): void
    {
        Sanctum::actingAs(User::factory()->device()->create());
        $this->contribute(['name' => 'Sarah', 'amount' => 15]);

        $this->getJson($this->url())->assertJsonPath('me.amount', 15);
    }

    public function test_votes_close_once_an_idea_is_chosen(): void
    {
        $token = $this->contribute(['name' => 'Sarah', 'ideaId' => $this->camera->id]);

        Sanctum::actingAs($this->owner);
        $this->patchJson("/api/v1/pots/{$this->pot->id}", ['chosenIdeaId' => $this->camera->id])
            ->assertOk()
            ->assertJsonPath('chosenIdeaId', (string) $this->camera->id);

        $this->app['auth']->forgetGuards();
        $this->withHeader('X-Pot-Token', $token)
            ->postJson($this->url('/me'), ['ideaId' => $this->plant->id])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('ideaId');
    }

    public function test_an_idea_of_another_pot_is_refused(): void
    {
        $other = PotIdea::factory()->create();

        $this->postJson($this->url('/me'), ['name' => 'Sarah', 'ideaId' => $other->id])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('ideaId');

        Sanctum::actingAs($this->owner);
        $this->deleteJson("/api/v1/pots/{$this->pot->id}/ideas/{$other->id}")->assertNotFound();
    }

    public function test_the_organizer_sees_who_puts_what(): void
    {
        $this->contribute(['name' => 'Sarah', 'ideaId' => $this->camera->id, 'amount' => 20]);
        PotContribution::factory()->for($this->pot)->create(['name' => 'Tom', 'amount' => 10]);

        Sanctum::actingAs($this->owner);
        $this->getJson("/api/v1/pots/{$this->pot->id}")
            ->assertOk()
            ->assertJsonPath('raised', 30)
            ->assertJsonPath('contributors', 2)
            ->assertJsonPath('participants.0.name', 'Sarah')
            ->assertJsonPath('participants.0.amount', 20)
            ->assertJsonPath('participants.0.idea', 'Un appareil photo')
            ->assertJsonPath('participants.1.name', 'Tom');

        $this->getJson('/api/v1/pots')->assertOk()->assertJsonCount(1);
    }

    public function test_the_organizer_is_told_who_joins(): void
    {
        $this->contribute(['name' => 'Sarah', 'ideaId' => $this->camera->id, 'amount' => 20]);

        Sanctum::actingAs($this->owner);
        $activity = $this->getJson('/api/v1/me/activity')
            ->assertJsonPath('unread', 2)
            ->assertJsonPath('items.0.kind', 'gift')
            ->assertJsonPath('items.0.detail', 'Le pot de départ de Léa')
            ->assertJsonPath('items.0.href', "/cagnotte/{$this->pot->id}");

        $this->assertEqualsCanonicalizing(
            ['Sarah participe 20 €', 'Sarah a voté pour « Un appareil photo »'],
            $activity->json('items.*.title'),
        );
    }

    public function test_organizer_manages_ideas_settings_then_deletes(): void
    {
        Sanctum::actingAs($this->owner);
        $base = "/api/v1/pots/{$this->pot->id}";

        $this->postJson("{$base}/ideas", ['label' => 'un appareil PHOTO'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('label');

        $this->postJson("{$base}/ideas", ['label' => 'Un week-end'])
            ->assertCreated()
            ->assertJsonCount(3, 'ideas');

        $this->deleteJson("{$base}/ideas/{$this->plant->id}")
            ->assertOk()
            ->assertJsonCount(2, 'ideas');

        $this->patchJson($base, ['goal' => null, 'url' => null, 'title' => 'Bye Léa', 'note' => ''])
            ->assertOk()
            ->assertJsonPath('title', 'Bye Léa')
            ->assertJsonPath('goal', null)
            ->assertJsonPath('url', null)
            ->assertJsonPath('note', null);

        $this->deleteJson($base)->assertNoContent();
        $this->getJson($this->url())->assertNotFound();
        $this->assertDatabaseCount('pot_ideas', 0);
    }
}
