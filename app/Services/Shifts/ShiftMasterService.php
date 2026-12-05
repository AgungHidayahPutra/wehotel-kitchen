<?php

namespace App\Services\Shifts;

use App\Models\Shift;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ShiftMasterService
{
    public function save(
        Request $request,
        ?int $id = null
    ): Shift {
        try {
            return DB::transaction(function () use (
                $request,
                $id
            ) {
                $shifts = Shift::query()
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get();

                $shift = $id !== null
                    ? $shifts->find($id)
                    : new Shift;

                abort_unless($shift, 404);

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

                $uniqueCode = Rule::unique(
                    'shifts',
                    'code'
                );

                if ($shift->exists) {
                    $uniqueCode->ignore($shift);
                }

                $data = $request->validate([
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
                        'max:100',
                    ],

                    'is_active' => [
                        'required',
                        'boolean',
                    ],
                ], [
                    'code.unique' => 'Kode shift sudah digunakan.',

                    'code.alpha_dash' => 'Kode hanya boleh menggunakan huruf, angka, strip dan underscore.',

                    'name.required' => 'Nama shift wajib diisi.',
                ]);

                if (
                    $shift->exists &&
                    $shift->code !== $data['code'] &&
                    $shift->scheduleWindows()->exists()
                ) {
                    throw ValidationException::withMessages([
                        'code' => 'Kode shift yang sudah digunakan dalam konfigurasi tidak dapat diubah.',
                    ]);
                }

                $shift->fill($data);

                $shift->save();

                return $shift;
            }, 3);
        } catch (
            UniqueConstraintViolationException $exception
        ) {
            throw ValidationException::withMessages([
                'code' => 'Kode shift sudah digunakan.',
            ]);
        }
    }
}
