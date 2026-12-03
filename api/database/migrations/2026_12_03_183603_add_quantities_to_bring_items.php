<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * « Qui ramène quoi » avec des quantités : l'organisateur demande 6 bouteilles,
 * plusieurs invités en réservent chacun une partie. Un invité peut aussi proposer
 * sa propre contribution (added_by_guest_id).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bring_items', function (Blueprint $table) {
            $table->unsignedSmallInteger('quantity')->default(1)->after('label');
            $table->foreignId('added_by_guest_id')->nullable()->after('quantity')->constrained('guests')->cascadeOnDelete();
        });

        Schema::create('bring_claims', function (Blueprint $table) {
            $table->id();
            $table->foreignId('bring_item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('guest_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('quantity');
            $table->timestamps();
            $table->unique(['bring_item_id', 'guest_id']);
        });

        // Les éléments déjà pris deviennent des réservations d'une unité.
        $now = now();
        DB::table('bring_items')->whereNotNull('guest_id')->orderBy('id')->each(function (object $item) use ($now): void {
            DB::table('bring_claims')->insert([
                'bring_item_id' => $item->id,
                'guest_id' => $item->guest_id,
                'quantity' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        });

        Schema::table('bring_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('guest_id');
        });
    }

    public function down(): void
    {
        Schema::table('bring_items', function (Blueprint $table) {
            $table->foreignId('guest_id')->nullable()->constrained()->nullOnDelete();
        });

        DB::table('bring_claims')->orderBy('id')->each(function (object $claim): void {
            DB::table('bring_items')->where('id', $claim->bring_item_id)->update(['guest_id' => $claim->guest_id]);
        });

        Schema::dropIfExists('bring_claims');

        Schema::table('bring_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('added_by_guest_id');
            $table->dropColumn('quantity');
        });
    }
};
