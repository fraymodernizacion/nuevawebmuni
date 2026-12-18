<?php

namespace App\Services;

use App\Mail\MunicipalNotice;
use App\Models\ColonyRegistration;
use App\Models\Enrollment;
use App\Support\ColonyRegistrationData;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Throwable;

class MunicipalMail
{
    public function enabled(string $module): bool
    {
        return $module === 'mesa' ? config('mail.intake.enabled') : config('municipal-mail.enabled');
    }

    /** @return array{subject:string,body:string,enabled:bool} */
    public function template(string $key): array
    {
        $defaults = config('municipal-mail.templates')[$key];
        $saved = DB::table('municipal_mail_templates')->where('key', $key)->first(['subject', 'body', 'enabled']);

        return [
            'subject' => $saved->subject ?? $defaults['subject'],
            'body' => $saved->body ?? $defaults['body'],
            'enabled' => (bool) ($saved->enabled ?? true),
        ];
    }

    /** @param array<string, string> $values
     * @return array{subject:string,body:string} */
    public function render(string $key, array $values, ?array $template = null): array
    {
        $template ??= $this->template($key);
        $fields = config('municipal-mail.templates')[$key]['fields'];
        $replace = [];
        foreach ($fields as $field) {
            $replace['{'.$field.'}'] = (string) ($values[$field] ?? '');
        }

        return [
            'subject' => str_replace(["\r", "\n"], ' ', strtr($template['subject'], $replace)),
            'body' => strtr($template['body'], $replace),
        ];
    }

    /** @param array<string,string> $values */
    public function queue(string $key, ?string $recipient, array $values): void
    {
        [$module] = explode('.', $key);
        if (! $this->enabled($module) || ! filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
            return;
        }

        $send = function () use ($key, $recipient, $values, $module): void {
            try {
                $template = $this->template($key);
                if ($template['enabled']) {
                    $message = $this->render($key, $values, $template);
                    $info = config('municipal-mail.modules')[$module];
                    Mail::mailer('intake')->to($recipient)->queue((new MunicipalNotice(
                        $info['label'], $message['subject'], $message['body'], $info['button'], route($info['portal']),
                    ))->onQueue('municipal-mail'));
                }
            } catch (Throwable $exception) {
                report($exception);
            }
        };

        $connection = DB::connection($module === 'colonias' ? config('colonies.connection') : null);
        if ($connection->transactionLevel() > 0) {
            $connection->afterCommit($send);
        } else {
            $send();
        }
    }

    public function school(string $event, Enrollment $entry, ?string $document = null): void
    {
        $this->queue('escuela.'.$event, $entry->contact_profile['guardian']['email'] ?? null, [
            'participante' => $entry->student_name,
            'referencia' => $entry->reference,
            'temporada' => (string) $entry->cycle,
            'documento' => $document ?? '',
        ]);
    }

    /** @param non-empty-list<ColonyRegistration> $registrations */
    public function colonies(array $registrations, bool $promoted = false): void
    {
        $first = $registrations[0];
        $waiting = collect($registrations)->contains('status', 'waiting');
        $detail = array_map(fn (ColonyRegistration $row): string => implode(' · ', array_filter([
            $row->data['child']['childName'] ?? 'Participante',
            config('colonies.locations')[$row->location],
            ColonyRegistrationData::dayLabel($row->assigned_days),
            $row->status === 'waiting' ? 'En lista de espera' : 'Confirmada',
        ])), $registrations);

        $this->queue('colonias.'.($promoted ? 'confirmada' : ($waiting ? 'espera' : 'recibida')), $first->data['family']['guardianEmail'] ?? null, [
            'referencia' => $first->reference,
            'temporada' => (string) $first->year,
            'detalle' => implode("\n", $detail),
        ]);
    }
}
