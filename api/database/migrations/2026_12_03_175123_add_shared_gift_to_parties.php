<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Cadeau commun : les invités votent pour une idée et déclarent leur participation.
        // Viens ne touche jamais à l'argent : on paie l'organisateur par son lien (Lydia…).
        Schema::table('parties', function (Blueprint $table) {
            $table->boolean('gift_enabled')->default(false);
            // Pour qui est le cadeau (« Inès »).
            $table->string('gift_for', 40)->nullable();
            // Objectif de la cagnotte, en euros.
            $table->unsignedInteger('gift_goal')->nullable();
            // Mode surprise : la partie cadeau n'apparaît qu'avec le lien des complices.
            $table->boolean('gift_surprise')->default(true);
            $table->string('gift_url', 255)->nullable();
            // Clé du lien des complices : kichill.com/c/<code>?k=<clé>
            $table->string('gift_key', 24)->nullable()->unique();
        });

        Schema::create('gift_ideas', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('party_id')->constrained()->cascadeOnDelete();
            $table->string('label', 60);
            // Remplie quand l'organisateur valide cette idée.
            $table->timestamp('chosen_at')->nullable();
            $table->timestamps();
        });

        Schema::table('guests', function (Blueprint $table) {
            // L'idée pour laquelle l'invité a voté (une seule).
            $table->foreignId('gift_idea_id')->nullable()->constrained()->nullOnDelete();
            // Ce qu'il déclare donner, en euros. Déclaratif : rien n'est vérifié.
            $table->unsignedSmallInteger('gift_amount')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('guests', function (Blueprint $table) {
            $table->dropConstrainedForeignId('gift_idea_id');
            $table->dropColumn('gift_amount');
        });

        Schema::dropIfExists('gift_ideas');

        Schema::table('parties', function (Blueprint $table) {
            $table->dropUnique(['gift_key']);
            $table->dropColumn(['gift_enabled', 'gift_for', 'gift_goal', 'gift_surprise', 'gift_url', 'gift_key']);
        });
    }
};
