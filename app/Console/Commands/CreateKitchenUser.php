<?php

namespace App\Console\Commands;

use App\Models\Employee;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class CreateKitchenUser extends Command
{
    protected $signature = 'kitchen:user-create';

    protected $description =
        'Buat akun WE KITCHEN dengan password interaktif';

    public function handle(): int
    {
        $role = $this->choice(
            'Role',
            ['admin', 'kitchen_staff'],
            'admin'
        );

        $name = trim(
            (string) $this->ask('Nama lengkap')
        );

        $username = strtolower(
            trim((string) $this->ask('Username'))
        );

        $email = strtolower(
            trim((string) $this->ask('Email unik'))
        );

        $password = (string) $this->secret(
            'Password (minimal 12 karakter)'
        );

        $confirmation = (string) $this->secret(
            'Ulangi password'
        );

        $data = compact(
            'role',
            'name',
            'username',
            'email',
            'password'
        ) + [
            'password_confirmation' => $confirmation,
        ];

        $validator = Validator::make($data, [
            'role' => [
                'required',
                Rule::in(['admin', 'kitchen_staff']),
            ],
            'name' => 'required|string|max:150',
            'username' => 'required|alpha_dash:ascii|max:100|unique:users,username',
            'email' => 'required|email|max:150|unique:users,email',
            'password' => 'required|string|min:12|max:72|confirmed',
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        if (strlen($password) > 72) {
            $this->error('Password maksimal 72 byte.');

            return self::FAILURE;
        }

        $code = null;

        if ($role === 'kitchen_staff') {
            $code = strtoupper(
                trim(
                    (string) $this->ask(
                        'Kode petugas (mis. EMP001)'
                    )
                )
            );

            $validation = Validator::make(
                ['code' => $code],
                ['code' => 'required|alpha_dash:ascii|max:30']
            );

            if ($validation->fails()) {
                $this->error('Kode petugas tidak valid.');

                return self::FAILURE;
            }

            $existing = Employee::where(
                'employee_code',
                $code
            )->first();

            if (
                $existing &&
                (
                    ! $existing->is_active ||
                    $existing->name !== $name
                )
            ) {
                $this->error(
                    'Kode telah digunakan petugas lain atau nonaktif.'
                );

                return self::FAILURE;
            }
        }

        DB::transaction(function () use (
            $role,
            $name,
            $username,
            $email,
            $password,
            $code
        ) {
            $employeeId = null;

            if ($role === 'kitchen_staff') {
                $employee = Employee::firstOrCreate(
                    [
                        'employee_code' => $code,
                    ],
                    [
                        'name' => $name,
                        'is_active' => true,
                    ]
                );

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

        $this->info(
            'Akun berhasil dibuat: '.$username
        );

        return self::SUCCESS;
    }
}
