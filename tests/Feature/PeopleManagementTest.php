<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeDepartment;
use App\Models\User;
use Database\Seeders\DepartmentSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PeopleManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
    }

    private function admin(): User
    {
        return User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);
    }

    private function department(
        string $code = 'KITCHEN',
        bool $active = true
    ): Department {
        return Department::create([
            'code' => $code,
            'name' => ucfirst(strtolower($code)),
            'is_active' => $active,
        ]);
    }

    private function employee(
        string $code = 'EMP001'
    ): Employee {
        return Employee::create([
            'employee_code' => $code,
            'name' => 'Test Employee',
            'is_active' => true,
        ]);
    }

    private function staff(
        Employee $employee,
        string $role = 'kitchen_staff'
    ): User {
        return User::factory()->create([
            'role' => $role,
            'employee_id' => $employee->id,
            'is_active' => true,
        ]);
    }

    private function assign(
        Employee $employee,
        Department $department
    ): void {
        EmployeeDepartment::create([
            'employee_id' => $employee->id,
            'department_id' => $department->id,
        ]);
    }

    public function test_admin_can_open_people_pages(): void
    {
        $this->actingAs($this->admin());

        $this->get('/admin/people/employees')
            ->assertOk();

        $this->get('/admin/people/departments')
            ->assertOk();
    }

    public function test_admin_can_create_department(): void
    {
        $this->actingAs($this->admin())
            ->post('/admin/people/departments', [
                'code' => 'kitchen',
                'name' => 'Kitchen',
                'is_active' => true,
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseHas(
            'departments',
            [
                'code' => 'KITCHEN',
                'name' => 'Kitchen',
                'is_active' => true,
            ]
        );
    }

    public function test_duplicate_department_code_is_rejected(): void
    {
        $this->department();

        $this->actingAs($this->admin())
            ->post('/admin/people/departments', [
                'code' => 'kitchen',
                'name' => 'Duplicate',
                'is_active' => true,
            ])
            ->assertSessionHasErrors('code');

        $this->assertDatabaseCount(
            'departments',
            1
        );
    }

    public function test_employee_can_be_created_without_account(): void
    {
        $department = $this->department();

        $this->actingAs($this->admin())
            ->post('/admin/people/employees', [
                'code' => 'emp001',
                'name' => 'Budi',
                'department_id' => $department->id,
                'is_active' => true,
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $employee = Employee::where(
            'employee_code',
            'EMP001'
        )->firstOrFail();

        $this->assertDatabaseHas(
            'employee_departments',
            [
                'employee_id' => $employee->id,
                'department_id' => $department->id,
            ]
        );

        $this->assertDatabaseMissing(
            'users',
            [
                'employee_id' => $employee->id,
            ]
        );
    }

    public function test_duplicate_employee_code_is_rejected(): void
    {
        $this->employee();

        $this->actingAs($this->admin())
            ->post('/admin/people/employees', [
                'code' => 'emp001',
                'name' => 'Duplicate',
                'department_id' => null,
                'is_active' => true,
            ])
            ->assertSessionHasErrors('code');

        $this->assertDatabaseCount(
            'employees',
            1
        );
    }

    public function test_existing_employee_can_receive_department_without_changing_account(): void
    {
        $employee = $this->employee();

        $staff = $this->staff($employee);

        $oldPassword = $staff->password;

        $department = $this->department();

        $this->actingAs($this->admin())
            ->put(
                "/admin/people/employees/{$employee->id}",
                [
                    'code' => $employee->employee_code,
                    'name' => 'Budi Updated',

                    'department_id' => $department->id,

                    'is_active' => true,
                ]
            )
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseHas(
            'employees',
            [
                'id' => $employee->id,
                'name' => 'Budi Updated',
            ]
        );

        $this->assertDatabaseHas(
            'employee_departments',
            [
                'employee_id' => $employee->id,
                'department_id' => $department->id,
            ]
        );

        $this->assertSame(
            $employee->id,
            $staff->fresh()->employee_id
        );

        $this->assertSame(
            $oldPassword,
            $staff->fresh()->password
        );
    }

    public function test_active_employee_requires_active_department_when_assigned(): void
    {
        $department = $this->department(
            'KITCHEN',
            false
        );

        $this->actingAs($this->admin())
            ->post('/admin/people/employees', [
                'code' => 'EMP001',
                'name' => 'Budi',
                'department_id' => $department->id,
                'is_active' => true,
            ])
            ->assertSessionHasErrors(
                'department_id'
            );

        $this->assertDatabaseCount(
            'employees',
            0
        );
    }

    public function test_department_with_active_employee_cannot_be_disabled(): void
    {
        $department = $this->department();

        $employee = $this->employee();

        $this->assign(
            $employee,
            $department
        );

        $this->actingAs($this->admin())
            ->put(
                "/admin/people/departments/{$department->id}",
                [
                    'code' => $department->code,
                    'name' => $department->name,
                    'is_active' => false,
                ]
            )
            ->assertSessionHasErrors(
                'is_active'
            );

        $this->assertTrue(
            $department->fresh()->is_active
        );
    }

    public function test_department_can_be_disabled_after_employee_is_disabled(): void
    {
        $department = $this->department();

        $employee = $this->employee();

        $this->assign(
            $employee,
            $department
        );

        $this->actingAs($this->admin());

        $this->put(
            "/admin/people/employees/{$employee->id}",
            [
                'code' => $employee->employee_code,
                'name' => $employee->name,
                'department_id' => $department->id,
                'is_active' => false,
            ]
        )->assertSessionHasNoErrors();

        $this->put(
            "/admin/people/departments/{$department->id}",
            [
                'code' => $department->code,
                'name' => $department->name,
                'is_active' => false,
            ]
        )->assertSessionHasNoErrors();

        $this->assertFalse(
            $department->fresh()->is_active
        );

        $this->assertDatabaseHas(
            'employee_departments',
            [
                'employee_id' => $employee->id,
                'department_id' => $department->id,
            ]
        );
    }

    public function test_department_assignment_can_be_removed_without_deleting_employee(): void
    {
        $department = $this->department();

        $employee = $this->employee();

        $this->assign(
            $employee,
            $department
        );

        $this->actingAs($this->admin())
            ->put(
                "/admin/people/employees/{$employee->id}",
                [
                    'code' => $employee->employee_code,
                    'name' => $employee->name,
                    'department_id' => null,
                    'is_active' => true,
                ]
            )
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas(
            'employees',
            [
                'id' => $employee->id,
            ]
        );

        $this->assertDatabaseMissing(
            'employee_departments',
            [
                'employee_id' => $employee->id,
            ]
        );
    }

    public function test_admin_can_filter_employees_by_department_and_account(): void
    {
        $kitchen = $this->department();

        $resto = $this->department('RESTO');

        $first = $this->employee('EMP001');

        $second = $this->employee('EMP002');

        $third = $this->employee('EMP003');

        $this->assign($first, $kitchen);

        $this->assign($second, $resto);

        $this->assign($third, $kitchen);

        $this->staff($first);

        $this->actingAs($this->admin())
            ->get(
                "/admin/people/employees?department_id={$kitchen->id}&account=linked"
            )
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component(
                        'Admin/MasterData/People',
                        false
                    )
                    ->where('records.total', 1)
                    ->where('summary.total', 3)
                    ->where(
                        'records.data.0.employee_code',
                        'EMP001'
                    )
                    ->where(
                        'records.data.0.linked_accounts_count',
                        1
                    )
            );
    }

    public function test_staff_cannot_manage_people(): void
    {
        foreach ([
            'kitchen_staff',
            'resto_staff',
        ] as $role) {
            $employee = $this->employee(
                strtoupper($role)
            );

            $user = $this->staff(
                $employee,
                $role
            );

            $this->actingAs($user);

            foreach ([
                'employees',
                'departments',
            ] as $kind) {
                $this->get(
                    "/admin/people/{$kind}"
                )->assertForbidden();

                $this->post(
                    "/admin/people/{$kind}",
                    []
                )->assertForbidden();

                $this->put(
                    "/admin/people/{$kind}/1",
                    []
                )->assertForbidden();
            }
        }
    }

    public function test_department_seeder_is_idempotent(): void
    {
        $this->seed(
            DepartmentSeeder::class
        );

        $this->seed(
            DepartmentSeeder::class
        );

        $this->assertDatabaseCount(
            'departments',
            2
        );
    }

    public function test_disabling_employee_revokes_staff_access_without_deleting_account(): void
    {
        $employee = $this->employee();

        $staff = $this->staff($employee);

        $this->actingAs($this->admin())
            ->put(
                "/admin/people/employees/{$employee->id}",
                [
                    'code' => $employee->employee_code,
                    'name' => $employee->name,
                    'department_id' => null,
                    'is_active' => false,
                ]
            )
            ->assertSessionHasNoErrors();

        $this->assertFalse(
            $employee->fresh()->is_active
        );

        $this->assertDatabaseHas(
            'users',
            [
                'id' => $staff->id,
                'is_active' => true,
            ]
        );

        $this->actingAs($staff->fresh())
            ->get('/dashboard')
            ->assertRedirect('/login');

        $this->assertGuest();
    }
}
