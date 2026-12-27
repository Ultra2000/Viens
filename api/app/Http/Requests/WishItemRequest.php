<?php

namespace App\Http\Requests;

use App\Enums\Currency;
use App\Rules\Respectful;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Un cadeau de la liste d'envies : ajout (POST, label obligatoire) ou modification (PATCH).
 */
class WishItemRequest extends FormRequest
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
        $required = $this->isMethod('POST') ? 'required' : 'sometimes';

        return self::itemRules($required, '', $this->route('wishlist')->currency);
    }

    /**
     * @return array<string, array<int, string>>
     */
    public static function itemRules(string $required = 'required', string $prefix = '', Currency $currency = Currency::Euro): array
    {
        return [
            "{$prefix}label" => [$required, 'string', new Respectful, 'max:80'],
            "{$prefix}url" => ['sometimes', 'nullable', 'url:http,https', 'max:500'],
            "{$prefix}price" => ['sometimes', 'nullable', 'integer', 'min:1', 'max:'.$currency->maxTotal()],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return self::itemMessages();
    }

    /**
     * @return array<string, string>
     */
    public static function itemMessages(string $prefix = ''): array
    {
        return [
            "{$prefix}label.required" => 'Donne un nom au cadeau.',
            "{$prefix}label.max" => 'Le nom du cadeau est trop long (80 caractères maximum).',
            "{$prefix}url.url" => 'Le lien du cadeau doit commencer par http:// ou https://.',
            "{$prefix}price.integer" => 'Le prix est un montant sans virgule.',
            "{$prefix}price.min" => 'Le prix doit être d’au moins 1.',
        ];
    }
}
