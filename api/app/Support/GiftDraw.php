<?php

namespace App\Support;

/**
 * Tire au sort qui offre à qui.
 *
 * Règles : personne ne se tire soi-même, les paires exclues ne se tirent pas (dans aucun sens),
 * et, quand c'est possible, deux personnes ne se tirent pas mutuellement (A → B et B → A).
 * Recherche aléatoire avec retour arrière : on trouve toujours une solution s'il en existe une.
 */
class GiftDraw
{
    /** Garde-fou contre les recherches trop longues (exclusions très nombreuses). */
    private const MAX_STEPS = 200_000;

    private int $steps = 0;

    /** @var array<int, array<int, true>> */
    private array $forbidden = [];

    /**
     * @param  list<int>  $ids  Identifiants des participants.
     * @param  list<array{0: int, 1: int}>  $exclusions  Paires qui ne se tirent pas.
     * @return array<int, int>|null Donneur => destinataire, ou null si c'est impossible.
     */
    public static function assign(array $ids, array $exclusions = []): ?array
    {
        if (count($ids) < 2) {
            return null;
        }

        $draw = new self;
        foreach ($exclusions as [$a, $b]) {
            $draw->forbidden[$a][$b] = true;
            $draw->forbidden[$b][$a] = true;
        }

        // D'abord sans paires mutuelles (plus de surprise), puis sans cette préférence.
        $strict = count($ids) > 2 ? $draw->search($ids, true) : null;

        return $strict ?? $draw->search($ids, false);
    }

    /**
     * @param  list<int>  $ids
     * @return array<int, int>|null
     */
    private function search(array $ids, bool $avoidMutual): ?array
    {
        $this->steps = 0;
        $givers = $ids;
        shuffle($givers);
        $assignment = [];

        return $this->place($givers, 0, $ids, $assignment, [], $avoidMutual) ? $assignment : null;
    }

    /**
     * @param  list<int>  $givers
     * @param  list<int>  $ids
     * @param  array<int, int>  $assignment
     * @param  array<int, true>  $taken
     */
    private function place(array $givers, int $index, array $ids, array &$assignment, array $taken, bool $avoidMutual): bool
    {
        if ($index === count($givers)) {
            return true;
        }

        if (++$this->steps > self::MAX_STEPS) {
            return false;
        }

        $giver = $givers[$index];
        $candidates = $ids;
        shuffle($candidates);

        foreach ($candidates as $recipient) {
            if ($recipient === $giver || isset($taken[$recipient]) || isset($this->forbidden[$giver][$recipient])) {
                continue;
            }

            if ($avoidMutual && ($assignment[$recipient] ?? null) === $giver) {
                continue;
            }

            $assignment[$giver] = $recipient;
            $taken[$recipient] = true;

            if ($this->place($givers, $index + 1, $ids, $assignment, $taken, $avoidMutual)) {
                return true;
            }

            unset($assignment[$giver], $taken[$recipient]);
        }

        return false;
    }
}
