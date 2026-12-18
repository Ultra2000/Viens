<?php

namespace Tests\Feature;

use App\Models\Party;
use App\Models\User;
use App\Support\CodeAttempts;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartyCodeTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_short_code_no_longer_opens_the_invitation(): void
    {
        $party = Party::factory()->create();

        $this->getJson("/api/v1/invitations/{$party->code}")->assertNotFound();
        $this->getJson("/api/v1/invitations/{$party->link}")->assertOk()->assertJsonPath('code', $party->link);
    }

    public function test_the_short_code_gives_the_link(): void
    {
        $party = Party::factory()->create();

        $this->postJson('/api/v1/party-codes', ['code' => strtoupper($party->code)])
            ->assertOk()
            ->assertExactJson(['code' => $party->link]);
    }

    public function test_after_ten_wrong_codes_the_wait_doubles(): void
    {
        $party = Party::factory()->create();

        for ($i = 0; $i < CodeAttempts::FREE_FAILURES; $i++) {
            $this->postJson('/api/v1/party-codes', ['code' => 'zzzzz'])->assertUnprocessable();
        }

        // Même le bon code attend : on ne peut pas continuer à deviner.
        $this->postJson('/api/v1/party-codes', ['code' => $party->code])
            ->assertTooManyRequests()
            ->assertJsonPath('message', 'Trop d’essais. Réessaie dans 1 min, ou demande le lien à l’hôte.');

        $this->travel(61)->seconds();
        $this->postJson('/api/v1/party-codes', ['code' => 'zzzzz'])->assertUnprocessable();
        $this->postJson('/api/v1/party-codes', ['code' => $party->code])
            ->assertTooManyRequests()
            ->assertJsonPath('message', 'Trop d’essais. Réessaie dans 2 min, ou demande le lien à l’hôte.');

        $this->travel(121)->seconds();
        $this->postJson('/api/v1/party-codes', ['code' => $party->code])->assertOk();
    }

    public function test_the_limit_is_per_ip(): void
    {
        $party = Party::factory()->create();

        for ($i = 0; $i < CodeAttempts::FREE_FAILURES; $i++) {
            $this->postJson('/api/v1/party-codes', ['code' => 'zzzzz']);
        }

        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.2'])
            ->postJson('/api/v1/party-codes', ['code' => $party->code])
            ->assertOk();
    }

    public function test_too_many_failures_overall_pause_the_search_for_everyone(): void
    {
        $party = Party::factory()->create();

        for ($i = 0; $i < CodeAttempts::GLOBAL_FAILURES_PER_HOUR; $i++) {
            CodeAttempts::fail("10.1.{$i}.1");
        }

        $this->postJson('/api/v1/party-codes', ['code' => $party->code])->assertTooManyRequests();
        // Le lien, lui, marche toujours.
        $this->getJson("/api/v1/invitations/{$party->link}")->assertOk();
    }

    public function test_the_host_regenerates_the_code_and_the_old_one_stops_working(): void
    {
        $party = Party::factory()->create();
        $old = $party->code;
        Sanctum::actingAs($party->host);

        $new = $this->postJson("/api/v1/parties/{$party->id}/code")->assertOk()->json('shortCode');

        $this->assertNotSame($old, $new);
        $this->postJson('/api/v1/party-codes', ['code' => $old])->assertUnprocessable();
        $this->postJson('/api/v1/party-codes', ['code' => $new])->assertOk()->assertExactJson(['code' => $party->link]);
    }

    public function test_the_host_turns_the_code_off(): void
    {
        $party = Party::factory()->create();
        $old = $party->code;
        Sanctum::actingAs($party->host);

        $this->deleteJson("/api/v1/parties/{$party->id}/code")->assertOk()->assertJsonPath('shortCode', null);

        $this->postJson('/api/v1/party-codes', ['code' => $old])->assertUnprocessable();
        $this->getJson("/api/v1/invitations/{$party->link}")->assertOk();
    }

    public function test_only_the_host_changes_the_code_and_guests_never_see_it(): void
    {
        $party = Party::factory()->create();
        Sanctum::actingAs(User::factory()->create());

        $this->postJson("/api/v1/parties/{$party->id}/code")->assertForbidden();
        $this->deleteJson("/api/v1/parties/{$party->id}/code")->assertForbidden();
        $this->getJson("/api/v1/invitations/{$party->link}")->assertJsonMissingPath('shortCode');
    }
}
