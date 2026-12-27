<?php

namespace App\Http\Requests;

use App\Models\BringItem;
use App\Models\Party;
use App\Rules\Respectful;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * L'organisateur ajoute ce qu'il faut ramener : « Boissons », 6.
 */
class StoreBringItemRequest extends FormRequest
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
            'label' => ['required', 'string', new Respectful, 'max:60'],
            'quantity' => ['required', 'integer', 'min:1', 'max:'.BringItem::MAX_QUANTITY],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                /** @var Party $party */
                $party = $this->route('party');
                $labels = $party->items()->pluck('label');

                if ($labels->count() >= BringItem::MAX_PER_PARTY) {
                    $validator->errors()->add('label', 'Pas plus de '.BringItem::MAX_PER_PARTY.' choses à ramener.');
                } elseif ($labels->contains(fn (string $existing): bool => mb_strtolower($existing) === mb_strtolower($this->label()))) {
                    $validator->errors()->add('label', 'C’est déjà dans la liste.');
                }
            },
        ];
    }

    public function label(): string
    {
        return trim((string) $this->input('label'));
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'label.required' => 'Écris ce qu’il faut ramener.',
            'label.max' => 'C’est trop long (60 caractères maximum).',
            'quantity.required' => 'Indique combien il en faut.',
            'quantity.min' => 'Il en faut au moins 1.',
            'quantity.max' => 'Pas plus de '.BringItem::MAX_QUANTITY.'.',
        ];
    }
}
