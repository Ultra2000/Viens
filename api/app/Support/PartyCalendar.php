<?php

namespace App\Support;

use App\Models\Party;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Une soirée au format iCalendar (.ics, RFC 5545), pour l'ajouter à un agenda.
 *
 * Le fichier est public comme le lien d'invitation : il ne contient que le lieu
 * et la ville, jamais l'adresse exacte réservée aux invités qui ont répondu.
 */
class PartyCalendar
{
    /** Durée affichée dans l'agenda : la soirée n'a pas d'heure de fin. */
    public const DURATION_HOURS = 4;

    public function __construct(private Party $party) {}

    public function filename(): string
    {
        return (Str::slug($this->party->title) ?: 'soiree').'.ics';
    }

    public function render(): string
    {
        $party = $this->party;
        $start = $party->starts_at->copy()->utc();
        $where = collect([$party->place, $party->city])->filter()->unique()->implode(', ');
        $description = collect([$party->description, 'Invitation : '.$party->shareUrl()])->filter()->implode("\n\n");

        $lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//'.config('app.name').'//Invitation//FR',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            'BEGIN:VEVENT',
            'UID:'.$party->id.'@'.(parse_url(config('app.url'), PHP_URL_HOST) ?: 'localhost'),
            'DTSTAMP:'.$this->date(now()),
            'DTSTART:'.$this->date($start),
            'DTEND:'.$this->date($start->copy()->addHours(self::DURATION_HOURS)),
            'SUMMARY:'.$this->text($party->title),
            'LOCATION:'.$this->text($where),
            'DESCRIPTION:'.$this->text($description),
            'URL:'.$party->shareUrl(),
            'END:VEVENT',
            'END:VCALENDAR',
        ];

        return collect($lines)->map(fn (string $line): string => $this->fold($line))->implode("\r\n")."\r\n";
    }

    private function date(Carbon $date): string
    {
        return $date->copy()->utc()->format('Ymd\THis\Z');
    }

    /**
     * Échappe un texte selon la RFC 5545 (antislash, point-virgule, virgule, retours à la ligne).
     */
    private function text(string $value): string
    {
        return str_replace(['\\', ';', ',', "\r\n", "\n"], ['\\\\', '\;', '\,', '\n', '\n'], $value);
    }

    /**
     * Coupe les lignes à 75 octets, sans couper un caractère UTF-8 en deux.
     */
    private function fold(string $line): string
    {
        $chunks = [];
        $current = '';

        foreach (mb_str_split($line) as $char) {
            $limit = $chunks === [] ? 75 : 74;

            if (strlen($current.$char) > $limit) {
                $chunks[] = $current;
                $current = '';
            }

            $current .= $char;
        }

        $chunks[] = $current;

        return implode("\r\n ", $chunks);
    }
}
