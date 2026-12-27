<?php

namespace App\Http\Requests;

use App\Rules\Respectful;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Un message de la discussion : du texte, ou un sondage (question et 2 à 6 choix).
 */
class StoreChatMessageRequest extends FormRequest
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
            'body' => ['required_without:poll', 'nullable', 'string', new Respectful, 'max:1000'],
            'poll' => ['sometimes', 'array:question,options'],
            'poll.question' => ['required_with:poll', 'string', new Respectful, 'max:120'],
            'poll.options' => ['required_with:poll', 'array', 'min:2', 'max:6'],
            'poll.options.*' => ['required', 'string', new Respectful, 'max:60', 'distinct'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'body.required_without' => 'Écris ton message.',
            'body.max' => 'Ton message est trop long (1000 caractères maximum).',
            'poll.question.required_with' => 'Pose ta question.',
            'poll.options.min' => 'Il faut au moins 2 choix.',
            'poll.options.max' => 'Pas plus de 6 choix.',
            'poll.options.*.required' => 'Un des choix est vide.',
            'poll.options.*.distinct' => 'Deux choix sont identiques.',
        ];
    }
}
