<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Réglages du cadeau commun par l'organisateur. Seuls les champs envoyés changent.
 */
class UpdatePartyGiftRequest extends FormRequest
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
            'enabled' => ['sometimes', 'boolean'],
            'for' => ['sometimes', 'nullable', 'string', 'max:40'],
            'goal' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100000'],
            'surprise' => ['sometimes', 'boolean'],
            'url' => ['sometimes', 'nullable', 'url:https', 'max:255'],
            'chosenIdeaId' => [
                'sometimes',
                'nullable',
                'integer',
                Rule::exists('gift_ideas', 'id')->where('party_id', $this->route('party')->id),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'for.max' => 'Le prénom est trop long (40 caractères maximum).',
            'goal.integer' => 'L’objectif doit être un nombre d’euros.',
            'goal.min' => 'L’objectif doit être d’au moins 1 €.',
            'goal.max' => 'L’objectif est trop élevé.',
            'url.url' => 'Colle un lien qui commence par https:// (Lydia, Wero, PayPal…).',
            'chosenIdeaId.exists' => 'Cette idée n’existe plus.',
        ];
    }
}
