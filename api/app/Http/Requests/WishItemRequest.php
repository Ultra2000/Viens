<?php

namespace App\Http\Requests;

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

        return self::itemRules($required);
    }

    /**
     * @return array<string, array<int, string>>
     */
    public static function itemRules(string $required = 'required', string $prefix = ''): array
    {
        return [
            "{$prefix}label" => [$required, 'string', 'max:80'],
            "{$prefix}url" => ['sometimes', 'nullable', 'url:http,https', 'max:500'],
            "{$prefix}price" => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100000'],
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
            "{$prefix}price.integer" => 'Le prix est un nombre d’euros.',
            "{$prefix}price.min" => 'Le prix est un nombre d’euros.',
        ];
    }
}
