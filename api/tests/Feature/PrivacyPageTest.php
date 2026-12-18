<?php

namespace Tests\Feature;

use Tests\TestCase;

class PrivacyPageTest extends TestCase
{
    public function test_the_privacy_page_is_public(): void
    {
        config(['app.legal.editor' => 'Kichill SAS', 'app.legal.contact' => 'vie-privee@example.com']);

        $this->get('/confidentialite')
            ->assertOk()
            ->assertSee('Ce que', false)
            ->assertSee('Kichill SAS')
            ->assertSee('mailto:vie-privee@example.com', false)
            ->assertSee('Supprimer mon compte')
            ->assertSee('un an après la date de la soirée')
            ->assertDontSee('à compléter');
    }

    public function test_missing_mentions_are_flagged(): void
    {
        config(['app.legal.editor' => null, 'app.legal.contact' => null]);

        $this->get('/confidentialite')->assertOk()->assertSee('[nom de l\'éditeur à compléter]', false)->assertSee('[adresse de contact à compléter]', false);
    }
}
