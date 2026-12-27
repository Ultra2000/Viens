<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Ceux que l'organisateur a retirés pour de bon : leur appareil et leur compte n'ouvrent plus la soirée.
        Schema::create('party_blocks', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('party_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 40);
            $table->string('token_hash', 64);
            $table->timestamps();
        });

        // Un invité masque les messages et les photos d'un autre, pour lui seul.
        Schema::create('guest_mutes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('guest_id')->constrained()->cascadeOnDelete();
            $table->foreignId('muted_guest_id')->constrained('guests')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['guest_id', 'muted_guest_id']);
        });

        // Les signalements. Le contenu est recopié : il peut être retiré avant qu'on le lise.
        Schema::create('reports', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('party_id')->nullable()->constrained()->nullOnDelete();
            $table->string('subject', 8);
            $table->string('subject_id', 26);
            $table->string('author_name', 40);
            $table->boolean('by_host')->default(false);
            $table->text('excerpt')->nullable();
            $table->string('reason', 16);
            // « guest:<id> », « host », ou nul pour quelqu'un qui n'a que le lien.
            $table->string('reporter', 24)->nullable();
            $table->timestamps();

            $table->unique(['subject', 'subject_id', 'reporter']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reports');
        Schema::dropIfExists('guest_mutes');
        Schema::dropIfExists('party_blocks');
    }
};
