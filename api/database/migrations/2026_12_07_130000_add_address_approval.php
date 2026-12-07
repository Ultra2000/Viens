<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * L'organisateur peut valider chaque réponse avant que l'invité voie l'adresse exacte.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('parties', function (Blueprint $table) {
            $table->boolean('address_approval')->default(false)->after('address');
        });

        Schema::table('guests', function (Blueprint $table) {
            $table->timestamp('approved_at')->nullable()->after('rsvp');
        });
    }

    public function down(): void
    {
        Schema::table('guests', function (Blueprint $table) {
            $table->dropColumn('approved_at');
        });

        Schema::table('parties', function (Blueprint $table) {
            $table->dropColumn('address_approval');
        });
    }
};
