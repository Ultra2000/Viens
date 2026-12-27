<?php

namespace App\Http\Requests;

use App\Enums\Rsvp;
use App\Models\BringItem;
use App\Models\Party;
use App\Rules\Respectful;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Réponse d'un invité (sans compte) : prénom, réponse, et ce qu'il ramène (en quelle quantité).
 */
class RespondToInvitationRequest extends FormRequest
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
            'name' => ['required', 'string', new Respectful, 'max:40'],
            'rsvp' => ['required', Rule::enum(Rsvp::class)],
            // Ce que je ramène : une ligne existante (itemId) ou ma propre proposition (label), avec la quantité.
            'bring' => ['nullable', 'array', 'max:'.BringItem::MAX_PER_PARTY],
            'bring.*' => ['array:itemId,label,quantity'],
            'bring.*.itemId' => ['nullable', 'integer', 'required_without:bring.*.label', 'distinct'],
            'bring.*.label' => ['nullable', 'string', new Respectful, 'max:60', 'required_without:bring.*.itemId'],
            'bring.*.quantity' => ['required', 'integer', 'min:1', 'max:'.BringItem::MAX_QUANTITY],
            // Je viens accompagné·e : combien, et leurs prénoms si je veux (la limite est celle de la soirée).
            'plusOnes' => ['sometimes', 'integer', 'min:0', 'max:'.Party::MAX_PLUS_ONES],
            'plusOneNames' => ['nullable', 'array', 'max:'.Party::MAX_PLUS_ONES],
            'plusOneNames.*' => ['nullable', 'string', new Respectful, 'max:40'],
            // Pour recevoir les infos de la soirée (changement d'heure, code, photos).
            'email' => ['nullable', 'string', 'email', 'max:120'],
        ];
    }

    /**
     * Les prénoms des accompagnants, nettoyés (un par accompagnant, vides retirés), ou null.
     *
     * @return list<string>|null
     */
    public function plusOneNames(int $plusOnes): ?array
    {
        $names = collect($this->validated('plusOneNames') ?? [])
            ->take($plusOnes)
            ->map(fn (?string $name): string => trim((string) $name))
            ->filter()
            ->values()
            ->all();

        return $names ?: null;
    }

    /**
     * Ce que l'invité veut réserver, par ligne existante.
     *
     * @return array<int, int> quantité par itemId
     */
    public function claimedItems(): array
    {
        return collect($this->validated('bring') ?? [])
            ->filter(fn (array $line): bool => isset($line['itemId']))
            ->mapWithKeys(fn (array $line): array => [(int) $line['itemId'] => (int) $line['quantity']])
            ->all();
    }

    /**
     * Ses propres propositions (« Un gâteau », 1).
     *
     * @return list<array{label: string, quantity: int}>
     */
    public function proposals(): array
    {
        return collect($this->validated('bring') ?? [])
            ->filter(fn (array $line): bool => ! isset($line['itemId']) && trim((string) ($line['label'] ?? '')) !== '')
            ->map(fn (array $line): array => ['label' => trim($line['label']), 'quantity' => (int) $line['quantity']])
            ->values()
            ->all();
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'bring.*.label.max' => 'Ta proposition est trop longue (60 caractères maximum).',
            'bring.*.quantity.min' => 'Choisis au moins 1.',
            'bring.*.quantity.max' => 'Pas plus de '.BringItem::MAX_QUANTITY.'.',
            'plusOneNames.*.max' => 'Ce prénom est trop long (40 caractères maximum).',
            'email.email' => 'Cette adresse e-mail n’a pas l’air valide.',
        ];
    }
}
