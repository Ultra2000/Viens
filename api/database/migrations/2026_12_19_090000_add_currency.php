<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * La devise des montants. Tout ce qui existe déjà était en euros.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Nul : l'app propose la devise de la zone du téléphone.
        Schema::table('users', fn (Blueprint $table) => $table->string('currency', 3)->nullable());
        Schema::table('parties', fn (Blueprint $table) => $table->string('gift_currency', 3)->default('EUR'));

        foreach (['pots', 'gift_exchanges', 'wishlists'] as $name) {
            Schema::table($name, fn (Blueprint $table) => $table->string('currency', 3)->default('EUR'));
        }

        // Un montant en francs CFA dépasse vite 65 535. SQLite ne limite pas la taille des entiers.
        if (DB::getDriverName() !== 'sqlite') {
            Schema::table('guests', fn (Blueprint $table) => $table->unsignedInteger('gift_amount')->nullable()->change());
            Schema::table('pot_contributions', fn (Blueprint $table) => $table->unsignedInteger('amount')->nullable()->change());
            Schema::table('gift_exchanges', fn (Blueprint $table) => $table->unsignedInteger('budget')->nullable()->change());
        }
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('currency'));
        Schema::table('parties', fn (Blueprint $table) => $table->dropColumn('gift_currency'));

        foreach (['pots', 'gift_exchanges', 'wishlists'] as $name) {
            Schema::table($name, fn (Blueprint $table) => $table->dropColumn('currency'));
        }
    }
};
