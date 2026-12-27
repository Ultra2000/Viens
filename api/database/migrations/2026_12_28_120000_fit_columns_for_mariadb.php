<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * SQLite n'applique ni la longueur des textes ni les réglages par défaut des dates ; MySQL et MariaDB, si.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            return;
        }

        // Les liens longs font 20 caractères : ils ne tenaient pas dans la place des anciens codes courts.
        foreach (['gift_exchanges', 'wishlists', 'pots'] as $name) {
            Schema::table($name, fn (Blueprint $table) => $table->string('code', 32)->change());
        }

        // Avec « timestamp », MariaDB remet la date à maintenant à chaque modification de la ligne :
        // un seul code mal tapé aurait fait expirer le bon.
        Schema::table('magic_links', fn (Blueprint $table) => $table->dateTime('expires_at')->change());
    }

    public function down(): void
    {
        // Rien à défaire : revenir en arrière couperait les liens existants.
    }
};
