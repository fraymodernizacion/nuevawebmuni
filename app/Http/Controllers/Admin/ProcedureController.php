<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\ProcedureCatalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ProcedureController extends Controller
{
    public function index(ProcedureCatalog $catalog): Response
    {
        return Inertia::render('admin/procedures', ['procedures' => $catalog->all()]);
    }

    public function update(Request $request, string $procedure, ProcedureCatalog $catalog): RedirectResponse
    {
        $input = $request->validate([
            'revision' => ['required', 'integer', 'min:1'],
            'status' => ['required', Rule::in(['draft', 'published', 'paused'])],
            'featured' => ['required', 'boolean'],
            'position' => ['required', 'integer', 'between:0,999'],
            'publish_fields' => ['required', 'boolean'],
            'fields' => ['present', 'array', 'list', 'max:12'],
            'fields.*' => ['array:id,label,help,kind,required'],
            'fields.*.id' => ['required', 'uuid', 'distinct:ignore_case'],
            'fields.*.label' => ['required', 'string', 'max:100'],
            'fields.*.help' => ['nullable', 'string', 'max:300'],
            'fields.*.kind' => ['required', Rule::in(['text', 'textarea'])],
            'fields.*.required' => ['required', 'boolean'],
        ]);

        $catalog->update($procedure, $input);

        return to_route('admin.procedures.index');
    }
}
