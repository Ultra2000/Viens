<?php

namespace Tests\Feature;

use App\Enums\Rsvp;
use App\Models\BringClaim;
use App\Models\BringItem;
use App\Models\Guest;
use App\Models\Party;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BringListTest extends TestCase
{
    use RefreshDatabase;

    private User $host;

    private Party $party;

    protected function setUp(): void
    {
        parent::setUp();

        $this->host = User::factory()->device()->create();
        $this->party = Party::factory()->for($this->host, 'host')->create(['bring_enabled' => true]);
    }

    public function test_host_adds_what_to_bring_with_a_quantity(): void
    {
        Sanctum::actingAs($this->host);

        $this->postJson("/api/v1/parties/{$this->party->id}/items", ['label' => ' Boissons ', 'quantity' => 6])
            ->assertCreated()
            ->assertJsonPath('items.0.label', 'Boissons')
            ->assertJsonPath('items.0.quantity', 6)
            ->assertJsonPath('items.0.reserved', 0)
            ->assertJsonPath('items.0.complete', false);

        $this->postJson("/api/v1/parties/{$this->party->id}/items", ['label' => 'boissons', 'quantity' => 2])
            ->assertJsonValidationErrors(['label' => 'C’est déjà dans la liste.']);
    }

    public function test_only_the_host_manages_the_list(): void
    {
        $item = BringItem::factory()->for($this->party)->create();
        Sanctum::actingAs(User::factory()->device()->create());

        $this->postJson("/api/v1/parties/{$this->party->id}/items", ['label' => 'Chips', 'quantity' => 1])->assertForbidden();
        $this->patchJson("/api/v1/parties/{$this->party->id}/items/{$item->id}", ['quantity' => 3])->assertForbidden();
        $this->deleteJson("/api/v1/parties/{$this->party->id}/items/{$item->id}")->assertForbidden();
    }

    public function test_host_cannot_ask_for_less_than_what_is_already_reserved(): void
    {
        $item = BringItem::factory()->for($this->party)->create(['quantity' => 6]);
        BringClaim::factory()->for($item, 'item')->for(Guest::factory()->for($this->party))->create(['quantity' => 4]);
        Sanctum::actingAs($this->host);

        $this->patchJson("/api/v1/parties/{$this->party->id}/items/{$item->id}", ['quantity' => 3])
            ->assertJsonValidationErrors(['quantity' => 'Déjà 4 réservés : impossible de descendre en dessous.']);

        $this->patchJson("/api/v1/parties/{$this->party->id}/items/{$item->id}", ['quantity' => 4])
            ->assertOk()
            ->assertJsonPath('items.0.complete', true);
    }

    public function test_host_removes_an_item_and_its_reservations(): void
    {
        $item = BringItem::factory()->for($this->party)->create();
        BringClaim::factory()->for($item, 'item')->for(Guest::factory()->for($this->party))->create();
        Sanctum::actingAs($this->host);

        $this->deleteJson("/api/v1/parties/{$this->party->id}/items/{$item->id}")
            ->assertOk()
            ->assertJsonCount(0, 'items');
        $this->assertSame(0, BringClaim::query()->count());
    }

    public function test_an_item_of_another_party_is_not_found(): void
    {
        $other = BringItem::factory()->create();
        Sanctum::actingAs($this->host);

        $this->deleteJson("/api/v1/parties/{$this->party->id}/items/{$other->id}")->assertNotFound();
    }

    public function test_six_bottles_reserved_two_by_two_make_the_item_complete(): void
    {
        $drinks = BringItem::factory()->for($this->party)->create(['label' => 'Boissons', 'quantity' => 6]);

        foreach (['Awa', 'Léo', 'Inès'] as $i => $name) {
            $this->flushHeaders()
                ->postJson("/api/v1/invitations/{$this->party->code}/response", [
                    'name' => $name, 'rsvp' => 'yes', 'bring' => [['itemId' => $drinks->id, 'quantity' => 2]],
                ])
                ->assertCreated()
                ->assertJsonPath('invitation.items.0.reserved', ($i + 1) * 2)
                ->assertJsonPath('invitation.items.0.complete', $i === 2);
        }

        $this->postJson("/api/v1/invitations/{$this->party->code}/response", [
            'name' => 'Yanis', 'rsvp' => 'yes', 'bring' => [['itemId' => $drinks->id, 'quantity' => 1]],
        ])->assertJsonValidationErrors(['bring' => '« Boissons » est déjà complet. Choisis autre chose !']);
    }

    public function test_a_guest_cannot_reserve_more_than_what_is_left(): void
    {
        $drinks = BringItem::factory()->for($this->party)->create(['label' => 'Boissons', 'quantity' => 6]);
        BringClaim::factory()->for($drinks, 'item')->for(Guest::factory()->for($this->party))->create(['quantity' => 4]);

        $this->postJson("/api/v1/invitations/{$this->party->code}/response", [
            'name' => 'Awa', 'rsvp' => 'yes', 'bring' => [['itemId' => $drinks->id, 'quantity' => 3]],
        ])->assertJsonValidationErrors(['bring' => 'Il ne reste que 2 « Boissons » à prendre.']);
    }

    public function test_a_guest_changes_their_quantities_without_counting_their_own_share_twice(): void
    {
        $drinks = BringItem::factory()->for($this->party)->create(['quantity' => 6]);
        $chips = BringItem::factory()->for($this->party)->create(['label' => 'Chips', 'quantity' => 2, 'position' => 1]);
        $awa = Guest::factory()->for($this->party)->withToken('secret-awa')->create(['name' => 'Awa', 'rsvp' => Rsvp::Yes]);
        BringClaim::factory()->for($drinks, 'item')->for($awa)->create(['quantity' => 4]);
        BringClaim::factory()->for($drinks, 'item')->for(Guest::factory()->for($this->party))->create(['quantity' => 2]);

        $this->withHeader('X-Guest-Token', 'secret-awa')
            ->postJson("/api/v1/invitations/{$this->party->code}/response", [
                'name' => 'Awa', 'rsvp' => 'yes', 'bring' => [
                    ['itemId' => $drinks->id, 'quantity' => 4],
                    ['itemId' => $chips->id, 'quantity' => 1],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('invitation.items.0.mine', 4)
            ->assertJsonPath('invitation.items.0.available', 4)
            ->assertJsonPath('invitation.items.1.mine', 1)
            ->assertJsonPath('invitation.me.bring', '4 '.mb_strtolower($drinks->label).', chips');

        // Plus rien de coché sur les boissons : sa part est libérée.
        $this->postJson("/api/v1/invitations/{$this->party->code}/response", [
            'name' => 'Awa', 'rsvp' => 'yes', 'bring' => [['itemId' => $chips->id, 'quantity' => 2]],
        ])
            ->assertOk()
            ->assertJsonPath('invitation.items.0.reserved', 2)
            ->assertJsonPath('invitation.items.1.complete', true);
    }

    public function test_a_guest_proposes_their_own_contribution(): void
    {
        BringItem::factory()->for($this->party)->create(['label' => 'Boissons']);

        $response = $this->postJson("/api/v1/invitations/{$this->party->code}/response", [
            'name' => 'Awa', 'rsvp' => 'yes', 'bring' => [['label' => ' Un gâteau ', 'quantity' => 1]],
        ]);

        $response->assertCreated()
            ->assertJsonPath('invitation.items.1.label', 'Un gâteau')
            ->assertJsonPath('invitation.items.1.proposedBy', 'Awa')
            ->assertJsonPath('invitation.items.1.mine', 1)
            ->assertJsonPath('invitation.items.1.complete', true)
            ->assertJsonPath('invitation.me.bring', 'un gâteau');

        $this->postJson("/api/v1/invitations/{$this->party->code}/response", [
            'name' => 'Léo', 'rsvp' => 'yes', 'bring' => [['label' => 'boissons', 'quantity' => 2]],
        ])->assertJsonValidationErrors(['bring' => '« boissons » est déjà dans la liste : choisis-le plus haut.']);
    }

    public function test_a_proposal_nobody_brings_anymore_leaves_the_list(): void
    {
        $token = $this->postJson("/api/v1/invitations/{$this->party->code}/response", [
            'name' => 'Awa', 'rsvp' => 'yes', 'bring' => [['label' => 'Un gâteau', 'quantity' => 1]],
        ])->assertCreated()->json('guestToken');
        $this->assertSame(1, $this->party->items()->count());

        $this->withHeader('X-Guest-Token', $token)->postJson("/api/v1/invitations/{$this->party->code}/response", ['name' => 'Awa', 'rsvp' => 'maybe'])
            ->assertOk()
            ->assertJsonCount(0, 'invitation.items');
    }

    public function test_nothing_is_reserved_when_the_list_is_turned_off(): void
    {
        $this->party->update(['bring_enabled' => false]);
        $item = BringItem::factory()->for($this->party)->create();

        $this->postJson("/api/v1/invitations/{$this->party->code}/response", [
            'name' => 'Awa', 'rsvp' => 'yes', 'bring' => [['itemId' => $item->id, 'quantity' => 1]],
        ])->assertCreated();

        $this->assertSame(0, BringClaim::query()->count());
    }

    public function test_host_sees_who_brings_what_in_the_guest_list(): void
    {
        $drinks = BringItem::factory()->for($this->party)->create(['label' => 'Boissons', 'quantity' => 6]);
        $awa = Guest::factory()->for($this->party)->create(['name' => 'Awa', 'rsvp' => Rsvp::Yes]);
        BringClaim::factory()->for($drinks, 'item')->for($awa)->create(['quantity' => 2]);
        Sanctum::actingAs($this->host);

        $this->getJson("/api/v1/parties/{$this->party->id}")
            ->assertOk()
            ->assertJsonPath('items.0.takers.0.name', 'Awa')
            ->assertJsonPath('items.0.takers.0.quantity', 2)
            ->assertJsonPath('guests.0.bring', '2 boissons');
    }
}
