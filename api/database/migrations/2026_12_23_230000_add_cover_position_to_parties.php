<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('parties', function (Blueprint $table) {
            // La partie de la photo d'affiche à montrer, en % (0 : tout à gauche ou en haut, 50 : au centre).
            $table->unsignedTinyInteger('cover_x')->default(50);
            $table->unsignedTinyInteger('cover_y')->default(50);
            $table->unsignedSmallInteger('cover_width')->nullable();
            $table->unsignedSmallInteger('cover_height')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('parties', function (Blueprint $table) {
            $table->dropColumn(['cover_x', 'cover_y', 'cover_width', 'cover_height']);
        });
    }
};
