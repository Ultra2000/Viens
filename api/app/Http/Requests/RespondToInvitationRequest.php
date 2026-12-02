<?php

namespace App\Http\Requests;

use App\Enums\Rsvp;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Réponse d'un invité (sans compte) : prénom, réponse, et ce qu'il ramène.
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
            'itemId' => ['nullable', 'integer'],
        ];
    }
}
