<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Un tirage de cadeaux (« Père Noël secret ») organisé par un utilisateur.
        Schema::create('gift_exchanges', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // Code court du lien de groupe : kichill.com/t/<code>
            $table->string('code', 12)->unique();
            $table->string('title', 60);
            $table->string('theme', 16);
            // Budget par cadeau, en euros. Nul = pas de budget fixé.
            $table->unsignedSmallInteger('budget')->nullable();
            // L'échange peut se faire pendant une soirée Viens, ou à une date libre.
            $table->foreignUlid('party_id')->nullable()->constrained()->nullOnDelete();
            $table->dateTime('exchange_at')->nullable();
            $table->timestamps();
        });

        Schema::create('gift_participants', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('gift_exchange_id')->constrained()->cascadeOnDelete();
            // L'organisateur, s'il participe : il est reconnu par son compte.
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 40);
            $table->string('color', 16);
            // Empreinte du jeton remis à l'appareil qui a dit « c'est moi ». Nul tant que personne ne l'a fait.
            $table->string('token_hash', 64)->nullable()->unique();
            $table->timestamp('claimed_at')->nullable();
            // Moment où la personne a ouvert son tirage.
            $table->timestamp('revealed_at')->nullable();
            // À qui cette personne offre. Jamais renvoyé à l'organisateur.
            $table->foreignId('recipient_id')->nullable()->constrained('gift_participants')->nullOnDelete();
            $table->json('wishes')->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();

            $table->unique(['gift_exchange_id', 'name']);
        });

        // Paires qui ne doivent pas se tirer entre elles (un couple, des colocs…).
        Schema::create('gift_exclusions', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('gift_exchange_id')->constrained()->cascadeOnDelete();
            $table->foreignId('first_id')->constrained('gift_participants')->cascadeOnDelete();
            $table->foreignId('second_id')->constrained('gift_participants')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gift_exclusions');
        Schema::dropIfExists('gift_participants');
        Schema::dropIfExists('gift_exchanges');
    }
};
