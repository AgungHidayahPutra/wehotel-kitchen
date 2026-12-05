<?php

namespace App\Services\People;

use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeDepartment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PeopleMasterService
{
    public const KINDS = [
        'employees',
        'departments',
    ];

    public function modelClass(string $kind): string
    {
        return match ($kind) {
            'employees' => Employee::class,
            'departments' => Department::class,
            default => abort(404),
        };
    }

    public function save(
        string $kind,
        Request $request,
        ?int $id = null
    ): Model {
        $modelClass = $this->modelClass($kind);

        $record = $id !== null
            ? $modelClass::query()->findOrFail($id)
            : new $modelClass;

        $data = $this->validate(
            $kind,
            $request,
            $record
        );

        try {
            return match ($kind) {
                'employees' => $this->saveEmployee(
                    $data,
                    $id
                ),

                'departments' => $this->saveDepartment(
                    $data,
                    $id
                ),

                default => abort(404),
            };
        } catch (
            UniqueConstraintViolationException $exception
        ) {
            throw ValidationException::withMessages([
                'code' => 'Kode sudah digunakan.',
            ]);
        }
    }

    private function validate(
        string $kind,
        Request $request,
        Model $record
    ): array {
        if (is_string($request->input('code'))) {
            $request->merge([
                'code' => strtoupper(
                    trim($request->input('code'))
                ),
            ]);
        }

        if (is_string($request->input('name'))) {
            $request->merge([
                'name' => trim(
                    $request->input('name')
                ),
            ]);
        }

        $codeColumn = $kind === 'employees'
            ? 'employee_code'
            : 'code';

        $uniqueCode = Rule::unique(
            $record->getTable(),
            $codeColumn
        );

        if ($record->exists) {
            $uniqueCode->ignore($record);
        }

        $rules = [
            'code' => [
                'required',
                'string',
                'alpha_dash:ascii',
                'max:30',
                $uniqueCode,
            ],

            'name' => [
                'required',
                'string',
                'max:'.(
                    $kind === 'employees'
                        ? 150
                        : 100
                ),
            ],

            'is_active' => [
                'required',
                'boolean',
            ],
        ];

        if ($kind === 'employees') {
            $rules['department_id'] = [
                'nullable',
                'integer',
                'exists:departments,id',
            ];
        }

        return $request->validate(
            $rules,
            [
                'code.required' => 'Kode wajib diisi.',

                'code.unique' => 'Kode sudah digunakan.',

                'code.alpha_dash' => 'Gunakan huruf, angka, strip atau underscore.',

                'name.required' => 'Nama wajib diisi.',

                'department_id.exists' => 'Departemen tidak ditemukan.',
            ]
        );
    }

    private function saveDepartment(
        array $data,
        ?int $id
    ): Department {
        return DB::transaction(
            function () use ($data, $id) {
                $department = $id !== null
                    ? Department::query()
                        ->lockForUpdate()
                        ->findOrFail($id)
                    : new Department;

                if (
                    $department->exists &&
                    ! $data['is_active']
                ) {
                    $hasActiveEmployees =
                        $department->assignments()
                            ->whereHas(
                                'employee',
                                fn ($query) => $query->where(
                                    'is_active',
                                    true
                                )
                            )
                            ->exists();

                    if ($hasActiveEmployees) {
                        throw ValidationException::withMessages([
                            'is_active' => 'Masih ada petugas aktif pada departemen ini.',
                        ]);
                    }
                }

                $department->fill([
                    'code' => $data['code'],
                    'name' => $data['name'],
                    'is_active' => $data['is_active'],
                ]);

                $department->save();

                return $department;
            },
            3
        );
    }

    private function saveEmployee(
        array $data,
        ?int $id
    ): Employee {
        return DB::transaction(
            function () use ($data, $id) {
                $departmentId =
                    $data['department_id'] ?? null;

                if ($departmentId !== null) {
                    $department = Department::query()
                        ->lockForUpdate()
                        ->findOrFail($departmentId);

                    if (
                        $data['is_active'] &&
                        ! $department->is_active
                    ) {
                        throw ValidationException::withMessages([
                            'department_id' => 'Petugas aktif harus menggunakan departemen aktif.',
                        ]);
                    }
                }

                $employee = $id !== null
                    ? Employee::query()
                        ->lockForUpdate()
                        ->findOrFail($id)
                    : new Employee;

                $employee->fill([
                    'employee_code' => $data['code'],
                    'name' => $data['name'],
                    'is_active' => $data['is_active'],
                ]);

                $employee->save();

                if ($departmentId !== null) {
                    EmployeeDepartment::updateOrCreate(
                        [
                            'employee_id' => $employee->id,
                        ],
                        [
                            'department_id' => $departmentId,
                        ]
                    );
                } else {
                    $employee
                        ->departmentAssignment()
                        ->delete();
                }

                return $employee;
            },
            3
        );
    }
}
