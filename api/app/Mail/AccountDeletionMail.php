<?php

namespace App\Mail;

use App\Http\Controllers\AccountDeletionController;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Le lien pour confirmer la suppression de son compte, demandée sur le web. */
class AccountDeletionMail extends Mailable
{
    use Queueable;

    public function __construct(public string $url) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Supprimer ton compte '.config('app.name'));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.account-deletion', with: ['minutes' => AccountDeletionController::LINK_MINUTES]);
    }
}
