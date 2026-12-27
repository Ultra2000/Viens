<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * La soirée est annulée. Sans bouton : son lien ne marche plus. Du texte seulement : la soirée est déjà effacée.
 */
class PartyCancelledMail extends Mailable
{
    use Queueable;

    /** @param  string  $hostName  l'organisateur, ou l'app si l'éditeur a supprimé la soirée */
    public function __construct(public string $title, public string $hostName, public ?string $when) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "{$this->title} · Soirée annulée");
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.party-cancelled');
    }
}
