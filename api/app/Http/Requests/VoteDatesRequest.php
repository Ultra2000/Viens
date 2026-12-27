<?php

namespace App\Http\Requests;

use App\Rules\Respectful;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Dispos d'un invité au sondage de dates.
 */
class VoteDatesRequest extends FormRequest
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
            'optionIds' => ['present', 'array', 'max:10'],
            'optionIds.*' => ['integer', 'distinct'],
        ];
    }
}
