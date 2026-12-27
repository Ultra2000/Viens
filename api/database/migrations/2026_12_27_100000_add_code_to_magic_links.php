<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('magic_links', function (Blueprint $table) {
            // Le code à taper sur l'appareil qui a demandé la connexion ; nul une fois utilisé.
            $table->string('code_hash', 64)->nullable();
            $table->unsignedTinyInteger('code_attempts')->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('magic_links', function (Blueprint $table) {
            $table->dropColumn(['code_hash', 'code_attempts']);
        });
    }
};
