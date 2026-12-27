<?php

namespace App\Mail;

use App\Models\MagicLink;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MagicLinkMail extends Mailable
{
    use Queueable, SerializesModels;

    /** @param  string|null  $url  nul quand la demande vient d'un appareil déjà connecté : le code suffit. */
    public function __construct(public string $code, public ?string $url = null) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Ton code de connexion à '.config('app.name'),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'mail.magic-link',
            with: [
                'minutes' => MagicLink::LIFETIME_MINUTES,
                'spacedCode' => implode(' ', str_split($this->code, 4)),
            ],
        );
    }
}
