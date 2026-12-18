<?php

namespace App\Mail;

use App\Enums\IntakeRequestStatus;
use App\Services\MunicipalMail;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Support\Facades\URL;

class IntakeStatusMail extends Mailable implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [60, 300];

    public function __construct(
        public readonly string $publicCode,
        public readonly IntakeRequestStatus $status,
        public readonly bool $received,
        private readonly ?array $customMessage = null,
    ) {}

    public static function templateKey(IntakeRequestStatus $status, bool $received): string
    {
        return $received ? 'mesa.recibida' : ($status === IntakeRequestStatus::NeedsDocumentation ? 'mesa.documentacion' : 'mesa.actualizada');
    }

    /** @return array{subject:string,body:string} */
    private function message(): array
    {
        return $this->customMessage ?? app(MunicipalMail::class)->render(self::templateKey($this->status, $this->received), [
            'referencia' => $this->publicCode, 'estado' => $this->status->label(),
        ]);
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(config('mail.intake.from_address'), 'Mesa de Entrada Virtual'),
            subject: $this->message()['subject'],
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'mail.intake-status',
            text: 'mail.intake-status-text',
            with: [
                'trackingUrl' => URL::temporarySignedRoute('intake.public.mail-access', now()->addDays(7), ['code' => $this->publicCode]),
                'statusLabel' => $this->status->label(),
                'editableBody' => $this->message()['body'],
                'logoUrl' => asset('assets/optimized/fme-04.png'),
            ],
        );
    }
}
