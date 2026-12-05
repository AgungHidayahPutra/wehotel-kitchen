<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Services\People\PeopleMasterService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class PeopleMasterController extends Controller
{
    public function __construct(
        private readonly PeopleMasterService $service
    ) {}

    public function index(
        Request $request,
        string $kind
    ) {
        $modelClass = $this->service
            ->modelClass($kind);

        $validated = $request->validate([
            'q' => [
                'nullable',
                'string',
                'max:100',
            ],

            'status' => [
                'nullable',
                Rule::in([
                    'all',
                    'active',
                    'inactive',
                ]),
            ],

            'department_id' => [
                'nullable',
                'integer',
                'exists:departments,id',
            ],

            'account' => [
                'nullable',
                Rule::in([
                    'all',
                    'linked',
                    'unlinked',
                ]),
            ],
        ]);

        $filters = [
            'q' => trim(
                $validated['q'] ?? ''
            ),

            'status' => $validated['status'] ?? 'all',

            'department_id' => isset($validated['department_id'])
                    ? (string) $validated['department_id']
                    : '',

            'account' => $validated['account'] ?? 'all',
        ];

        $isEmployee = $kind === 'employees';

        $query = $modelClass::query();

        $codeColumn = $isEmployee
            ? 'employee_code'
            : 'code';

        if ($isEmployee) {
            $query
                ->with([
                    'departmentAssignment.department:id,code,name,is_active',
                ])
                ->withCount('linkedAccounts');
        } else {
            $query->withCount('assignments');
        }

        if ($filters['q'] !== '') {
            $search = $filters['q'];

            $query->where(
                function (Builder $builder) use (
                    $search,
                    $codeColumn
                ) {
                    $builder
                        ->where(
                            $codeColumn,
                            'like',
                            "%{$search}%"
                        )
                        ->orWhere(
                            'name',
                            'like',
                            "%{$search}%"
                        );
                }
            );
        }

        if ($filters['status'] !== 'all') {
            $query->where(
                'is_active',
                $filters['status'] === 'active'
            );
        }

        if ($isEmployee) {
            if ($filters['department_id'] !== '') {
                $query->whereHas(
                    'departmentAssignment',
                    fn (Builder $builder) => $builder->where(
                        'department_id',
                        $filters['department_id']
                    )
                );
            }

            if ($filters['account'] === 'linked') {
                $query->has('linkedAccounts');
            }

            if ($filters['account'] === 'unlinked') {
                $query->doesntHave(
                    'linkedAccounts'
                );
            }
        }

        return Inertia::render(
            'Admin/MasterData/People',
            [
                'kind' => $kind,

                'records' => $query
                    ->orderBy('name')
                    ->orderBy('id')
                    ->paginate(15)
                    ->withQueryString(),

                'filters' => $filters,

                'departments' => $isEmployee
                    ? Department::query()
                        ->orderBy('name')
                        ->get([
                            'id',
                            'code',
                            'name',
                            'is_active',
                        ])
                    : [],

                'summary' => [
                    'total' => $modelClass::query()
                        ->count(),

                    'active' => $modelClass::query()
                        ->where('is_active', true)
                        ->count(),

                    'inactive' => $modelClass::query()
                        ->where('is_active', false)
                        ->count(),
                ],
            ]
        );
    }

    public function store(
        Request $request,
        string $kind
    ) {
        $this->service->save(
            $kind,
            $request
        );

        return back();
    }

    public function update(
        Request $request,
        string $kind,
        int $id
    ) {
        $this->service->save(
            $kind,
            $request,
            $id
        );

        return back();
    }
}
