<?php

namespace Tests\Feature;

use App\Models\GiftExchange;
use App\Models\Pot;
use App\Models\Wishlist;
use App\Support\CodeAttempts;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Liens des tirages, listes d'envies et cadeaux communs : longs pour les nouveaux,
 * les anciens codes courts marchent encore mais derrière la limite des essais ratés.
 */
class ShareLinkTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_links_are_long(): void
    {
        foreach ([GiftExchange::factory()->create(), Wishlist::factory()->create(), Pot::factory()->create()] as $model) {
            $this->assertMatchesRegularExpression('/^[a-z2-9]{20}$/', $model->code);
            $this->assertStringEndsWith($model->code, $model->shareUrl());
        }
    }

    public function test_an_old_short_code_still_opens(): void
    {
        $exchange = GiftExchange::factory()->create(['code' => 'ab3cd']);
        $wishlist = Wishlist::factory()->create(['code' => 'ef4gh']);
        $pot = Pot::factory()->create(['code' => 'jk5mn']);

        $this->getJson('/api/v1/tirages/AB3CD')->assertOk();
        $this->getJson("/api/v1/listes/{$wishlist->code}")->assertOk();
        $this->getJson("/api/v1/cagnottes/{$pot->code}")->assertOk();
        $this->assertSame('ab3cd', $exchange->code);
    }

    public function test_guessing_short_codes_is_slowed_down(): void
    {
        for ($i = 0; $i < CodeAttempts::FREE_FAILURES; $i++) {
            $this->getJson('/api/v1/listes/zzzz'.$i)->assertNotFound();
        }

        $this->getJson('/api/v1/cagnottes/zzzzz')->assertTooManyRequests()->assertHeader('Retry-After');

        // Un vrai code court attend aussi : on ne peut pas tester pendant l'attente.
        $pot = Pot::factory()->create(['code' => 'jk5mn']);
        $this->getJson("/api/v1/cagnottes/{$pot->code}")->assertTooManyRequests();

        // Un lien long passe toujours, et un lien long inconnu ne compte pas comme un essai.
        $long = Pot::factory()->create();
        $this->getJson("/api/v1/cagnottes/{$long->code}")->assertOk();
        $this->getJson('/api/v1/tirages/'.str_repeat('z', 20))->assertNotFound();
    }
}
