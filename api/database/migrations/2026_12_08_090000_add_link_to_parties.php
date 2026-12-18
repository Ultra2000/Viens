<?php

use App\Models\Party;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Le lien d'invitation devient long et aléatoire (impossible à deviner).
 * Le code court reste, à part, pour le dire à voix haute ; l'organisateur peut le couper (null).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('parties', function (Blueprint $table) {
            $table->string('link', 32)->nullable()->unique()->after('code');
        });

        DB::table('parties')->whereNull('link')->orderBy('id')->each(function (object $party): void {
            DB::table('parties')->where('id', $party->id)->update(['link' => Party::newLink()]);
        });

        Schema::table('parties', function (Blueprint $table) {
            $table->string('code', 12)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('parties', function (Blueprint $table) {
            $table->dropUnique(['link']);
            $table->dropColumn('link');
        });
    }
};
