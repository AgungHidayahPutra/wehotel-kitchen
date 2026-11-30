<?php

namespace App\Console\Commands;

use App\Models\Employee;
use App\Models\User;
use App\Support\WorkspaceAccess;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CreateKitchenUser extends Command
{
    protected $signature = 'kitchen:user-create';

    protected $description =
        'Buat akun Admin, Resto Staff atau Kitchen Staff';

    public function handle(): int
    {
        $role = $this->choice(
            'Pilih role pengguna',
            WorkspaceAccess::ROLES,
            WorkspaceAccess::ADMIN
        );

        $name = trim(
            (string) $this->ask('Nama lengkap')
        );

        $username = strtolower(trim(
            (string) $this->ask('Username')
        ));

        $email = strtolower(trim(
            (string) $this->ask('Email unik')
        ));

        $password = (string) $this->secret(
            'Password (minimal 12 karakter)'
        );

        $confirmation = (string) $this->secret(
            'Ulangi password'
        );

        $data = [
            'role' => $role,
            'name' => $name,
            'username' => $username,
            'email' => $email,
            'password' => $password,
            'password_confirmation' => $confirmation,
        ];

        $validator = Validator::make($data, [
            'role' => [
                'required',
                Rule::in(WorkspaceAccess::ROLES),
            ],

            'name' => [
                'required',
                'string',
                'max:150',
            ],

            'username' => [
                'required',
                'alpha_dash:ascii',
                'max:100',
                'unique:users,username',
            ],

            'email' => [
                'required',
                'email',
                'max:150',
                'unique:users,email',
            ],

            'password' => [
                'required',
                'string',
                'min:12',
                'max:72',
                'confirmed',
            ],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        if (strlen($password) > 72) {
            $this->error(
                'Password maksimal 72 byte.'
            );

            return self::FAILURE;
        }

        $employeeCode = null;

        if (WorkspaceAccess::requiresEmployee($role)) {
            $employeeCode = strtoupper(trim(
                (string) $this->ask(
                    'Kode petugas (contoh: EMP002)'
                )
            ));

            $employeeValidator = Validator::make(
                ['code' => $employeeCode],
                [
                    'code' => 'required|alpha_dash:ascii|max:30',
                ]
            );

            if ($employeeValidator->fails()) {
                $this->error(
                    'Kode petugas tidak valid.'
                );

                return self::FAILURE;
            }
        }

        try {
            DB::transaction(function () use (
                $role,
                $name,
                $username,
                $email,
                $password,
                $employeeCode
            ) {
                $employeeId = null;

                if (WorkspaceAccess::requiresEmployee($role)) {
                    $employee = Employee::firstOrCreate(
                        [
                            'employee_code' => $employeeCode,
                        ],
                        [
                            'name' => $name,
                            'is_active' => true,
                        ]
                    );

                    if (
                        ! $employee->is_active ||
                        $employee->name !== $name
                    ) {
                        throw ValidationException::withMessages([
                            'employee_code' => 'Kode digunakan petugas lain atau petugas nonaktif.',
                        ]);
                    }

                    $employeeId = $employee->id;
                }

                User::create([
                    'name' => $name,
                    'username' => $username,
                    'email' => $email,
                    'password' => $password,
                    'role' => $role,
                    'employee_id' => $employeeId,
                    'is_active' => true,
                ]);
            });
        } catch (ValidationException $exception) {
            foreach ($exception->errors() as $messages) {
                foreach ($messages as $message) {
                    $this->error($message);
                }
            }

            return self::FAILURE;
        }

        $this->newLine();

        $this->info('Akun berhasil dibuat.');

        $this->table(
            ['Informasi', 'Value'],
            [
                ['Nama', $name],
                ['Username', $username],
                ['Email', $email],
                ['Role', $role],
                ['Kode petugas', $employeeCode ?? '-'],
            ]
        );

        return self::SUCCESS;
    }
}
