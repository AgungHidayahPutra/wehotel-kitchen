<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\User;
use App\Services\Users\UserManagementService;
use App\Support\WorkspaceAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class UserManagementController extends Controller
{
    public function __construct(
        private readonly UserManagementService $service
    ) {}

    public function index(Request $request)
    {
        $data = $request->validate([
            'q' => [
                'nullable',
                'string',
                'max:100',
            ],

            'role' => [
                'nullable',
                Rule::in([
                    'all',
                    ...WorkspaceAccess::ROLES,
                ]),
            ],

            'status' => [
                'nullable',
                Rule::in([
                    'all',
                    'active',
                    'inactive',
                ]),
            ],
        ]);

        $filters = [
            'q' => trim($data['q'] ?? ''),
            'role' => $data['role'] ?? 'all',
            'status' => $data['status'] ?? 'all',
        ];

        $query = User::query()
            ->select([
                'id',
                'employee_id',
                'name',
                'username',
                'email',
                'role',
                'is_active',
                'last_login_at',
                'created_at',
            ])
            ->with([
                'employee:id,employee_code,name,is_active',
                'employee.departmentAssignment.department:id,code,name,is_active',
            ]);

        if ($filters['q'] !== '') {
            $keyword = $filters['q'];

            $query->where(
                function (Builder $builder) use ($keyword) {
                    $builder
                        ->where('name', 'like', "%{$keyword}%")
                        ->orWhere('username', 'like', "%{$keyword}%")
                        ->orWhere('email', 'like', "%{$keyword}%")
                        ->orWhereHas(
                            'employee',
                            function (Builder $employee) use ($keyword) {
                                $employee
                                    ->where('name', 'like', "%{$keyword}%")
                                    ->orWhere(
                                        'employee_code',
                                        'like',
                                        "%{$keyword}%"
                                    );
                            }
                        );
                }
            );
        }

        if ($filters['role'] !== 'all') {
            $query->where(
                'role',
                $filters['role']
            );
        }

        if ($filters['status'] !== 'all') {
            $query->where(
                'is_active',
                $filters['status'] === 'active'
            );
        }

        return Inertia::render('Admin/Users/Index', [
            'records' => $query
                ->orderBy('name')
                ->orderBy('id')
                ->paginate(15)
                ->withQueryString(),

            'filters' => $filters,

            'employees' => Employee::query()
                ->select([
                    'id',
                    'employee_code',
                    'name',
                    'is_active',
                ])
                ->with(
                    'departmentAssignment.department:id,code,name,is_active'
                )
                ->orderBy('name')
                ->get(),

            'currentUserId' => $request->user()->id,

            'summary' => [
                'total' => User::count(),

                'active' => User::where(
                    'is_active',
                    true
                )->count(),

                'inactive' => User::where(
                    'is_active',
                    false
                )->count(),
            ],

            'success' => $request->session()
                ->get('user_management_success'),
        ]);
    }

    public function store(Request $request)
    {
        $this->service->save(
            $request,
            $request->user()
        );

        return back()->with(
            'user_management_success',
            'Akun berhasil ditambahkan.'
        );
    }

    public function update(
        Request $request,
        int $id
    ) {
        $this->service->save(
            $request,
            $request->user(),
            $id
        );

        return back()->with(
            'user_management_success',
            'Akun berhasil diperbarui.'
        );
    }

    public function resetPassword(
        Request $request,
        int $id
    ) {
        $this->service->resetPassword(
            $request,
            $request->user(),
            $id
        );

        return back()->with(
            'user_management_success',
            'Password berhasil diperbarui.'
        );
    }
}
