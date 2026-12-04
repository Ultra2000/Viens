<?php

namespace App\Mail;

use App\Models\Guest;
use App\Models\Party;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\URL;

/**
 * Une info de la soirée envoyée à un invité qui a laissé son e-mail :
 * un message de l'organisateur, un changement d'heure ou de lieu.
 */
class PartyNewsMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * @param  list<string>  $lines  le contenu, un paragraphe par ligne
     */
    public function __construct(public Party $party, public Guest $guest, public string $headline, public array $lines) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "{$this->party->title} · {$this->headline}",
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'mail.party-news',
            with: [
                'url' => $this->party->shareUrl(),
                'unsubscribeUrl' => URL::signedRoute('v1.invitations.unsubscribe', [
                    'party' => $this->party->code,
                    'guest' => $this->guest->id,
                ]),
            ],
        );
    }
}
