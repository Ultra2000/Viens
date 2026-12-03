<?php

namespace App\Http\Requests;

use App\Enums\Rsvp;
use App\Models\BringItem;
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
            'name' => ['required', 'string', 'max:40'],
            'rsvp' => ['required', Rule::enum(Rsvp::class)],
            // Ce que je ramène : une ligne existante (itemId) ou ma propre proposition (label), avec la quantité.
            'bring' => ['nullable', 'array', 'max:'.BringItem::MAX_PER_PARTY],
            'bring.*' => ['array:itemId,label,quantity'],
            'bring.*.itemId' => ['nullable', 'integer', 'required_without:bring.*.label', 'distinct'],
            'bring.*.label' => ['nullable', 'string', 'max:60', 'required_without:bring.*.itemId'],
            'bring.*.quantity' => ['required', 'integer', 'min:1', 'max:'.BringItem::MAX_QUANTITY],
        ];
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
        ];
    }
}
