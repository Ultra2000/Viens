<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\WishlistViewResource;
use App\Models\WishItem;
use App\Models\Wishlist;
use App\Support\Activity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Le lien d'une liste d'envies (kichill.com/l/<code>), ouvert sans compte.
 *
 * Un ami réserve le cadeau qu'il offre. À sa première réservation, son appareil reçoit un jeton,
 * renvoyé ensuite dans l'en-tête X-Wish-Token : c'est ce qui lui permet d'annuler. Un ami connecté
 * est aussi reconnu par son compte.
 */
class WishlistLinkController extends Controller
{
    public const TOKEN_HEADER = 'X-Wish-Token';

    public function show(Request $request, Wishlist $wishlist): WishlistViewResource
    {
        return $this->view($request, $wishlist);
    }

    /**
     * « Je l'offre » : le cadeau devient « pris » pour tout le monde.
     */
    public function reserve(Request $request, Wishlist $wishlist, WishItem $item): JsonResponse
    {
        $user = $request->user('sanctum');
        abort_if($wishlist->isOwnedBy($user), Response::HTTP_FORBIDDEN, 'C’est ta liste : laisse tes amis choisir !');

        $token = $request->header(self::TOKEN_HEADER) ?: WishItem::newToken();

        $newlyTaken = DB::transaction(function () use ($item, $token, $user): bool {
            $item = WishItem::whereKey($item->id)->lockForUpdate()->firstOrFail();

            if ($item->isReservedBy($token, $user)) {
                return false;
            }

            if ($item->isTaken()) {
                throw ValidationException::withMessages([
                    'item' => 'Quelqu’un vient de le réserver. Choisis-en un autre !',
                ]);
            }

            $item->reserveFor($token, $user);
            $item->save();

            return true;
        });

        if ($newlyTaken) {
            Activity::wishTaken($wishlist, $item->refresh());
        }

        return response()->json([
            'wishToken' => $token,
            'wishlist' => $this->view($request, $wishlist, $token),
        ]);
    }

    /**
     * « Finalement non » : le cadeau redevient libre. Seul celui qui l'a réservé peut l'annuler.
     */
    public function release(Request $request, Wishlist $wishlist, WishItem $item): WishlistViewResource
    {
        abort_unless(
            $item->isReservedBy($request->header(self::TOKEN_HEADER), $request->user('sanctum')),
            Response::HTTP_FORBIDDEN,
            'Seule la personne qui l’a réservé peut l’annuler.',
        );

        $item->release();
        $item->save();
        Activity::wishReleased($wishlist, $item);

        return $this->view($request, $wishlist);
    }

    private function view(Request $request, Wishlist $wishlist, ?string $token = null): WishlistViewResource
    {
        return new WishlistViewResource(
            $wishlist->load(['owner', 'items']),
            $token ?? $request->header(self::TOKEN_HEADER),
            $request->user('sanctum'),
        );
    }
}
