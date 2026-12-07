<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Rejoindre un cadeau commun depuis son lien : prénom (la première fois), vote, montant (0 = je ne mets plus rien).
 */
class ContributeToPotRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:40'],
            'ideaId' => ['sometimes', 'nullable', 'integer'],
            'amount' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.max' => 'Le prénom est trop long (40 caractères maximum).',
            'amount.integer' => 'Indique un nombre d’euros.',
            'amount.max' => 'Pas plus de 1 000 € par personne.',
        ];
    }
}
