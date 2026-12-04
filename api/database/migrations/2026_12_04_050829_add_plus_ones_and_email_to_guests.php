<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // L'organisateur accepte jusqu'à N personnes en plus par invité.
        Schema::table('parties', function (Blueprint $table) {
            $table->unsignedTinyInteger('max_plus_ones')->default(0)->after('kitty_url');
        });

        // L'invité vient accompagné (+N, prénoms facultatifs) et peut laisser son e-mail pour les infos.
        Schema::table('guests', function (Blueprint $table) {
            $table->unsignedTinyInteger('plus_ones')->default(0)->after('rsvp');
            $table->json('plus_one_names')->nullable()->after('plus_ones');
            $table->string('email', 120)->nullable()->after('plus_one_names');
        });
    }

    public function down(): void
    {
        Schema::table('guests', function (Blueprint $table) {
            $table->dropColumn(['plus_ones', 'plus_one_names', 'email']);
        });

        Schema::table('parties', function (Blueprint $table) {
            $table->dropColumn('max_plus_ones');
        });
    }
};
