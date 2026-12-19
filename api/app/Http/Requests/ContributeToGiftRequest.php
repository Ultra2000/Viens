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
            'amount' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:'.$this->route('party')->gift_currency->maxAmount()],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $currency = $this->route('party')->gift_currency;

        return [
            'amount.integer' => 'Indique un montant sans virgule.',
            'amount.max' => 'Pas plus de '.$currency->format($currency->maxAmount()).' par personne.',
        ];
    }
}
