<?php

namespace App\Http\Requests;

use App\Enums\Currency;
use App\Enums\GiftTheme;
use App\Models\GiftExchange;
use App\Rules\Respectful;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Préparer et lancer un tirage de cadeaux (écran « Tirage de cadeaux »).
 * Les participants sont des prénoms ; les exclusions, des paires de prénoms.
 */
class StoreGiftExchangeRequest extends FormRequest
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
            'theme' => ['required', Rule::enum(GiftTheme::class)],
            'currency' => ['sometimes', Rule::enum(Currency::class)],
            'budget' => ['nullable', 'integer', 'min:1', 'max:'.$this->currency()->maxAmount()],
            'partyId' => ['nullable', 'string', Rule::exists('parties', 'id')->where('user_id', $this->user()->id)],
            'exchangeAt' => ['nullable', 'date'],
            'hostTakesPart' => ['required', 'boolean'],
            'participants' => ['required', 'array', 'max:'.GiftExchange::MAX_PARTICIPANTS],
            'participants.*' => ['required', 'string', new Respectful, 'max:40'],
            'exclusions' => ['nullable', 'array', 'max:20'],
            'exclusions.*' => ['array', 'size:2'],
            'exclusions.*.*' => ['required', 'string', 'max:40'],
        ];
    }

    /** La devise envoyée, sinon celle du compte, sinon l'euro. */
    public function currency(): Currency
    {
        return Currency::tryFrom((string) $this->input('currency')) ?? $this->user()->currency ?? Currency::Euro;
    }

    /**
     * Vérifications sur l'ensemble des prénoms, une fois les règles de base passées.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $names = $this->participantNames();
                $keys = array_map(self::key(...), $names);

                if (count($names) < GiftExchange::MIN_PARTICIPANTS) {
                    $validator->errors()->add('participants', 'Il faut au moins '.GiftExchange::MIN_PARTICIPANTS.' participants, toi compris.');
                } elseif (count(array_unique($keys)) !== count($keys)) {
                    $validator->errors()->add('participants', 'Deux participants ont le même prénom : ajoute une initiale pour les distinguer.');
                }

                foreach ($this->input('exclusions', []) as [$a, $b]) {
                    if (! in_array(self::key($a), $keys, true) || ! in_array(self::key($b), $keys, true)) {
                        $validator->errors()->add('exclusions', 'Une exclusion concerne quelqu’un qui ne participe pas.');
                    } elseif (self::key($a) === self::key($b)) {
                        $validator->errors()->add('exclusions', 'Une exclusion doit concerner deux personnes différentes.');
                    }
                }
            },
        ];
    }

    /**
     * Tous les prénoms, l'organisateur en premier s'il participe.
     *
     * @return list<string>
     */
    public function participantNames(): array
    {
        $names = array_map(fn ($name): string => trim((string) $name), $this->input('participants', []));
        if ($this->boolean('hostTakesPart')) {
            array_unshift($names, $this->user()->name);
        }

        return array_values(array_filter($names, fn (string $name): bool => $name !== ''));
    }

    /** Prénom normalisé pour comparer : « inès » et « Inès » sont la même personne. */
    public static function key(string $name): string
    {
        return mb_strtolower(trim($name));
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'title.required' => 'Donne un nom à ton échange.',
            'title.max' => 'Le nom est trop long (60 caractères maximum).',
            'budget.integer' => 'Le budget doit être un montant sans virgule.',
            'budget.min' => 'Le budget doit être d’au moins 1.',
            'budget.max' => 'Le budget ne peut pas dépasser '.$this->currency()->format($this->currency()->maxAmount()).'.',
            'partyId.exists' => 'Cette soirée est introuvable.',
            'participants.required' => 'Ajoute les participants.',
            'participants.max' => 'Pas plus de '.GiftExchange::MAX_PARTICIPANTS.' participants.',
            'participants.*.max' => 'Un prénom est trop long (40 caractères maximum).',
        ];
    }
}
