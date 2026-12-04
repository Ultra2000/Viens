<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // La discussion d'une soirée : messages, événements (« Yanis ramène le dessert ») et sondages.
        Schema::create('chat_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('party_id')->constrained()->cascadeOnDelete();
            $table->foreignId('guest_id')->nullable()->constrained()->nullOnDelete();
            $table->boolean('by_host')->default(false);
            $table->string('author_name', 40);
            $table->string('author_color', 16);
            $table->string('kind', 8);
            $table->text('body');
            $table->timestamp('pinned_at')->nullable();
            $table->timestamps();

            $table->index(['party_id', 'id']);
        });

        Schema::create('chat_poll_options', function (Blueprint $table) {
            $table->id();
            $table->foreignId('chat_message_id')->constrained()->cascadeOnDelete();
            $table->string('label', 60);
            $table->unsignedTinyInteger('position');
        });

        // Un vote par personne et par sondage : « host », ou « guest:<id> ».
        Schema::create('chat_poll_votes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('chat_message_id')->constrained()->cascadeOnDelete();
            $table->foreignId('chat_poll_option_id')->constrained()->cascadeOnDelete();
            $table->string('voter', 24);
            $table->timestamps();

            $table->unique(['chat_message_id', 'voter']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('chat_poll_votes');
        Schema::dropIfExists('chat_poll_options');
        Schema::dropIfExists('chat_messages');
    }
};
