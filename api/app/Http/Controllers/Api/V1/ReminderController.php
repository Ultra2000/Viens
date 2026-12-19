<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\Rsvp;
use App\Http\Controllers\Controller;
use App\Models\BringItem;
use App\Models\GiftExchange;
use App\Models\GiftParticipant;
use App\Models\Guest;
use App\Models\Party;
use App\Support\Activity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * « Relancer » : ceux qui ont un compte reçoivent la relance dessus (activité et notification).
 * Les autres restent à relancer par message : l'app ouvre alors le partage du téléphone.
 */
class ReminderController extends Controller
{
    public function party(Request $request, Party $party): JsonResponse
    {
        Gate::authorize('update', $party);

        $about = $request->validate(['about' => ['required', Rule::in(['answer', 'bring'])]])['about'];

        if ($party->isOver()) {
            throw ValidationException::withMessages(['about' => 'Cette soirée est passée.']);
        }

        $guests = $party->guests()
            ->where(fn ($query) => $query->whereNull('user_id')->orWhere('user_id', '!=', $party->user_id))
            ->when(
                $about === 'answer',
                fn ($query) => $query->where('rsvp', Rsvp::Maybe->value),
                // Ceux qui viennent et n'ont encore rien pris.
                fn ($query) => $query->where('rsvp', Rsvp::Yes->value)->whereDoesntHave('claims'),
            )
            ->get();

        $missing = $about === 'bring' ? $this->missing($party) : null;

        if ($about === 'bring' && ! $missing) {
            throw ValidationException::withMessages(['about' => 'Il ne manque plus rien.']);
        }

        return $this->remind(
            $guests->map(fn (Guest $guest): array => ['name' => $guest->name, 'userId' => $guest->user_id]),
            fn (array $userIds): array => Activity::remind($party->host, $userIds, [
                'key' => "remind-{$about}:{$party->id}",
                'title' => $about === 'answer'
                    ? "{$party->host->name} te relance : tu viens ?"
                    : "{$party->host->name} te relance : tu ramènes quoi ?",
                'detail' => $missing ? "{$party->title} · il manque : {$missing}" : $party->title,
                'href' => "/c/{$party->link}",
            ]),
        );
    }

    public function draw(GiftExchange $giftExchange): JsonResponse
    {
        Gate::authorize('update', $giftExchange);

        // Prénom pas rattaché à un compte, mais tirage lié à une soirée : on reconnaît l'invité à son prénom, s'il est le seul à le porter.
        $guests = $giftExchange->party?->guests()->whereNotNull('user_id')->get()
            ->groupBy(fn (Guest $guest): string => mb_strtolower(trim($guest->name))) ?? collect();

        $late = $giftExchange->participants()->whereNull('revealed_at')->get()
            ->map(function (GiftParticipant $participant) use ($guests): array {
                $sameName = $guests->get(mb_strtolower(trim($participant->name)));

                return [
                    'name' => $participant->name,
                    'userId' => $participant->user_id ?? ($sameName?->count() === 1 ? $sameName->first()->user_id : null),
                ];
            })
            ->reject(fn (array $person): bool => $person['userId'] === $giftExchange->user_id)
            ->values();

        return $this->remind($late, fn (array $userIds): array => Activity::remind($giftExchange->host, $userIds, [
            'key' => "remind-draw:{$giftExchange->id}",
            'title' => "{$giftExchange->host->name} te relance : découvre ton tirage",
            'detail' => $giftExchange->title,
            'href' => "/t/{$giftExchange->code}",
        ]));
    }

    /**
     * @param  Collection<int, array{name: string, userId: int|null}>  $people
     * @param  callable(list<int>): list<int>  $send  renvoie les comptes prévenus maintenant
     */
    private function remind(Collection $people, callable $send): JsonResponse
    {
        $withAccount = $people->whereNotNull('userId');
        $sent = $send($withAccount->pluck('userId')->unique()->values()->all());

        return response()->json([
            'sent' => $withAccount->whereIn('userId', $sent)->pluck('name')->values(),
            // Déjà relancés il y a peu : on ne les dérange pas une 2e fois.
            'recent' => $withAccount->whereNotIn('userId', $sent)->pluck('name')->values(),
            'withoutAccount' => $people->whereNull('userId')->pluck('name')->values(),
        ]);
    }

    /** « 2 boissons, glaçons » : ce qui reste à réserver. */
    private function missing(Party $party): ?string
    {
        return $party->items()->with('claims')->get()
            ->filter(fn (BringItem $item): bool => $item->remainingFor() > 0)
            ->map(fn (BringItem $item): string => BringItem::describe($item->label, $item->remainingFor()))
            ->join(', ') ?: null;
    }
}
