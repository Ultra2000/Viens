<?php

namespace App\Http\Requests;

use App\Rules\Respectful;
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
            'name' => ['sometimes', 'string', new Respectful, 'max:40'],
            'ideaId' => ['sometimes', 'nullable', 'integer'],
            'amount' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:'.$this->route('pot')->currency->maxAmount()],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $currency = $this->route('pot')->currency;

        return [
            'name.max' => 'Le prénom est trop long (40 caractères maximum).',
            'amount.integer' => 'Indique un montant sans virgule.',
            'amount.max' => 'Pas plus de '.$currency->format($currency->maxAmount()).' par personne.',
        ];
    }
}
