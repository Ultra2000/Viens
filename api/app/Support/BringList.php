<?php

namespace App\Support;

use App\Models\BringItem;
use App\Models\Guest;
use App\Models\Party;
use Illuminate\Validation\ValidationException;

/**
 * Les réservations d'un invité dans « qui ramène quoi ».
 *
 * Remplace en une fois tout ce qu'il ramène : on ne réserve jamais plus que ce
 * qui reste, pour éviter les 15 paquets de chips et aucune boisson.
 * À appeler dans une transaction.
 */
class BringList
{
    /**
     * @param  array<int, int>  $claims  quantité par ligne existante
     * @param  list<array{label: string, quantity: int}>  $proposals  ses propres propositions
     *
     * @throws ValidationException
     */
    public static function reserve(Party $party, Guest $guest, array $claims, array $proposals): void
    {
        $items = $party->items()->with('claims')->lockForUpdate()->get()->keyBy('id');

        foreach ($claims as $itemId => $quantity) {
            $item = $items->get($itemId) ?? self::fail('Une des choses à ramener a été retirée. Recharge la page.');

            if ($item->isProposedBy($guest)) {
                // Sa propre proposition : la quantité suit ce qu'il apporte.
                $item->update(['quantity' => $quantity + $item->claims->where('guest_id', '!=', $guest->id)->sum('quantity')]);
            } elseif ($quantity > $item->remainingFor($guest)) {
                $left = $item->remainingFor($guest);
                self::fail($left === 0
                    ? "« {$item->label} » est déjà complet. Choisis autre chose !"
                    : "Il ne reste que {$left} « {$item->label} » à prendre.");
            }

            $item->claims()->updateOrCreate(['guest_id' => $guest->id], ['quantity' => $quantity]);
        }

        $guest->claims()->whereNotIn('bring_item_id', array_keys($claims))->delete();

        $position = (int) $items->max('position');
        foreach ($proposals as $proposal) {
            if ($items->contains(fn (BringItem $item): bool => mb_strtolower($item->label) === mb_strtolower($proposal['label']))) {
                self::fail("« {$proposal['label']} » est déjà dans la liste : choisis-le plus haut.");
            }
            if ($items->count() >= BringItem::MAX_PER_PARTY) {
                self::fail('La liste est pleine : choisis parmi ce qui est demandé.');
            }

            $item = $party->items()->make([
                'label' => $proposal['label'],
                'quantity' => $proposal['quantity'],
                'position' => ++$position,
            ]);
            $item->addedBy()->associate($guest);
            $item->save();
            $item->claims()->create(['guest_id' => $guest->id, 'quantity' => $proposal['quantity']]);
            $items->put($item->id, $item);
        }

        self::forgetUnclaimedProposals($party, $guest);
    }

    /**
     * Il ne vient plus : ses réservations sont libérées.
     */
    public static function release(Party $party, Guest $guest): void
    {
        $guest->claims()->delete();
        self::forgetUnclaimedProposals($party, $guest);
    }

    /**
     * Il est retiré de la soirée. Ce qu'il avait proposé et que d'autres ramènent aussi reste dans la liste.
     */
    public static function forget(Party $party, Guest $guest): void
    {
        self::release($party, $guest);
        $party->items()->whereBelongsTo($guest, 'addedBy')->withSum('claims', 'quantity')->get()
            ->each(fn (BringItem $item) => $item->forceFill(['added_by_guest_id' => null, 'quantity' => (int) $item->claims_sum_quantity])->save());
    }

    /**
     * Une proposition que plus personne ne ramène disparaît de la liste.
     */
    private static function forgetUnclaimedProposals(Party $party, Guest $guest): void
    {
        $party->items()->whereBelongsTo($guest, 'addedBy')->whereDoesntHave('claims')->delete();
    }

    /**
     * @throws ValidationException
     */
    private static function fail(string $message): never
    {
        throw ValidationException::withMessages(['bring' => $message]);
    }
}
