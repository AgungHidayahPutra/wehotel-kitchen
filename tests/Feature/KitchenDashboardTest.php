<?php

namespace Tests\Feature;

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\CaptainOrderTestCase;

class KitchenDashboardTest extends CaptainOrderTestCase
{
    /*
    |--------------------------------------------------------------------------
    | Dashboard Without Published Shift
    |--------------------------------------------------------------------------
    */

    public function test_kitchen_dashboard_remains_available_without_shift_configuration(): void
    {
        $session = $this->openSession();

        $orderId = (int) $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $kitchen = $this->createStaff(
            'KDB-002',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        /*
         * The base Captain Order fixture
         * has no published shift schedule.
         */

        $this->getJson('/kitchen/dashboard-data')
            ->assertOk()

            ->assertJsonPath(
                'context',
                null
            )

            ->assertJsonPath(
                'context_warning',
                'Belum ada konfigurasi shift yang berlaku pada waktu pencatatan.'
            )

            ->assertJsonPath(
                'shift_summary',
                null
            )

            ->assertJsonPath(
                'operational_day_summary',
                null
            )

            ->assertJsonPath(
                'backlog.order_count',
                1
            )

            ->assertJsonPath(
                'backlog.remaining_quantity',
                2
            )

            ->assertJsonPath(
                'backlog.orders.0.id',
                $orderId
            )

            ->assertJsonCount(
                0,
                'recent_releases'
            );

        $this->get('/dashboard')
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('Kitchen/Dashboard')
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Dashboard Authorization
    |--------------------------------------------------------------------------
    */

    public function test_kitchen_dashboard_data_is_restricted_to_kitchen_staff(): void
    {
        $this->getJson('/kitchen/dashboard-data')
            ->assertUnauthorized();

        $this->authenticate($this->resto);

        $this->getJson('/kitchen/dashboard-data')
            ->assertForbidden();

        $admin = User::factory()->create([
            'username' => 'admin-kdb-test',

            'role' => 'admin',

            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $this->getJson('/kitchen/dashboard-data')
            ->assertForbidden();

        $kitchen = $this->createStaff(
            'KDB-003',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->getJson('/kitchen/dashboard-data')
            ->assertOk();
    }
}
