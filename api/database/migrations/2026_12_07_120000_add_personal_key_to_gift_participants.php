<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        // Le lien personnel d'un participant (kichill.com/t/<code>?p=<clé>) : il réserve son prénom
        // sans passer par la liste, et reprend la main si quelqu'un l'a pris avant lui.
        Schema::table('gift_participants', function (Blueprint $table) {
            $table->string('personal_key', 32)->nullable()->unique();
        });

        DB::table('gift_participants')->whereNull('personal_key')->orderBy('id')->each(function (object $row): void {
            DB::table('gift_participants')->where('id', $row->id)->update(['personal_key' => Str::random(24)]);
        });
    }

    public function down(): void
    {
        Schema::table('gift_participants', function (Blueprint $table) {
            $table->dropUnique(['personal_key']);
            $table->dropColumn('personal_key');
        });
    }
};
