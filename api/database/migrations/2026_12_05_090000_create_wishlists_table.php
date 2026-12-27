<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Une liste d'envies (anniversaire…) : la personne fêtée la crée et partage le lien à ses amis.
        Schema::create('wishlists', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // Code court du lien : kichill.com/l/<code>
            $table->string('code', 12)->unique();
            $table->string('title', 60);
            $table->string('color', 16);
            // Le jour J (anniversaire…), facultatif.
            $table->date('occasion_on')->nullable();
            // Un petit mot pour les amis, en haut de la liste.
            $table->string('note', 280)->nullable();
            $table->timestamps();
        });

        Schema::create('wish_items', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('wishlist_id')->constrained()->cascadeOnDelete();
            $table->string('label', 80);
            // Lien vers le produit, facultatif.
            $table->string('url', 500)->nullable();
            // Prix indicatif, en euros.
            $table->unsignedInteger('price')->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            // Qui l'offre : jamais renvoyé à la personne fêtée, qui voit seulement « pris ».
            // Un ami sans compte est reconnu par l'empreinte du jeton de son appareil ; un ami connecté, par son compte.
            $table->string('reserver_token_hash', 64)->nullable()->index();
            $table->foreignId('reserver_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reserved_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wish_items');
        Schema::dropIfExists('wishlists');
    }
};
