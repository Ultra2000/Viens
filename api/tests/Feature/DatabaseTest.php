<?php

namespace Tests\Feature;

use App\Models\MagicLink;
use App\Models\Party;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Ce que MySQL et MariaDB font autrement que SQLite. À relancer sur MariaDB (voir le README) avant une mise en ligne.
 */
class DatabaseTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_mistyped_code_does_not_expire_the_right_one(): void
    {
        ['code' => $code] = MagicLink::issue('awa@example.com', null);
        $wrong = $code === '00000000' ? '00000001' : '00000000';
        $try = fn (string $code) => $this->postJson('/api/v1/auth/magic-link/code', ['email' => 'awa@example.com', 'code' => $code]);

        $try($wrong)->assertJsonValidationErrors('code');
        $this->travel(2)->seconds();
        $try($code)->assertOk();
    }

    public function test_names_that_differ_only_by_an_accent_are_two_people(): void
    {
        Sanctum::actingAs(User::factory()->create(['name' => 'Fréjus']));

        $this->postJson('/api/v1/gift-exchanges', [
            'title' => 'Noël', 'theme' => 'noel', 'hostTakesPart' => true, 'participants' => ['Zoé', 'Zoe', 'Awa'],
        ])->assertCreated()->assertJsonCount(4, 'participants');
    }

    public function test_the_hour_skipped_in_spring_is_accepted(): void
    {
        $this->travelTo('2027-03-28 02:30:00');

        $party = Party::factory()->create(['title' => 'Fête 🎉']);

        $this->assertSame('2027-03-28 02:30:00', $party->fresh()->created_at->toDateTimeString());
        $this->assertSame('Fête 🎉', $party->fresh()->title);
    }
}
