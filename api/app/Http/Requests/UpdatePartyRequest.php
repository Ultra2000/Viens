<?php

namespace App\Http\Requests;

use App\Enums\PartyKind;
use App\Enums\PosterColor;
use App\Models\Party;
use App\Rules\Respectful;
use App\Support\PayNumber;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Modification d'une soirée par son organisateur.
 * Envoyer startsAt sur une soirée en sondage fixe la date et clôt le sondage.
 */
class UpdatePartyRequest extends FormRequest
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
            'title' => ['sometimes', 'required', 'string', new Respectful, 'max:60'],
            'color' => ['sometimes', 'required', Rule::enum(PosterColor::class)],
            'kind' => ['sometimes', 'required', Rule::enum(PartyKind::class)],
            'startsAt' => ['sometimes', 'required', 'date'],
            'place' => ['sometimes', 'nullable', 'string', new Respectful, 'max:120'],
            'city' => ['sometimes', 'required', 'string', new Respectful, 'max:120'],
            'address' => ['sometimes', 'nullable', 'string', new Respectful, 'max:255'],
            'addressApproval' => ['sometimes', 'required', 'boolean'],
            'description' => ['sometimes', 'nullable', 'string', new Respectful, 'max:2000'],
            'bringEnabled' => ['sometimes', 'required', 'boolean'],
            'kittyEnabled' => ['sometimes', 'required', 'boolean'],
            'kittyUrl' => ['sometimes', 'nullable', 'url:https', 'max:255'],
            ...PayNumber::rules('kittyPhone', 'kittyNetwork'),
            'maxPlusOnes' => ['sometimes', 'required', 'integer', 'min:0', 'max:'.Party::MAX_PLUS_ONES],
            // Déplacer la photo de l'affiche : la partie à montrer, en %.
            'coverX' => ['sometimes', 'integer', 'between:0,100'],
            'coverY' => ['sometimes', 'integer', 'between:0,100'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return PayNumber::messages('kittyPhone');
    }
}
