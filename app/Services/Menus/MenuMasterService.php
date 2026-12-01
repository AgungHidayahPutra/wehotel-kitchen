<?php

namespace App\Services\Menus;

use App\Models\MenuCategory;
use App\Models\MenuGroup;
use App\Models\MenuItem;
use App\Models\PreparationStation;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class MenuMasterService
{
    public const KINDS = [
        'items',
        'categories',
        'groups',
        'stations',
    ];

    public function modelClass(string $kind): string
    {
        return match ($kind) {
            'items' => MenuItem::class,
            'categories' => MenuCategory::class,
            'groups' => MenuGroup::class,
            'stations' => PreparationStation::class,
            default => abort(404),
        };
    }

    public function save(
        string $kind,
        Request $request,
        ?int $id = null
    ): Model {
        $modelClass = $this->modelClass($kind);

        if ($kind === 'stations' && $id === null) {
            abort(403, 'Tujuan produksi baru belum didukung.');
        }

        return DB::transaction(function () use (
            $kind,
            $request,
            $id,
            $modelClass
        ) {
            /*
             * Serialize menu master writes.
             * The KITCHEN station must exist from seeding.
             */
            PreparationStation::query()
                ->where('code', PreparationStation::KITCHEN)
                ->lockForUpdate()
                ->firstOrFail();

            $record = $id !== null
                ? $modelClass::query()->findOrFail($id)
                : new $modelClass;

            $data = $this->validate(
                $kind,
                $request,
                $record
            );

            $aliases = [];

            if ($kind === 'items') {
                $aliases = $this->parseAliases(
                    $data['aliases'] ?? ''
                );

                unset($data['aliases']);
            }

            $this->validateDependencies(
                $kind,
                $record,
                $data
            );

            $record->fill($data);
            $record->save();

            if ($record instanceof MenuItem) {
                $record->aliases()->delete();

                $record->aliases()->createMany(
                    array_map(
                        fn (string $alias) => [
                            'alias' => $alias,
                        ],
                        $aliases
                    )
                );
            }

            return $record;
        }, 3);
    }

    private function validate(
        string $kind,
        Request $request,
        Model $record
    ): array {
        $input = $request->all();

        if (is_string($input['code'] ?? null)) {
            $input['code'] = strtoupper(
                trim($input['code'])
            );
        }

        if (is_string($input['name'] ?? null)) {
            $input['name'] = trim($input['name']);
        }

        $rules = [
            'name' => [
                'required',
                'string',
                'max:'.($kind === 'items' ? 150 : 100),
            ],

            'is_active' => [
                'required',
                'boolean',
            ],
        ];

        if ($kind !== 'stations') {
            $unique = Rule::unique(
                $record->getTable(),
                'code'
            );

            if ($record->exists) {
                $unique->ignore($record);
            }

            $rules['code'] = [
                'required',
                'string',
                'alpha_dash:ascii',
                'max:'.($kind === 'items' ? 50 : 30),
                $unique,
            ];
        }

        if (in_array($kind, ['groups', 'items'], true)) {
            $rules['menu_category_id'] = [
                'required',
                'integer',
                'exists:menu_categories,id',
            ];
        }

        if ($kind === 'items') {
            $rules['menu_group_id'] = [
                'nullable',
                'integer',
                'exists:menu_groups,id',
            ];

            $rules['preparation_station_id'] = [
                'required',
                'integer',
                'exists:preparation_stations,id',
            ];

            $rules['item_type'] = [
                'required',
                Rule::in(['food', 'beverage']),
            ];

            $rules['is_available'] = [
                'required',
                'boolean',
            ];

            $rules['is_favorite'] = [
                'required',
                'boolean',
            ];

            $rules['aliases'] = [
                'present',
                'nullable',
                'string',
                'max:2500',
            ];
        }

        $data = Validator::make(
            $input,
            $rules,
            [
                'code.unique' => 'Kode sudah digunakan.',
                'code.alpha_dash' => 'Kode hanya boleh berisi huruf, angka, strip atau underscore.',
                'name.required' => 'Nama wajib diisi.',
                'menu_category_id.required' => 'Kategori wajib dipilih.',
                'preparation_station_id.required' => 'Tujuan produksi wajib dipilih.',
            ]
        )->validate();

        if ($kind === 'items') {
            $data['menu_group_id'] =
                $data['menu_group_id'] ?? null;
        }

        return $data;
    }

    private function validateDependencies(
        string $kind,
        Model $record,
        array $data
    ): void {
        if ($kind === 'items') {
            $this->validateItemDependencies($data);

            return;
        }

        if ($kind === 'groups') {
            $category = MenuCategory::findOrFail(
                $data['menu_category_id']
            );

            if ($data['is_active'] && ! $category->is_active) {
                $this->fail(
                    'menu_category_id',
                    'Kelompok aktif harus menggunakan kategori aktif.'
                );
            }

            if (
                $record instanceof MenuGroup &&
                $record->exists &&
                (int) $record->menu_category_id !==
                    (int) $data['menu_category_id'] &&
                $record->items()->exists()
            ) {
                $this->fail(
                    'menu_category_id',
                    'Kategori kelompok tidak dapat dipindahkan selama masih memiliki menu.'
                );
            }
        }

        if (! $record->exists || $data['is_active']) {
            return;
        }

        if (
            $record instanceof MenuCategory &&
            (
                $record->groups()
                    ->where('is_active', true)
                    ->exists() ||
                $record->items()
                    ->where('is_active', true)
                    ->exists()
            )
        ) {
            $this->fail(
                'is_active',
                'Nonaktifkan menu dan kelompok aktif dalam kategori ini terlebih dahulu.'
            );
        }

        if (
            (
                $record instanceof MenuGroup ||
                $record instanceof PreparationStation
            ) &&
            $record->items()
                ->where('is_active', true)
                ->exists()
        ) {
            $this->fail(
                'is_active',
                'Masih terdapat menu aktif yang menggunakan data ini.'
            );
        }
    }

    private function validateItemDependencies(
        array $data
    ): void {
        $category = MenuCategory::findOrFail(
            $data['menu_category_id']
        );

        $station = PreparationStation::findOrFail(
            $data['preparation_station_id']
        );

        $group = ! empty($data['menu_group_id'])
            ? MenuGroup::findOrFail(
                $data['menu_group_id']
            )
            : null;

        if (! in_array($station->code, [
            PreparationStation::KITCHEN,
            PreparationStation::RESTO,
        ], true)) {
            $this->fail(
                'preparation_station_id',
                'Tujuan produksi belum didukung sistem.'
            );
        }

        if (
            $group &&
            (int) $group->menu_category_id !==
                (int) $category->id
        ) {
            $this->fail(
                'menu_group_id',
                'Kelompok tidak sesuai dengan kategori menu.'
            );
        }

        if (! $data['is_active']) {
            return;
        }

        if (! $category->is_active) {
            $this->fail(
                'menu_category_id',
                'Kategori menu tidak aktif.'
            );
        }

        if ($group && ! $group->is_active) {
            $this->fail(
                'menu_group_id',
                'Kelompok menu tidak aktif.'
            );
        }

        if (! $station->is_active) {
            $this->fail(
                'preparation_station_id',
                'Tujuan produksi tidak aktif.'
            );
        }
    }

    private function parseAliases(string $value): array
    {
        $parts = preg_split(
            '/[\r\n,;]+/u',
            $value,
            -1,
            PREG_SPLIT_NO_EMPTY
        ) ?: [];

        $aliases = [];

        foreach ($parts as $part) {
            $alias = trim($part);

            if ($alias === '') {
                continue;
            }

            if (mb_strlen($alias) > 100) {
                $this->fail(
                    'aliases',
                    'Setiap alias maksimal 100 karakter.'
                );
            }

            $aliases[mb_strtolower($alias)] = $alias;
        }

        if (count($aliases) > 20) {
            $this->fail(
                'aliases',
                'Maksimal 20 alias untuk setiap menu.'
            );
        }

        return array_values($aliases);
    }

    private function fail(
        string $field,
        string $message
    ): never {
        throw ValidationException::withMessages([
            $field => $message,
        ]);
    }
}
