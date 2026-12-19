<?php

namespace App\Support;

/**
 * Le numéro Mobile Money (MTN MoMo, Orange Money…) que l'organisateur donne pour recevoir les parts,
 * à la place ou en plus d'un lien de paiement. Kichill l'affiche seulement : chacun paie depuis son appli.
 */
class PayNumber
{
    /**
     * @return array<string, list<string>>
     */
    public static function rules(string $phone, string $network): array
    {
        return [
            // De 8 à 15 chiffres, séparés ou non, avec ou sans indicatif.
            $phone => ['sometimes', 'nullable', 'string', 'max:30', 'regex:/^\+?\d(?:[ .\-]{0,2}\d){7,14}$/'],
            $network => ['sometimes', 'nullable', 'string', 'max:30'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function messages(string $phone): array
    {
        $message = 'Vérifie le numéro : écris-le en entier, comme +229 01 97 00 00 00.';

        return ["$phone.regex" => $message, "$phone.max" => $message];
    }
}
