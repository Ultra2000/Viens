<?php

namespace Tests\Feature;

use App\Models\Party;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class InvitationCalendarTest extends TestCase
{
    use RefreshDatabase;

    public function test_anyone_with_the_link_downloads_the_party_as_an_ics_file(): void
    {
        $party = Party::factory()->create([
            'title' => 'Crémaillère',
            'starts_at' => Carbon::parse('2026-12-12 19:00', 'UTC'),
            'place' => 'Chez Fréjus',
            'city' => 'Juvisy-sur-Orge',
            'address' => '12 rue des Lilas',
            'description' => 'Musique, bonne bouffe; et visite du balcon.',
        ]);

        $response = $this->get("/api/v1/invitations/{$party->code}/calendar.ics");

        $response->assertOk()
            ->assertHeader('Content-Type', 'text/calendar; charset=utf-8')
            ->assertHeader('Content-Disposition', 'inline; filename="cremaillere.ics"');

        $ics = $response->getContent();
        $this->assertStringStartsWith("BEGIN:VCALENDAR\r\n", $ics);
        $this->assertStringContainsString("DTSTART:20261212T190000Z\r\n", $ics);
        $this->assertStringContainsString("DTEND:20261212T230000Z\r\n", $ics);
        $this->assertStringContainsString("SUMMARY:Crémaillère\r\n", $ics);
        $this->assertStringContainsString('LOCATION:Chez Fréjus\, Juvisy-sur-Orge', $ics);
        $this->assertStringContainsString('bonne bouffe\; et', $ics);
        $this->assertStringContainsString($party->code, $ics);
        $this->assertStringNotContainsString('rue des Lilas', $ics);
    }

    public function test_long_lines_are_folded_without_breaking_characters(): void
    {
        $party = Party::factory()->create(['description' => str_repeat('Soirée à thème é ', 20)]);

        $ics = $this->get("/api/v1/invitations/{$party->code}/calendar.ics")->assertOk()->getContent();

        foreach (explode("\r\n", $ics) as $line) {
            $this->assertLessThanOrEqual(75, strlen($line));
            $this->assertTrue(mb_check_encoding($line, 'UTF-8'));
        }
    }

    public function test_a_party_whose_date_is_still_in_a_poll_has_no_calendar_file(): void
    {
        $party = Party::factory()->poll()->create();

        $this->get("/api/v1/invitations/{$party->code}/calendar.ics")->assertNotFound();
    }
}
