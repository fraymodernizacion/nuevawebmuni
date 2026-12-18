<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class MunicipalNotice extends Mailable implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(
        public readonly string $program,
        public readonly string $title,
        public readonly string $messageBody,
        public readonly string $buttonLabel,
        public readonly string $portalUrl,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(config('mail.intake.from_address'), 'Municipalidad de Fray Mamerto Esquiú'),
            subject: $this->title,
        );
    }

    public function content(): Content
    {
        return new Content(view: 'mail.municipal-notice', text: 'mail.municipal-notice-text');
    }
}
