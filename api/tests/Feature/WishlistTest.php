<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\WishItem;
use App\Models\Wishlist;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WishlistTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private Wishlist $wishlist;

    private WishItem $console;

    private WishItem $book;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->device()->create(['name' => 'Inès']);
        $this->wishlist = Wishlist::factory()->for($this->owner, 'owner')->create(['title' => 'Mes 30 ans']);
        $this->console = WishItem::factory()->for($this->wishlist)->create(['label' => 'Console', 'position' => 0]);
        $this->book = WishItem::factory()->for($this->wishlist)->create(['label' => 'Un roman', 'position' => 1]);
    }

    private function url(string $path = ''): string
    {
        return "/api/v1/listes/{$this->wishlist->code}".$path;
    }

    private function reserve(WishItem $item, ?string $token = null): string
    {
        return $this->withHeaders($token ? ['X-Wish-Token' => $token] : [])
            ->postJson($this->url("/items/{$item->id}/reserve"))
            ->assertOk()
            ->json('wishToken');
    }

    public function test_owner_creates_a_wishlist_with_its_gifts(): void
    {
        Sanctum::actingAs($this->owner);

        $response = $this->postJson('/api/v1/wishlists', [
            'title' => '  Mon anniv  ',
            'occasion' => 'naissance',
            'color' => 'lilac',
            'occasionOn' => '2027-01-15',
            'note' => 'Merci d’avance !',
            'items' => [
                ['label' => 'Casque audio', 'url' => 'https://exemple.fr/casque', 'price' => 60],
                ['label' => 'Des fleurs'],
            ],
        ])
            ->assertCreated()
            ->assertJsonPath('title', 'Mon anniv')
            ->assertJsonPath('occasion', 'naissance')
            ->assertJsonPath('color', 'lilac')
            ->assertJsonPath('occasionOn', '2027-01-15')
            ->assertJsonPath('owner.name', 'Inès')
            ->assertJsonCount(2, 'items')
            ->assertJsonPath('items.0.label', 'Casque audio')
            ->assertJsonPath('items.0.price', 60)
            ->assertJsonPath('items.1.url', null)
            ->assertJsonPath('items.1.taken', false);

        $this->assertMatchesRegularExpression('/^[a-z2-9]{20}$/', $response->json('code'));
        $this->assertSame('https://kichill.com/l/'.$response->json('code'), $response->json('shareUrl'));
    }

    public function test_a_wishlist_needs_a_title_and_valid_gifts(): void
    {
        Sanctum::actingAs($this->owner);

        $this->postJson('/api/v1/wishlists', [
            'color' => 'pink',
            'occasion' => 'bapteme',
            'items' => [['label' => 'Casque', 'url' => 'pas un lien']],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['title', 'occasion', 'items.0.url']);
    }

    public function test_only_the_owner_manages_the_list(): void
    {
        Sanctum::actingAs(User::factory()->device()->create());

        $this->getJson("/api/v1/wishlists/{$this->wishlist->id}")->assertForbidden();
        $this->postJson("/api/v1/wishlists/{$this->wishlist->id}/items", ['label' => 'Intrus'])->assertForbidden();
        $this->deleteJson("/api/v1/wishlists/{$this->wishlist->id}")->assertForbidden();
    }

    public function test_friends_open_the_link_without_an_account(): void
    {
        $this->getJson($this->url())
            ->assertOk()
            ->assertJsonPath('title', 'Mes 30 ans')
            ->assertJsonPath('occasion', 'anniversaire')
            ->assertJsonPath('owner.name', 'Inès')
            ->assertJsonPath('isOwner', false)
            ->assertJsonPath('items.0.label', 'Console')
            ->assertJsonPath('items.0.taken', false)
            ->assertJsonPath('items.0.mine', false);
    }

    public function test_a_friend_reserves_a_gift_and_it_is_taken_for_everyone(): void
    {
        $token = $this->reserve($this->console);

        $this->withHeader('X-Wish-Token', $token)->getJson($this->url())
            ->assertJsonPath('items.0.taken', true)
            ->assertJsonPath('items.0.mine', true)
            ->assertJsonPath('items.1.taken', false);

        // Un autre ami voit le cadeau pris, pas par qui.
        $this->withHeader('X-Wish-Token', 'autre-appareil')->getJson($this->url())
            ->assertJsonPath('items.0.taken', true)
            ->assertJsonPath('items.0.mine', false);
    }

    public function test_the_owner_sees_taken_but_never_who_took_it(): void
    {
        $friend = User::factory()->device()->create(['name' => 'Sarah']);
        Sanctum::actingAs($friend);
        $this->reserve($this->console);

        Sanctum::actingAs($this->owner);
        $response = $this->getJson("/api/v1/wishlists/{$this->wishlist->id}")
            ->assertOk()
            ->assertJsonPath('items.0.taken', true)
            ->assertJsonMissingPath('items.0.mine');

        $this->assertStringNotContainsString('Sarah', $response->getContent());
        $this->assertStringNotContainsString('reserver', $response->getContent());
    }

    public function test_the_same_friend_reuses_their_token_for_a_second_gift(): void
    {
        $token = $this->reserve($this->console);

        $this->assertSame($token, $this->reserve($this->book, $token));
        $this->withHeader('X-Wish-Token', $token)->getJson($this->url())
            ->assertJsonPath('items.0.mine', true)
            ->assertJsonPath('items.1.mine', true);
    }

    public function test_a_gift_cannot_be_reserved_twice(): void
    {
        $this->reserve($this->console);

        $this->withHeader('X-Wish-Token', 'autre-appareil')
            ->postJson($this->url("/items/{$this->console->id}/reserve"))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('item');
    }

    public function test_only_the_friend_who_reserved_can_release(): void
    {
        $token = $this->reserve($this->console);

        $this->withHeader('X-Wish-Token', 'autre-appareil')
            ->deleteJson($this->url("/items/{$this->console->id}/reserve"))
            ->assertForbidden();

        $this->withHeader('X-Wish-Token', $token)
            ->deleteJson($this->url("/items/{$this->console->id}/reserve"))
            ->assertOk()
            ->assertJsonPath('items.0.taken', false)
            ->assertJsonPath('items.0.mine', false);
    }

    public function test_a_signed_in_friend_is_recognised_by_their_account(): void
    {
        Sanctum::actingAs(User::factory()->device()->create());
        $this->reserve($this->console);

        // Autre appareil, même compte : il peut annuler.
        $this->deleteJson($this->url("/items/{$this->console->id}/reserve"))
            ->assertOk()
            ->assertJsonPath('items.0.taken', false);
    }

    public function test_the_owner_cannot_reserve_on_their_own_list(): void
    {
        Sanctum::actingAs($this->owner);

        $this->getJson($this->url())->assertJsonPath('isOwner', true);
        $this->postJson($this->url("/items/{$this->console->id}/reserve"))->assertForbidden();
    }

    public function test_the_owner_is_told_which_gift_is_taken_but_not_by_whom(): void
    {
        $token = $this->reserve($this->console);

        Sanctum::actingAs($this->owner);
        $this->getJson('/api/v1/me/activity')
            ->assertJsonPath('unread', 1)
            ->assertJsonPath('items.0.kind', 'wish')
            ->assertJsonPath('items.0.title', '« Console » est pris')
            ->assertJsonPath('items.0.detail', 'Mes 30 ans')
            ->assertJsonPath('items.0.actor', null)
            ->assertJsonPath('items.0.href', "/liste/{$this->wishlist->id}");

        // L'ami se ravise avant que ce soit lu : la ligne disparaît.
        $this->app['auth']->forgetGuards();
        $this->withHeader('X-Wish-Token', $token)
            ->deleteJson($this->url("/items/{$this->console->id}/reserve"))
            ->assertOk();

        $this->assertSame(0, $this->owner->unreadNotifications()->count());
    }

    public function test_owner_adds_edits_and_removes_gifts(): void
    {
        Sanctum::actingAs($this->owner);
        $base = "/api/v1/wishlists/{$this->wishlist->id}/items";

        $this->postJson($base, ['label' => 'Plante', 'price' => 25])
            ->assertOk()
            ->assertJsonCount(3, 'items')
            ->assertJsonPath('items.2.label', 'Plante');

        $this->patchJson("{$base}/{$this->book->id}", ['label' => 'Un polar', 'url' => ''])
            ->assertOk()
            ->assertJsonPath('items.1.label', 'Un polar')
            ->assertJsonPath('items.1.url', null);

        $this->deleteJson("{$base}/{$this->console->id}")
            ->assertOk()
            ->assertJsonCount(2, 'items')
            ->assertJsonPath('items.0.label', 'Un polar');
    }

    public function test_items_of_another_list_are_out_of_reach(): void
    {
        $other = WishItem::factory()->create();

        $this->postJson($this->url("/items/{$other->id}/reserve"))->assertNotFound();

        Sanctum::actingAs($this->owner);
        $this->deleteJson("/api/v1/wishlists/{$this->wishlist->id}/items/{$other->id}")->assertNotFound();
    }

    public function test_owner_updates_then_deletes_the_list(): void
    {
        Sanctum::actingAs($this->owner);

        $this->patchJson("/api/v1/wishlists/{$this->wishlist->id}", ['title' => 'Mes 31 ans', 'occasion' => 'autre', 'note' => '', 'occasionOn' => null])
            ->assertOk()
            ->assertJsonPath('title', 'Mes 31 ans')
            ->assertJsonPath('occasion', 'autre')
            ->assertJsonPath('note', null)
            ->assertJsonPath('occasionOn', null);

        $this->getJson('/api/v1/wishlists')->assertOk()->assertJsonCount(1);

        $this->deleteJson("/api/v1/wishlists/{$this->wishlist->id}")->assertNoContent();
        $this->getJson($this->url())->assertNotFound();
        $this->assertDatabaseCount('wish_items', 0);
    }
}
