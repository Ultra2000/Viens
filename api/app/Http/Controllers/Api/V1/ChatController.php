<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\Rsvp;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreChatMessageRequest;
use App\Http\Resources\ChatMessageResource;
use App\Models\ChatMessage;
use App\Models\Party;
use App\Models\Report;
use App\Support\Chat;
use App\Support\ChatMember;
use App\Support\Moderation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * 20 · La discussion d'une soirée, avec le lien : l'organisateur et les invités qui ont répondu.
 * L'app la recharge toutes les quelques secondes quand elle est ouverte ; sinon, une notification prévient.
 * Toutes les actions renvoient la discussion à jour.
 */
class ChatController extends Controller
{
    public function index(Request $request, Party $party): JsonResponse
    {
        return $this->chat($party, $this->member($request, $party));
    }

    public function store(StoreChatMessageRequest $request, Party $party): JsonResponse
    {
        $member = $this->member($request, $party);
        $data = $request->validated();

        $message = DB::transaction(function () use ($party, $member, $data): ChatMessage {
            if (isset($data['poll'])) {
                $message = $party->chatMessages()->create([
                    ...$member->authorFields(),
                    'kind' => ChatMessage::POLL,
                    'body' => trim($data['poll']['question']),
                ]);
                $message->options()->createMany(collect($data['poll']['options'])->map(fn (string $label, int $i): array => [
                    'label' => trim($label),
                    'position' => $i,
                ])->all());

                return $message;
            }

            return $party->chatMessages()->create([
                ...$member->authorFields(),
                'kind' => ChatMessage::TEXT,
                'body' => trim($data['body']),
            ]);
        });

        Chat::notify($message, $member);

        return $this->chat($party, $member, Response::HTTP_CREATED);
    }

    /**
     * Voter à un sondage (ou changer son vote).
     */
    public function vote(Request $request, Party $party, ChatMessage $chatMessage): JsonResponse
    {
        $member = $this->member($request, $party);
        abort_unless($chatMessage->kind === ChatMessage::POLL, Response::HTTP_NOT_FOUND);

        $data = $request->validate(['optionId' => ['required', 'integer']]);
        $option = $chatMessage->options()->find($data['optionId'])
            ?? throw ValidationException::withMessages(['optionId' => 'Ce choix ne fait pas partie du sondage.']);

        $chatMessage->votes()->updateOrCreate(['voter' => $member->voter()], ['chat_poll_option_id' => $option->id]);

        return $this->chat($party, $member);
    }

    /**
     * Épingler un message en haut de la discussion (organisateur) ; un seul à la fois. Le renvoyer le détache.
     */
    public function pin(Request $request, Party $party, ChatMessage $chatMessage): JsonResponse
    {
        $member = $this->member($request, $party);
        abort_unless($member->isHost(), Response::HTTP_FORBIDDEN, 'Seul l’organisateur peut épingler un message.');

        $pin = $chatMessage->pinned_at === null;
        $party->chatMessages()->whereNotNull('pinned_at')->update(['pinned_at' => null]);

        if ($pin) {
            $chatMessage->update(['pinned_at' => now()]);
        }

        return $this->chat($party, $member);
    }

    /**
     * Retirer un message : le sien, ou n'importe lequel pour l'organisateur.
     */
    public function destroy(Request $request, Party $party, ChatMessage $chatMessage): JsonResponse
    {
        $member = $this->member($request, $party);
        abort_unless($member->isHost() || $member->wrote($chatMessage), Response::HTTP_FORBIDDEN);

        $chatMessage->delete();

        return $this->chat($party, $member);
    }

    private function member(Request $request, Party $party): ChatMember
    {
        return ChatMember::fromRequest($party, $request)
            ?? abort(Response::HTTP_FORBIDDEN, 'Réponds d’abord à l’invitation pour rejoindre la discussion.');
    }

    private function chat(Party $party, ChatMember $member, int $status = Response::HTTP_OK): JsonResponse
    {
        $visible = fn () => Moderation::visibleTo($member->guest, $party->chatMessages(), Report::MESSAGE);
        $messages = $visible()
            ->with(['options', 'votes'])
            ->latest('id')
            ->limit(ChatMessage::SHOWN)
            ->get()
            ->reverse()
            ->values();

        $pinned = $visible()->with(['options', 'votes'])->whereNotNull('pinned_at')->first();
        $people = 1 + $party->guests()
            ->where(fn ($query) => $query->whereNull('rsvp')->orWhere('rsvp', '!=', Rsvp::No->value))
            ->count();

        return response()->json([
            'partyId' => $member->isHost() ? $party->id : null,
            'code' => $party->link,
            'title' => $party->title,
            'color' => $party->color->value,
            'host' => $party->host->name,
            'people' => $people,
            'me' => ['name' => $member->name(), 'isHost' => $member->isHost()],
            'muted' => Moderation::mutedBy($member->guest),
            'pinned' => $pinned ? new ChatMessageResource($pinned, $member) : null,
            'messages' => $messages->map(fn (ChatMessage $message): ChatMessageResource => new ChatMessageResource($message, $member)),
        ], $status);
    }
}
