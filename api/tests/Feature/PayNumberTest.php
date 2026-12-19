<?php

namespace Tests\Feature;

use App\Models\Guest;
use App\Models\Party;
use App\Models\Pot;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Le numéro Mobile Money de l'organisateur : montré seulement à ceux qui ont rejoint.
 */
class PayNumberTest extends TestCase
{
    use RefreshDatabase;

    private const PHONE = '+229 01 97 00 00 00';

    private User $host;

    protected function setUp(): void
    {
        parent::setUp();

        $this->host = User::factory()->device()->create(['name' => 'Awa']);
    }

    /**
     * @return array<string, string>
     */
    private function guestHeaders(Party $party): array
    {
        $guest = Guest::factory()->for($party)->make(['rsvp' => 'yes']);
        $token = $guest->issueToken();
        $guest->save();

        return ['X-Guest-Token' => $token];
    }

    public function test_organizer_sets_changes_and_removes_the_number_of_a_pot(): void
    {
        Sanctum::actingAs($this->host);

        $id = $this->postJson('/api/v1/pots', [
            'title' => 'Anniv', 'for' => 'Koffi', 'color' => 'pink', 'payPhone' => self::PHONE, 'payNetwork' => 'MTN MoMo',
        ])
            ->assertCreated()
            ->assertJsonPath('payPhone', self::PHONE)
            ->assertJsonPath('payNetwork', 'MTN MoMo')
            ->json('id');

        $this->patchJson("/api/v1/pots/$id", ['goal' => 50])->assertJsonPath('payPhone', self::PHONE);
        $this->patchJson("/api/v1/pots/$id", ['payPhone' => null, 'payNetwork' => null])
            ->assertOk()
            ->assertJsonPath('payPhone', null)
            ->assertJsonPath('payNetwork', null);
    }

    public function test_friends_see_the_number_of_a_pot_once_they_joined(): void
    {
        $pot = Pot::factory()->for($this->host, 'owner')->create(['pay_phone' => self::PHONE, 'pay_network' => 'Orange Money']);

        $this->getJson("/api/v1/cagnottes/{$pot->code}")
            ->assertOk()
            ->assertJsonPath('payPhone', null)
            ->assertJsonPath('payNetwork', null);

        $token = $this->postJson("/api/v1/cagnottes/{$pot->code}/me", ['name' => 'Yao', 'amount' => 10])->assertOk()->json('potToken');

        $this->withHeaders(['X-Pot-Token' => $token])->getJson("/api/v1/cagnottes/{$pot->code}")
            ->assertJsonPath('payPhone', self::PHONE)
            ->assertJsonPath('payNetwork', 'Orange Money');
    }

    public function test_guests_see_the_number_of_a_party_gift_once_recognised(): void
    {
        $party = Party::factory()->for($this->host, 'host')->create();
        Sanctum::actingAs($this->host);
        $this->patchJson("/api/v1/parties/{$party->id}/gift", [
            'enabled' => true, 'surprise' => false, 'payPhone' => self::PHONE, 'payNetwork' => 'Moov Money',
        ])
            ->assertOk()
            ->assertJsonPath('gift.payPhone', self::PHONE)
            ->assertJsonPath('gift.payNetwork', 'Moov Money');
        $this->app['auth']->forgetGuards();

        $this->getJson("/api/v1/invitations/{$party->link}")
            ->assertJsonPath('gift.enabled', true)
            ->assertJsonPath('gift.payPhone', null)
            ->assertJsonPath('gift.payNetwork', null);

        $this->withHeaders($this->guestHeaders($party))->getJson("/api/v1/invitations/{$party->link}")
            ->assertJsonPath('gift.payPhone', self::PHONE);
    }

    public function test_the_number_of_a_party_kitty_follows_the_address_and_the_switch(): void
    {
        Sanctum::actingAs($this->host);
        $id = $this->postJson('/api/v1/parties', [
            'title' => 'Crémaillère', 'color' => 'pink', 'kind' => 'cremaillere', 'poll' => false,
            'dates' => [now()->addDays(5)->toIso8601String()], 'bringEnabled' => false,
            'kittyEnabled' => true, 'kittyPhone' => self::PHONE, 'kittyNetwork' => 'MTN MoMo',
        ])->assertCreated()->assertJsonPath('kittyPhone', self::PHONE)->json('id');
        $party = Party::findOrFail($id);
        $this->app['auth']->forgetGuards();

        $this->getJson("/api/v1/invitations/{$party->link}")->assertJsonPath('kittyPhone', null);

        $headers = $this->guestHeaders($party);
        $this->withHeaders($headers)->getJson("/api/v1/invitations/{$party->link}")
            ->assertJsonPath('kittyPhone', self::PHONE)
            ->assertJsonPath('kittyNetwork', 'MTN MoMo');

        // Cagnotte coupée : le numéro et le lien ne sont plus donnés.
        $party->update(['kitty_enabled' => false, 'kitty_url' => 'https://wave.com/x']);
        $this->withHeaders($headers)->getJson("/api/v1/invitations/{$party->link}")
            ->assertJsonPath('kittyPhone', null)
            ->assertJsonPath('kittyUrl', null);
    }

    /**
     * @return array<string, array{string, bool}>
     */
    public static function numbers(): array
    {
        return [
            'avec indicatif' => ['+229 01 97 00 00 00', true],
            'sans espace' => ['0197000000', true],
            'huit chiffres' => ['97 00 00 00', true],
            'tirets' => ['07-08-09-10-11', true],
            'trop court' => ['97 00', false],
            'trop long' => ['+229 0197 0000 0000 0000 00', false],
            'du texte' => ['appelle-moi', false],
            'un lien' => ['https://wave.com/x', false],
        ];
    }

    #[DataProvider('numbers')]
    public function test_the_number_must_look_like_one(string $phone, bool $valid): void
    {
        Sanctum::actingAs($this->host);
        $response = $this->postJson('/api/v1/pots', ['title' => 'Anniv', 'for' => 'Koffi', 'color' => 'pink', 'payPhone' => $phone]);

        $valid ? $response->assertCreated() : $response->assertJsonValidationErrors('payPhone');
    }
}
