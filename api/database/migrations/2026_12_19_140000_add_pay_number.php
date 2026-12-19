<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Un numéro Mobile Money à côté du lien de paiement : cadeau commun, cadeau d'une soirée et cagnotte d'une soirée.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pots', function (Blueprint $table) {
            $table->string('pay_phone', 30)->nullable();
            $table->string('pay_network', 30)->nullable();
        });

        Schema::table('parties', function (Blueprint $table) {
            $table->string('gift_phone', 30)->nullable();
            $table->string('gift_network', 30)->nullable();
            $table->string('kitty_phone', 30)->nullable();
            $table->string('kitty_network', 30)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('pots', fn (Blueprint $table) => $table->dropColumn(['pay_phone', 'pay_network']));
        Schema::table('parties', fn (Blueprint $table) => $table->dropColumn(['gift_phone', 'gift_network', 'kitty_phone', 'kitty_network']));
    }
};
