<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\MunicipalMail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class MunicipalMailController extends Controller
{
    public function index(Request $request, string $module, MunicipalMail $mail): Response
    {
        $this->authorizeModule($request->user(), $module);
        $info = config('municipal-mail.modules')[$module];
        $templates = [];
        foreach (config('municipal-mail.templates') as $key => $definition) {
            if (! str_starts_with($key, $module.'.')) {
                continue;
            }
            $templates[] = [
                'key' => $key,
                'label' => $definition['label'],
                ...$mail->template($key),
                'defaults' => ['subject' => $definition['subject'], 'body' => $definition['body']],
                'example' => array_intersect_key(config('municipal-mail.examples'), array_flip($definition['fields'])),
            ];
        }

        return Inertia::render('admin/municipal-mail', [
            'module' => $module,
            'program' => $info['label'],
            'returnUrl' => route($info['admin']),
            'buttonLabel' => $info['button'],
            'delivery' => $mail->enabled($module),
            'templates' => $templates,
        ]);
    }

    public function update(Request $request, string $module, string $key): RedirectResponse
    {
        $this->authorizeModule($request->user(), $module);
        $definition = config('municipal-mail.templates')[$key] ?? null;
        abort_unless($definition && str_starts_with($key, $module.'.'), 404);

        $input = $request->validate([
            'subject' => ['required', 'string', 'max:160', 'not_regex:/[\r\n]/'],
            'body' => ['required', 'string', 'max:5000'],
            'enabled' => ['required', 'boolean'],
        ]);
        foreach (['subject', 'body'] as $field) {
            preg_match_all('/\{([^{}]+)\}/u', $input[$field], $matches);
            if (array_diff($matches[1], $definition['fields'])) {
                throw ValidationException::withMessages([$field => 'Usá únicamente las variables disponibles para este correo.']);
            }
        }

        DB::table('municipal_mail_templates')->upsert([
            ['key' => $key, ...$input, 'updated_by' => $request->user()->id, 'updated_at' => now(), 'created_at' => now()],
        ], ['key'], ['subject', 'body', 'enabled', 'updated_by', 'updated_at']);

        return back();
    }

    private function authorizeModule(User $user, string $module): void
    {
        abort_unless($user->active && $user->isMunicipalStaff() && match ($module) {
            'escuela' => $user->can('manage-education') && $user->educationLevelScope() === null,
            'colonias' => $user->can('manage-colonies'),
            'talleres' => $user->can('manage-workshops'),
            'mesa' => $user->canConfigureIntake(),
            default => false,
        }, 403);
    }
}
