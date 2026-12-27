<?php

namespace App\Http\Requests;

use App\Enums\Currency;
use App\Rules\Respectful;
use App\Support\PayNumber;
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
            'for' => ['sometimes', 'nullable', 'string', new Respectful, 'max:40'],
            'currency' => ['sometimes', Rule::enum(Currency::class)],
            'goal' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:'.$this->currency()->maxTotal()],
            'surprise' => ['sometimes', 'boolean'],
            'url' => ['sometimes', 'nullable', 'url:https', 'max:255'],
            ...PayNumber::rules('payPhone', 'payNetwork'),
            'chosenIdeaId' => [
                'sometimes',
                'nullable',
                'integer',
                Rule::exists('gift_ideas', 'id')->where('party_id', $this->route('party')->id),
            ],
        ];
    }

    /** La devise après l'enregistrement : celle envoyée, sinon celle déjà choisie, sinon celle du compte. */
    public function currency(): Currency
    {
        return Currency::tryFrom((string) $this->input('currency'))
            ?? ($this->route('party')->gift_key !== null ? $this->route('party')->gift_currency : null)
            ?? $this->user()->currency
            ?? Currency::Euro;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'for.max' => 'Le prénom est trop long (40 caractères maximum).',
            'goal.integer' => 'L’objectif doit être un montant sans virgule.',
            'goal.min' => 'L’objectif doit être d’au moins 1.',
            'goal.max' => 'L’objectif est trop élevé.',
            'url.url' => 'Colle un lien qui commence par https://.',
            ...PayNumber::messages('payPhone'),
            'chosenIdeaId.exists' => 'Cette idée n’existe plus.',
        ];
    }
}
