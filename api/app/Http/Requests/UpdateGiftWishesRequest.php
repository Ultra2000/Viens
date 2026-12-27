<?php

namespace App\Http\Requests;

use App\Models\GiftParticipant;
use App\Rules\Respectful;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * La liste d'envies d'un participant, vue par la personne qui l'a tiré.
 */
class UpdateGiftWishesRequest extends FormRequest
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
            'wishes' => ['present', 'array', 'max:'.GiftParticipant::MAX_WISHES],
            'wishes.*' => ['required', 'string', new Respectful, 'max:60'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'wishes.max' => 'Pas plus de '.GiftParticipant::MAX_WISHES.' envies.',
            'wishes.*.max' => 'Une envie est trop longue (60 caractères maximum).',
            'wishes.*.required' => 'Une envie est vide.',
        ];
    }
}
