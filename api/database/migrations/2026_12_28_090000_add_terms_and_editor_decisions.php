<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('terms_accepted_at')->nullable();
            // Exclu par l'éditeur : plus de connexion, et ce qu'il organise ne s'ouvre plus.
            $table->timestamp('suspended_at')->nullable();
        });

        Schema::table('guests', function (Blueprint $table) {
            $table->timestamp('terms_accepted_at')->nullable();
        });

        Schema::table('reports', function (Blueprint $table) {
            // L'auteur, pour pouvoir l'exclure même si le contenu a déjà été retiré.
            $table->foreignId('author_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('author_guest_id')->nullable()->constrained('guests')->nullOnDelete();
            $table->timestamp('handled_at')->nullable()->index();
            $table->string('decision', 16)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('reports', function (Blueprint $table) {
            $table->dropConstrainedForeignId('author_user_id');
            $table->dropConstrainedForeignId('author_guest_id');
            $table->dropIndex(['handled_at']);
            $table->dropColumn(['handled_at', 'decision']);
        });
        Schema::table('guests', fn (Blueprint $table) => $table->dropColumn('terms_accepted_at'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['terms_accepted_at', 'suspended_at']));
    }
};
