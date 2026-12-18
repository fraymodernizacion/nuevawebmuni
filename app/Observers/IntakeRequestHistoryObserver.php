<?php

namespace App\Observers;

use App\Mail\IntakeStatusMail;
use App\Models\IntakeRequestHistory;
use App\Services\MunicipalMail;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;
use Illuminate\Support\Facades\Mail;
use Throwable;

class IntakeRequestHistoryObserver implements ShouldHandleEventsAfterCommit
{
    public function created(IntakeRequestHistory $history): void
    {
        $status = $history->to_status;
        $received = $history->action === 'created';
        $hasResponseDocuments = (int) data_get($history->new_values, 'response_document_count', 0) > 0;

        if (! config('mail.intake.enabled') || ! $status || (! $received && ! $hasResponseDocuments && (! $history->from_status || $history->from_status === $status))) {
            return;
        }

        $intake = $history->request;
        if (! $intake || blank($intake->applicant_email)) {
            return;
        }

        try {
            $mail = app(MunicipalMail::class);
            $key = IntakeStatusMail::templateKey($status, $received);
            $template = $mail->template($key);
            if (! $template['enabled']) {
                return;
            }
            $message = $mail->render($key, ['referencia' => $intake->public_code, 'estado' => $status->label()], $template);
            Mail::mailer('intake')->to($intake->applicant_email)
                ->queue(new IntakeStatusMail($intake->public_code, $status, $received, $message));
        } catch (Throwable $exception) {
            report($exception);
        }
    }
}
