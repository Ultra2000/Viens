<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * La photo de fond de l'affiche, choisie par l'organisateur.
 */
class StorePartyCoverRequest extends FormRequest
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
            // Dimensions limitées : le serveur doit ouvrir l'image entière en mémoire. L'app envoie 2000 px au plus.
            'photo' => ['bail', 'required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240', 'dimensions:max_width=4000,max_height=4000'],
            // La partie à montrer, en % ; au centre par défaut.
            'x' => ['sometimes', 'integer', 'between:0,100'],
            'y' => ['sometimes', 'integer', 'between:0,100'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'photo.required' => 'Choisis une photo.',
            'photo.uploaded' => 'Cette photo est trop lourde.',
            'photo.image' => 'Ce fichier n’est pas une photo.',
            'photo.mimes' => 'Formats acceptés : JPEG, PNG ou WebP.',
            'photo.max' => 'Cette photo est trop lourde (10 Mo au plus).',
            'photo.dimensions' => 'Cette photo est trop grande (4000 pixels au plus).',
        ];
    }
}
