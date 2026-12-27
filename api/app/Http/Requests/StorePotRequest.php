<?php

namespace App\Http\Requests;

use App\Enums\Currency;
use App\Enums\PosterColor;
use App\Enums\PotOccasion;
use App\Models\Pot;
use App\Rules\Respectful;
use App\Support\PayNumber;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Créer (POST) ou modifier (PATCH) un cadeau commun sans soirée.
 * À la création, les idées peuvent venir avec ; en modification, on peut valider une idée.
 */
class StorePotRequest extends FormRequest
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
            'for' => [$required, 'string', new Respectful, 'max:40'],
            'occasion' => ['sometimes', Rule::enum(PotOccasion::class)],
            'color' => [$required, Rule::enum(PosterColor::class)],
            'currency' => ['sometimes', Rule::enum(Currency::class)],
            'goal' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:'.$this->currency()->maxTotal()],
            'url' => ['sometimes', 'nullable', 'url:https', 'max:255'],
            ...PayNumber::rules('payPhone', 'payNetwork'),
            'deadlineOn' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'note' => ['sometimes', 'nullable', 'string', new Respectful, 'max:280'],
            ...($creating ? [
                'ideas' => ['sometimes', 'array', 'max:'.Pot::MAX_IDEAS],
                'ideas.*' => ['required', 'string', new Respectful, 'max:60', 'distinct:ignore_case'],
            ] : [
                'chosenIdeaId' => [
                    'sometimes',
                    'nullable',
                    'integer',
                    Rule::exists('pot_ideas', 'id')->where('pot_id', $this->route('pot')?->id),
                ],
            ]),
        ];
    }

    /** La devise après l'enregistrement : celle envoyée, sinon celle déjà choisie, sinon celle du compte. */
    public function currency(): Currency
    {
        return Currency::tryFrom((string) $this->input('currency'))
            ?? $this->route('pot')?->currency
            ?? $this->user()->currency
            ?? Currency::Euro;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'title.required' => 'Donne un nom au cadeau commun.',
            'title.max' => 'Le nom est trop long (60 caractères maximum).',
            'for.required' => 'Pour qui est le cadeau ?',
            'for.max' => 'Le prénom est trop long (40 caractères maximum).',
            'goal.integer' => 'L’objectif doit être un montant sans virgule.',
            'goal.min' => 'L’objectif doit être d’au moins 1.',
            'goal.max' => 'L’objectif est trop élevé.',
            'url.url' => 'Colle un lien qui commence par https://.',
            ...PayNumber::messages('payPhone'),
            'note.max' => 'Le petit mot est trop long (280 caractères maximum).',
            'ideas.max' => 'Pas plus de '.Pot::MAX_IDEAS.' idées.',
            'ideas.*.required' => 'Écris ton idée.',
            'ideas.*.max' => 'L’idée est trop longue (60 caractères maximum).',
            'ideas.*.distinct' => 'Cette idée est déjà dans la liste.',
            'chosenIdeaId.exists' => 'Cette idée n’existe plus.',
        ];
    }
}
