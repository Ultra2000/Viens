<?php

namespace App\Mail;

use App\Models\Report;
use App\Support\ReportDesk;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Un contenu signalé, envoyé à l'éditeur de l'app (app.legal.contact).
 */
class ReportMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Report $report) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Signalement n° {$this->report->id} : {$this->report->reason->label()}");
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.report', with: ['url' => ReportDesk::link($this->report)]);
    }
}
