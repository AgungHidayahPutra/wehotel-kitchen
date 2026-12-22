<?php

namespace Tests\Feature;

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\CaptainOrderTestCase;

class KitchenExpendituresPageTest extends CaptainOrderTestCase
{
    /*
    |--------------------------------------------------------------------------
    | Kitchen Expenditures Page
    |--------------------------------------------------------------------------
    */

    public function test_kitchen_staff_can_open_expenditures_page(): void
    {
        $kitchen = $this->createStaff(
            'KEXP-001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->get('/kitchen/expenditures')
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('Kitchen/Expenditures')
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Workspace Authorization
    |--------------------------------------------------------------------------
    */

    public function test_kitchen_expenditures_page_is_restricted(): void
    {
        /*
         * Guest must authenticate first.
         */

        $this->get('/kitchen/expenditures')
            ->assertRedirect(route('login'));

        /*
         * Resto staff cannot access
         * the Kitchen workspace.
         */

        $this->authenticate($this->resto);

        $this->get('/kitchen/expenditures')
            ->assertForbidden();

        /*
         * Administrator has a separate
         * management workspace.
         */

        $admin = User::factory()->create([
            'username' => 'admin-kexp-test',
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $this->get('/kitchen/expenditures')
            ->assertForbidden();
    }
}
