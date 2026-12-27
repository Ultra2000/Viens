<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('parties', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // Code court du lien d'invitation : kichill.com/c/<code>
            $table->string('code', 12)->unique();
            $table->string('title', 60);
            $table->string('color', 16);
            $table->string('kind', 16);
            // Nul tant que la date est en sondage.
            $table->dateTime('starts_at')->nullable();
            $table->string('place', 120)->nullable();
            $table->string('city', 120);
            // Montrée à l'invité seulement après sa réponse.
            $table->string('address', 255)->nullable();
            $table->text('description')->nullable();
            $table->boolean('bring_enabled')->default(true);
            $table->boolean('kitty_enabled')->default(false);
            $table->string('kitty_url', 255)->nullable();
            $table->timestamps();
        });

        Schema::create('party_date_options', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('party_id')->constrained()->cascadeOnDelete();
            $table->dateTime('starts_at');
            $table->timestamps();
        });

        Schema::create('guests', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('party_id')->constrained()->cascadeOnDelete();
            // Rempli quand un utilisateur connecté répond : la soirée apparaît alors dans « Mes soirées ».
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 40);
            $table->string('color', 16);
            // Nul pour un invité qui a seulement voté au sondage.
            $table->string('rsvp', 8)->nullable();
            $table->string('note', 120)->nullable();
            // Empreinte SHA-256 du jeton qui permet à l'invité de modifier sa réponse.
            $table->string('token_hash', 64)->unique();
            $table->timestamps();

            $table->unique(['party_id', 'user_id']);
        });

        Schema::create('bring_items', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('party_id')->constrained()->cascadeOnDelete();
            $table->string('label', 60);
            $table->foreignId('guest_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('date_votes', function (Blueprint $table) {
            $table->foreignId('guest_id')->constrained()->cascadeOnDelete();
            $table->foreignId('party_date_option_id')->constrained()->cascadeOnDelete();
            $table->primary(['guest_id', 'party_date_option_id']);
        });

        Schema::create('magic_links', function (Blueprint $table) {
            $table->id();
            $table->string('email');
            // Compte « appareil » à rattacher à cet e-mail, s'il y en a un.
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('token_hash', 64)->unique();
            $table->timestamp('expires_at');
            $table->timestamp('used_at')->nullable();
            $table->timestamps();

            $table->index('email');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('magic_links');
        Schema::dropIfExists('date_votes');
        Schema::dropIfExists('bring_items');
        Schema::dropIfExists('guests');
        Schema::dropIfExists('party_date_options');
        Schema::dropIfExists('parties');
    }
};
