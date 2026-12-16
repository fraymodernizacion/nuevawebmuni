<?php

namespace App\Http\Requests;

use App\Models\NewsArticle;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveNewsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('manage-news') ?? false;
    }

    /** @return array<string,array<mixed>> */
    public function rules(): array
    {
        $required = $this->input('action') === 'draft' ? 'nullable' : 'required';
        $article = $this->route('article');
        $previous = $article instanceof NewsArticle ? $article->photos ?? [] : [];

        return [
            'action' => ['required', Rule::in(['draft', 'publish', 'schedule'])],
            'title' => ['required', 'string', 'max:180'],
            'summary' => [$required, 'string', 'max:500'],
            'body' => [$required, 'string', 'max:40000'],
            'category' => [$required, 'string', 'max:80'],
            'author' => ['nullable', 'string', 'max:120'],
            'caption' => ['nullable', 'string', 'max:300'],
            'featured' => ['required', 'boolean'],
            'video' => ['nullable', 'string', 'max:255', 'regex:~^https://(?:(?:www\\.|m\\.)?youtube\\.com/(?:watch\\?v=|shorts/|embed/)|youtu\\.be/)[a-zA-Z0-9_-]{11}(?:[?&][^\\s]*)?$~D'],
            'publish_at' => ['exclude_unless:action,schedule', 'required', 'date_format:Y-m-d\TH:i', 'after:'.NewsArticle::localMinute()],
            'photos' => ['sometimes', 'array', 'list', 'max:8'],
            'photos.*' => ['array:source,file,alt'],
            'photos.*.source' => ['nullable', 'required_without:photos.*.file', 'integer', Rule::in(array_keys($previous))],
            'photos.*.file' => ['nullable', 'required_without:photos.*.source', 'image', 'mimes:jpeg,jpg,png,webp', 'max:5120'],
            'photos.*.alt' => [$required, 'string', 'max:200'],
        ];
    }

    /** @return array<string,string> */
    public function messages(): array
    {
        return [
            'title.required' => 'Escribí un título para guardar la noticia.',
            'category.required' => 'Indicá la categoría.',
            'summary.required' => 'Escribí una bajada.',
            'body.required' => 'Completá el texto de la noticia.',
            'photos.*.alt.required' => 'Describí cada foto antes de publicar.',
            'photos.*.file.*' => 'Usá fotos JPG, PNG o WebP de hasta 5 MB.',
            'photos.*.source.*' => 'Volvé a seleccionar las fotos.',
            'video.regex' => 'Ingresá un enlace HTTPS de YouTube válido.',
            'publish_at.*' => 'Elegí una fecha y hora futuras de Argentina.',
        ];
    }
}
