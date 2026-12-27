<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Un cadeau commun sans soirée (pot de départ, naissance…) : on se cotise pour quelqu'un.
        // Viens ne touche jamais à l'argent : chacun paie l'organisateur par son lien (Lydia…).
        Schema::create('pots', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // Code court du lien : kichill.com/k/<code>
            $table->string('code', 12)->unique();
            $table->string('title', 60);
            // Pour qui est le cadeau (« Léa »).
            $table->string('for_name', 40);
            $table->string('occasion', 16)->default('anniversaire');
            $table->string('color', 16);
            // Objectif, en euros, facultatif.
            $table->unsignedInteger('goal')->nullable();
            // Le lien de paiement de l'organisateur (Lydia, Wero, PayPal…).
            $table->string('url', 255)->nullable();
            // Avant quand participer, facultatif.
            $table->date('deadline_on')->nullable();
            $table->string('note', 280)->nullable();
            $table->timestamps();
        });

        Schema::create('pot_ideas', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('pot_id')->constrained()->cascadeOnDelete();
            $table->string('label', 60);
            // Remplie quand l'organisateur valide cette idée : les votes sont alors fermés.
            $table->timestamp('chosen_at')->nullable();
            $table->timestamps();
        });

        Schema::create('pot_contributions', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('pot_id')->constrained()->cascadeOnDelete();
            $table->string('name', 40);
            $table->string('color', 16);
            // Ce qu'il déclare donner, en euros. Déclaratif : rien n'est vérifié.
            $table->unsignedSmallInteger('amount')->nullable();
            // L'idée pour laquelle il a voté (une seule).
            $table->foreignId('pot_idea_id')->nullable()->constrained()->nullOnDelete();
            // Reconnu par l'empreinte du jeton de son appareil, ou par son compte s'il est connecté.
            $table->string('token_hash', 64)->nullable()->index();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pot_contributions');
        Schema::dropIfExists('pot_ideas');
        Schema::dropIfExists('pots');
    }
};
