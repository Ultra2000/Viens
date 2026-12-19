<?php

namespace Tests\Feature;

use App\Models\Party;
use App\Models\User;
use Database\Seeders\TestAccountsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use RuntimeException;
use Tests\TestCase;

class TestAccountsSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_can_be_run_again_without_touching_other_data(): void
    {
        $other = Party::factory()->create();

        $this->seed(TestAccountsSeeder::class);
        $this->seed(TestAccountsSeeder::class);

        $this->assertModelExists($other);
        $this->assertSame(4, User::whereIn('email', TestAccountsSeeder::ACCOUNTS)->count());
        $this->assertSame(4, Party::count());

        $this->withToken(TestAccountsSeeder::token('Camille'))->getJson('/api/v1/me')
            ->assertOk()->assertJsonPath('name', 'Camille');
    }

    public function test_it_refuses_to_run_in_production(): void
    {
        $this->app->detectEnvironment(fn (): string => 'production');
        $this->expectException(RuntimeException::class);

        (new TestAccountsSeeder)->run();
    }
}
