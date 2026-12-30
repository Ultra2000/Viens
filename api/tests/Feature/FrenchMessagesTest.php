<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** L'app affiche les messages de l'API tels quels : aucun ne doit sortir en anglais. */
class FrenchMessagesTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, array{string, array<string, mixed>}> */
    public static function invalidRequests(): array
    {
        return [
            'soirée vide' => ['/api/v1/parties', []],
            'soirée mal remplie' => ['/api/v1/parties', ['title' => str_repeat('a', 200), 'color' => 'x', 'kind' => 'x', 'dates' => ['x'], 'poll' => 'x', 'kittyUrl' => 'x']],
            'liste vide' => ['/api/v1/wishlists', []],
            'liste mal remplie' => ['/api/v1/wishlists', ['title' => ['x'], 'occasion' => 'x', 'occasionOn' => 'x', 'items' => [['label' => '', 'url' => 'x', 'price' => 'x']]]],
            'tirage vide' => ['/api/v1/gift-exchanges', []],
            'cadeau commun mal rempli' => ['/api/v1/pots', ['title' => '', 'goal' => 0, 'ideas' => 'x', 'url' => 'x']],
            'compte sans prénom' => ['/api/v1/auth/device', []],
            'e-mail faux' => ['/api/v1/auth/magic-link', ['email' => 'x']],
            'code de connexion faux' => ['/api/v1/auth/magic-link/code', ['email' => 'x', 'code' => 'x']],
        ];
    }

    /** @param array<string, mixed> $data */
    #[DataProvider('invalidRequests')]
    public function test_validation_messages_are_in_french(string $url, array $data): void
    {
        app()->setLocale('fr');
        Sanctum::actingAs(User::factory()->create());

        $response = $this->postJson($url, $data)->assertUnprocessable();

        $messages = [$response->json('message'), ...collect($response->json('errors'))->flatten()];
        foreach ($messages as $message) {
            $this->assertDoesNotMatchRegularExpression('/\b(the|field|must|is|error|errors)\b|validation\./i', $message);
        }
    }

    public function test_a_broken_login_link_says_so(): void
    {
        $this->postJson('/api/v1/auth/magic-link/verify', ['token' => 'faux'])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Ce lien de connexion est incomplet.');
    }
}
