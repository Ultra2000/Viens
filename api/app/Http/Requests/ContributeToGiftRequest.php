<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Un invité vote pour une idée de cadeau et/ou déclare sa participation (0 = je ne participe plus).
 */
class ContributeToGiftRequest extends FormRequest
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
            'amount.integer' => 'Indique un nombre d’euros.',
            'amount.max' => 'Pas plus de 1 000 € par personne.',
        ];
    }
}
