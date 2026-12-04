<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Les photos de la soirée, envoyées par les invités (avec le lien) et l'organisateur.
     * Les fichiers sont sur le disque du serveur (storage/app/private/photos/<soirée>).
     */
    public function up(): void
    {
        Schema::create('party_photos', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('party_id')->constrained()->cascadeOnDelete();
            $table->foreignId('guest_id')->nullable()->constrained()->nullOnDelete();
            $table->boolean('by_host')->default(false);
            $table->string('author_name', 40);
            $table->string('author_color', 16);
            $table->string('path');
            $table->string('thumb_path')->nullable();
            $table->unsignedSmallInteger('width')->nullable();
            $table->unsignedSmallInteger('height')->nullable();
            $table->boolean('in_album')->default(false);
            $table->timestamps();

            $table->index(['party_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('party_photos');
    }
};
