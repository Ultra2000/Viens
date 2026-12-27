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
 * Création d'une soirée depuis l'écran « Nouvelle soirée ».
 * Une seule date = date fixe ; plusieurs dates avec poll = sondage.
 * Avec fromPartyId : nouvelle soirée à partir d'une ancienne (liste à ramener, invités à prévenir).
 */
class StorePartyRequest extends FormRequest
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
            'title' => ['required', 'string', new Respectful, 'max:60'],
            'color' => ['required', Rule::enum(PosterColor::class)],
            'kind' => ['required', Rule::enum(PartyKind::class)],
            'poll' => ['required', 'boolean'],
            'dates' => ['required', 'array', 'min:1', 'max:10', Rule::when($this->boolean('poll'), ['min:2'], ['max:1'])],
            'dates.*' => ['required', 'date', 'after:now', 'distinct'],
            'place' => ['nullable', 'string', new Respectful, 'max:120'],
            'city' => ['nullable', 'string', new Respectful, 'max:120'],
            'address' => ['nullable', 'string', new Respectful, 'max:255'],
            'addressApproval' => ['sometimes', 'boolean'],
            'description' => ['nullable', 'string', new Respectful, 'max:2000'],
            'bringEnabled' => ['required', 'boolean'],
            'items' => ['nullable', 'array', 'max:20'],
            'items.*' => ['required', 'string', new Respectful, 'max:60', 'distinct'],
            'kittyEnabled' => ['required', 'boolean'],
            'kittyUrl' => ['nullable', 'url:https', 'max:255'],
            ...PayNumber::rules('kittyPhone', 'kittyNetwork'),
            'maxPlusOnes' => ['sometimes', 'integer', 'min:0', 'max:'.Party::MAX_PLUS_ONES],
            // « Organiser une nouvelle soirée » à partir d'une des miennes.
            'fromPartyId' => ['nullable', 'string', Rule::exists('parties', 'id')->where('user_id', $this->user()->id)],
            'copyItems' => ['sometimes', 'boolean'],
            'copyCover' => ['sometimes', 'boolean'],
            // La photo reprise peut être déplacée : la partie à montrer, en %.
            'coverX' => ['sometimes', 'integer', 'between:0,100'],
            'coverY' => ['sometimes', 'integer', 'between:0,100'],
            'reinvite' => ['nullable', Rule::in(['came', 'all'])],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'fromPartyId.exists' => 'La soirée d’origine est introuvable.',
            ...PayNumber::messages('kittyPhone'),
        ];
    }
}
