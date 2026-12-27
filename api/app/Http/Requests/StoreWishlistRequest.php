<?php

namespace App\Http\Requests;

use App\Enums\Currency;
use App\Enums\PosterColor;
use App\Enums\WishlistOccasion;
use App\Models\Wishlist;
use App\Rules\Respectful;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Créer (POST) ou modifier (PATCH) une liste d'envies. À la création, les cadeaux peuvent venir avec.
 */
class StoreWishlistRequest extends FormRequest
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
        $creating = $this->isMethod('POST');
        $required = $creating ? 'required' : 'sometimes';

        return [
            'title' => [$required, 'string', new Respectful, 'max:60'],
            'color' => [$required, Rule::enum(PosterColor::class)],
            'occasion' => ['sometimes', Rule::enum(WishlistOccasion::class)],
            'occasionOn' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'note' => ['sometimes', 'nullable', 'string', new Respectful, 'max:280'],
            ...($creating ? [
                'items' => ['sometimes', 'array', 'max:'.Wishlist::MAX_ITEMS],
                'currency' => ['sometimes', Rule::enum(Currency::class)],
                ...WishItemRequest::itemRules('required', 'items.*.', $this->currency()),
            ] : []),
        ];
    }

    /** La devise après l'enregistrement : celle envoyée, sinon celle déjà choisie, sinon celle du compte. */
    public function currency(): Currency
    {
        return Currency::tryFrom((string) $this->input('currency'))
            ?? $this->route('wishlist')?->currency
            ?? $this->user()->currency
            ?? Currency::Euro;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'title.required' => 'Donne un nom à ta liste.',
            'title.max' => 'Le nom de la liste est trop long (60 caractères maximum).',
            'note.max' => 'Le petit mot est trop long (280 caractères maximum).',
            'items.max' => 'Pas plus de '.Wishlist::MAX_ITEMS.' cadeaux.',
            ...WishItemRequest::itemMessages('items.*.'),
        ];
    }
}
