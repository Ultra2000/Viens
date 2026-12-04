<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Une photo envoyée depuis le lien de la soirée (une par requête : l'app montre l'avancement).
 */
class StorePartyPhotoRequest extends FormRequest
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
            'photo' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
            // Inutile pour l'organisateur ou un invité déjà reconnu.
            'name' => ['nullable', 'string', 'max:40'],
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
        ];
    }
}
