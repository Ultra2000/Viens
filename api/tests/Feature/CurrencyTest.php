<?php

namespace Tests\Feature;

use App\Models\GiftExchange;
use App\Models\Guest;
use App\Models\Party;
use App\Models\Pot;
use App\Models\PotContribution;
use App\Models\User;
use App\Models\Wishlist;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * La devise suit l'organisateur : elle est fixée à la création, et tout le monde voit la même.
 */
class CurrencyTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->device()->create(['name' => 'Awa']);
        Sanctum::actingAs($this->user);
    }

    /**
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    private function pot(array $extra = []): array
    {
        return ['title' => 'Anniv', 'for' => 'Koffi', 'color' => 'pink', ...$extra];
    }

    public function test_currency_is_saved_on_the_profile_without_touching_the_name(): void
    {
        $this->getJson('/api/v1/me')->assertJsonPath('currency', null);
        $this->patchJson('/api/v1/me', ['currency' => 'XOF'])
            ->assertOk()
            ->assertJsonPath('currency', 'XOF')
            ->assertJsonPath('name', 'Awa');
        $this->patchJson('/api/v1/me', ['name' => 'Awa B.'])->assertJsonPath('currency', 'XOF');

        $this->patchJson('/api/v1/me', ['currency' => 'ZZZ'])->assertUnprocessable();
        $this->patchJson('/api/v1/me', [])->assertUnprocessable();
    }

    public function test_default_currency_is_the_account_one_then_the_euro(): void
    {
        $this->postJson('/api/v1/pots', $this->pot())->assertCreated()->assertJsonPath('currency', 'EUR');

        $this->user->update(['currency' => 'CAD']);
        $this->postJson('/api/v1/pots', $this->pot())->assertJsonPath('currency', 'CAD');
        $this->postJson('/api/v1/pots', $this->pot(['currency' => 'CHF']))->assertJsonPath('currency', 'CHF');
    }

    public function test_limits_follow_the_currency(): void
    {
        $this->postJson('/api/v1/pots', $this->pot(['goal' => 500000]))->assertJsonValidationErrors('goal');
        $this->postJson('/api/v1/pots', $this->pot(['goal' => 500000, 'currency' => 'XOF']))->assertCreated();

        $pot = Pot::factory()->for($this->user, 'owner')->create(['currency' => 'XOF']);
        $this->postJson("/api/v1/cagnottes/{$pot->code}/me", ['name' => 'Yao', 'amount' => 1000001])
            ->assertJsonValidationErrors(['amount' => "1\u{00A0}000\u{00A0}000 F CFA"]);
        $this->postJson("/api/v1/cagnottes/{$pot->code}/me", ['name' => 'Yao', 'amount' => 100000])
            ->assertOk()
            ->assertJsonPath('pot.currency', 'XOF')
            ->assertJsonPath('pot.raised', 100000);

        $euro = Pot::factory()->for($this->user, 'owner')->create();
        $this->postJson("/api/v1/cagnottes/{$euro->code}/me", ['name' => 'Yao', 'amount' => 5000])
            ->assertJsonValidationErrors(['amount' => "1\u{00A0}000 €"]);
    }

    public function test_activity_uses_the_pot_currency(): void
    {
        $pot = Pot::factory()->for($this->user, 'owner')->create(['currency' => 'XAF']);
        $this->app['auth']->forgetGuards();
        $this->postJson("/api/v1/cagnottes/{$pot->code}/me", ['name' => 'Yao', 'amount' => 5000])->assertOk();

        Sanctum::actingAs($this->user);
        $this->getJson('/api/v1/me/activity')->assertJsonFragment(['title' => "Yao participe 5\u{00A0}000 F CFA"]);
    }

    public function test_pot_currency_is_locked_once_someone_contributes(): void
    {
        $pot = Pot::factory()->for($this->user, 'owner')->create();
        $this->patchJson("/api/v1/pots/{$pot->id}", ['currency' => 'GBP'])->assertOk()->assertJsonPath('currency', 'GBP');

        PotContribution::factory()->for($pot)->create(['amount' => 20]);
        $this->patchJson("/api/v1/pots/{$pot->id}", ['currency' => 'EUR'])->assertJsonValidationErrors('currency');
        // Le reste se modifie toujours, même en renvoyant la même devise.
        $this->patchJson("/api/v1/pots/{$pot->id}", ['currency' => 'GBP', 'goal' => 90])->assertOk()->assertJsonPath('goal', 90);
    }

    public function test_party_gift_takes_a_currency_then_locks_it(): void
    {
        $party = Party::factory()->for($this->user, 'host')->create();
        $url = "/api/v1/parties/{$party->id}/gift";

        $this->patchJson($url, ['enabled' => true, 'goal' => 200000, 'currency' => 'XOF'])
            ->assertOk()
            ->assertJsonPath('gift.currency', 'XOF');
        // Sans devise envoyée, celle du cadeau reste.
        $this->user->update(['currency' => 'USD']);
        $this->patchJson($url, ['goal' => 300000])->assertOk()->assertJsonPath('gift.currency', 'XOF');

        Guest::factory()->for($party)->create(['gift_amount' => 5000]);
        $this->patchJson($url, ['currency' => 'EUR'])->assertJsonValidationErrors('currency');
        $this->patchJson($url, ['enabled' => false])->assertOk();
    }

    public function test_draw_and_wishlist_carry_their_currency_to_guests(): void
    {
        $draw = ['title' => 'Noël', 'theme' => 'noel', 'hostTakesPart' => true, 'participants' => ['Yao', 'Afi']];
        $this->postJson('/api/v1/gift-exchanges', [...$draw, 'budget' => 10000])->assertJsonValidationErrors('budget');
        $this->postJson('/api/v1/gift-exchanges', [...$draw, 'budget' => 10000, 'currency' => 'XOF'])
            ->assertCreated()
            ->assertJsonPath('currency', 'XOF');
        $this->getJson('/api/v1/tirages/'.GiftExchange::query()->sole()->code)->assertJsonPath('currency', 'XOF');

        $list = ['title' => 'Ma liste', 'color' => 'lime', 'items' => [['label' => 'Vélo', 'price' => 150000]]];
        $this->postJson('/api/v1/wishlists', $list)->assertUnprocessable();
        $this->postJson('/api/v1/wishlists', [...$list, 'currency' => 'XOF'])->assertCreated()->assertJsonPath('currency', 'XOF');

        $wishlist = Wishlist::query()->sole();
        $this->getJson("/api/v1/listes/{$wishlist->code}")->assertJsonPath('currency', 'XOF');
        $this->postJson("/api/v1/wishlists/{$wishlist->id}/items", ['label' => 'Moto', 'price' => 900000])->assertSuccessful();
    }
}
