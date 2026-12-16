<?php

namespace App\Http\Requests;

use App\Services\Website;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SaveWebsiteSectionRequest extends FormRequest
{
    public function authorize(Website $website): bool
    {
        $section = $website->definitions()[$this->route('section')] ?? null;

        return $section && $this->user() && $website->canEdit($this->user(), $section['area']);
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('items'))) {
            $items = json_decode($this->input('items'), true);
            $this->merge(['items' => $items]);
        }
    }

    /** @return array<string,mixed> */
    public function rules(Website $website): array
    {
        $key = $this->route('section');
        $section = $website->definitions()[$key];
        $fields = array_keys($section['fields']);
        $rules = [
            'revision' => ['required', 'integer', 'min:0'],
            'items' => ['present', 'array', 'list', 'max:'.$section['max']],
            'items.*' => ['array:id,visible,removeImage,'.implode(',', $fields)],
            'items.*.id' => ['required', 'string', 'distinct', 'regex:/^[a-zA-Z0-9_-]{1,80}$/D'],
            'items.*.visible' => ['required', 'boolean'],
            'items.*.removeImage' => ['sometimes', 'boolean'],
            'photos' => [in_array('image', $fields, true) ? 'sometimes' : 'prohibited', 'array', 'max:8'],
            'photos.*' => ['file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:6144', 'dimensions:max_width=6500,max_height=6500'],
        ];
        foreach ($fields as $field) {
            $required = in_array($field, ['title', 'year', 'dates', 'payment', 'level'], true) || ($field === 'url' && in_array($key, ['laws', 'menu'], true));
            $rules['items.*.'.$field] = [$required ? 'required' : 'nullable', 'string', ...match ($field) {
                'title' => ['max:'.(in_array($key, ['menu', 'actions'], true) ? 40 : 500), 'regex:/\\S/u'],
                'url','ticket' => ['max:1500', function (string $attribute, string $value, Closure $fail): void {
                    if (preg_match('/[\\s\\x00-\\x1f\\x5c]/u', $value) || (! preg_match('~^/(?!/)~', $value) && ! (str_starts_with($value, 'https://') && filter_var($value, FILTER_VALIDATE_URL) && ! parse_url($value, PHP_URL_USER)))) {
                        $fail('Usá un enlace HTTPS o una ruta local que empiece con /.');
                    }
                }],
                'email' => ['email', 'max:255'],
                'level' => [Rule::in(['info', 'warning', 'urgent'])],
                'phone' => ['regex:/^[0-9 ()-]{7,25}$/D', 'regex:/[0-9].*[0-9]/'],
                'whatsapp' => ['regex:/^[1-9][0-9]{7,14}$/D'],
                'text','payment','dates','debt' => ['max:5000'],
                default => ['max:300'],
            }];
        }

        return $rules;
    }

    /** @return list<Closure> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            $key = $this->route('section');
            $definition = app(Website::class)->definitions()[$key];
            $items = $this->input('items');
            $ids = array_column($items, 'id');
            $original = array_column($definition['items'], 'id');
            if ($definition['fixed'] && ($ids !== $original || (! str_ends_with($key, 'Contact') && ! $items[0]['visible']))) {
                $validator->errors()->add('items', 'Esta sección debe conservar su contenido principal.');
            }
            if ($key === 'actions') {
                if (array_diff($original, $ids)) {
                    $validator->errors()->add('items', 'Podés ocultar los accesos del sistema, pero no eliminarlos.');
                }
                foreach ($items as $i => $item) {
                    if (in_array($item['id'], $original, true) === filled($item['url'] ?? null)) {
                        $validator->errors()->add("items.$i.url", 'Revisá el destino del acceso rápido.');
                    }
                }
            }
            if (array_diff(array_keys($this->file('photos', [])), $ids)) {
                $validator->errors()->add('photos','La imagen no corresponde a un elemento de esta sección.');
            }
        }];
    }
}
