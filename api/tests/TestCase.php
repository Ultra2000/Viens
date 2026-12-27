<?php

namespace Tests;

use App\Http\Middleware\RequireTerms;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    /** L'app envoie cet en-tête une fois les conditions acceptées sur l'appareil. */
    protected $defaultHeaders = [RequireTerms::HEADER => '1'];
}
