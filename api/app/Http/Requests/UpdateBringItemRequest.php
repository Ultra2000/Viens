<?php

namespace App\Http\Requests;

use App\Models\BringItem;
use App\Rules\Respectful;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * L'organisateur change la quantité demandée (ou le nom) d'une ligne.
 * Impossible de descendre sous ce que les invités ont déjà réservé.
 */
class UpdateBringItemRequest extends FormRequest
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
            'label' => ['sometimes', 'required', 'string', new Respectful, 'max:60'],
            'quantity' => ['sometimes', 'required', 'integer', 'min:1', 'max:'.BringItem::MAX_QUANTITY],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty() || ! $this->has('quantity')) {
                    return;
                }

                /** @var BringItem $item */
                $item = $this->route('item');
                $reserved = (int) $item->claims()->sum('quantity');

                if ((int) $this->input('quantity') < $reserved) {
                    $validator->errors()->add('quantity', "Déjà {$reserved} réservés : impossible de descendre en dessous.");
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'label.required' => 'Écris ce qu’il faut ramener.',
            'label.max' => 'C’est trop long (60 caractères maximum).',
            'quantity.min' => 'Il en faut au moins 1.',
            'quantity.max' => 'Pas plus de '.BringItem::MAX_QUANTITY.'.',
        ];
    }
}
