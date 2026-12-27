<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Str;

/**
 * Refuse les propos haineux, les insultes graves, les menaces et l'incitation au suicide (demandé par l'App Store).
 *
 * La liste est courte exprès : entre amis, on jure et on se chambre. Ce qui passe se signale.
 * Sont évités les mots qui ont un sens courant : « NTM » (le groupe), « fdp » (frais de port), « bâtard » (le pain)…
 */
class Respectful implements ValidationRule
{
    private const GROUPS = 'arabe|juif|juive|noir|noire|negre|negresse|blanc|rebeu|renoi|feuj|gitan|pd|pede|gouine|chinois|musulman|musulmane|jaune';

    /** Mots et expressions entiers, sans accent. Un « s » final est accepté. */
    private const WORDS = [
        // Haine
        'bougnoule', 'bougnoul', 'youpin', 'youpine', 'youtre', 'chinetoque', 'niakoue', 'tarlouze', 'tafiole',
        'heil hitler', 'sieg heil', 'nigger', 'faggot', 'kike', 'tranny',
        // Insultes graves
        'pute', 'fils de pute', 'salope', 'encule', 'enculee', 'connasse', 'pouffiasse', 'poufiasse',
        'nique ta mere', 'nique ta race', 'whore', 'slut', 'cunt', 'motherfucker',
        // Menaces, incitation au suicide
        'te violer', 'suicide toi', 'va te suicider', 'va te pendre', 'va crever', 'kill yourself', 'kys',
        // Sexe
        'child porn', 'pornhub', 'xvideos', 'xnxx', 'onlyfans',
    ];

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && ! self::allows($value)) {
            $fail('Ce texte contient des mots interdits sur '.config('app.name').'. Reformule-le.');
        }
    }

    public static function allows(string $text): bool
    {
        return preg_match(self::pattern(), self::normalize($text)) !== 1;
    }

    private static function pattern(): string
    {
        static $pattern = null;

        return $pattern ??= '/\b(?:'.implode('|', [
            ...array_map(self::loose(...), self::WORDS),
            'sales? (?:'.self::GROUPS.')',
            'morts? aux (?:'.self::GROUPS.'|homo)',
            'pedoporn[a-z]*',
        ]).')s?\b/';
    }

    /** « pute » reconnaît « puuute », mais pas le nom « Putte » : une lettre seule est là une fois, ou au moins trois. */
    private static function loose(string $words): string
    {
        return preg_replace_callback('/([a-z])\1*/', fn (array $run): string => strlen($run[0]) === 1
            ? "{$run[1]}(?:{$run[1]}{2,})?"
            : "{$run[1]}{".strlen($run[0]).',}', $words);
    }

    /** Sans accent ni majuscule, chiffres lus comme des lettres (« s4l0pe »), lettres séparées recollées (« p.u.t.e »). */
    private static function normalize(string $text): string
    {
        $text = Str::lower(Str::ascii((string) preg_replace('/\p{Cf}+/u', '', $text)));
        $text = strtr($text, ['0' => 'o', '1' => 'i', '3' => 'e', '4' => 'a', '5' => 's', '7' => 't', '@' => 'a', '$' => 's']);
        $text = (string) preg_replace_callback(
            '/(?<![a-z])[a-z](?:[\s.\-_*]+[a-z](?![a-z]))+/',
            fn (array $letters): string => (string) preg_replace('/[^a-z]+/', '', $letters[0]),
            $text,
        );

        return (string) preg_replace('/[^a-z]+/', ' ', $text);
    }
}
