<?php

namespace App\Http\Requests;

use App\Rules\Respectful;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Un message de l'organisateur à tous ses invités.
 */
class StorePartyMessageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('party'));
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'body' => ['required', 'string', new Respectful, 'max:500'],
            // « came » : un remerciement, notifié seulement à ceux qui sont venus.
            'audience' => ['sometimes', Rule::in(['all', 'came'])],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'body.required' => 'Écris ton message avant de l’envoyer.',
            'body.max' => 'Ton message est trop long (500 caractères maximum).',
        ];
    }
}
