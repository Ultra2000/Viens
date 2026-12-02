<?php

namespace App\Http\Requests;

use App\Enums\PartyKind;
use App\Enums\PosterColor;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Création d'une soirée depuis l'écran « Nouvelle soirée ».
 * Une seule date = date fixe ; plusieurs dates avec poll = sondage.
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
            'title' => ['required', 'string', 'max:60'],
            'color' => ['required', Rule::enum(PosterColor::class)],
            'kind' => ['required', Rule::enum(PartyKind::class)],
            'poll' => ['required', 'boolean'],
            'dates' => ['required', 'array', 'min:1', 'max:10', Rule::when($this->boolean('poll'), ['min:2'], ['max:1'])],
            'dates.*' => ['required', 'date', 'after:now', 'distinct'],
            'place' => ['nullable', 'string', 'max:120'],
            'city' => ['nullable', 'string', 'max:120'],
            'address' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'bringEnabled' => ['required', 'boolean'],
            'items' => ['nullable', 'array', 'max:20'],
            'items.*' => ['required', 'string', 'max:60', 'distinct'],
            'kittyEnabled' => ['required', 'boolean'],
            'kittyUrl' => ['nullable', 'url:https', 'max:255'],
        ];
    }
}
