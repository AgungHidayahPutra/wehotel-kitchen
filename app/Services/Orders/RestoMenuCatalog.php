<?php

namespace App\Services\Orders;

use App\Models\PreparationStation;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RestoMenuCatalog
{
    public function lockCatalog(): void
    {
        /*
         * Gunakan penguncian yang sama dengan
         * MenuMasterService.
         *
         * Harus dipanggil di dalam transaction.
         */

        $station = PreparationStation::query()
            ->where('code', 'KITCHEN')
            ->lockForUpdate()
            ->first();

        if (! $station) {
            throw ValidationException::withMessages([
                'menu' => 'Konfigurasi preparation station belum tersedia.',
            ]);
        }
    }

    private function query(): Builder
    {
        return DB::table('menu_items as m')
            ->join(
                'menu_categories as c',
                'c.id',
                '=',
                'm.menu_category_id'
            )
            ->leftJoin(
                'menu_groups as g',
                'g.id',
                '=',
                'm.menu_group_id'
            )
            ->join(
                'preparation_stations as s',
                's.id',
                '=',
                'm.preparation_station_id'
            )
            ->where('m.is_active', true)
            ->where('m.is_available', true)
            ->where('c.is_active', true)
            ->where('s.is_active', true)
            ->whereIn('s.code', [
                'KITCHEN',
                'RESTO',
            ])
            ->whereIn('m.item_type', [
                'food',
                'beverage',
            ])
            ->where(function (Builder $query) {
                $query
                    ->whereNull('m.menu_group_id')
                    ->orWhere(function (Builder $group) {
                        $group
                            ->where('g.is_active', true)
                            ->whereColumn(
                                'g.menu_category_id',
                                'm.menu_category_id'
                            );
                    });
            })
            ->select([
                'm.id',
                'm.code',
                'm.name',
                'm.item_type',
                'm.is_favorite',
                'm.menu_category_id',
                'm.menu_group_id',
                'm.preparation_station_id',

                'c.code as category_code',
                'c.name as category_name',

                'g.code as group_code',
                'g.name as group_name',

                's.code as station_code',
                's.name as station_name',
            ]);
    }

    public function paginate(
        array $filters = []
    ): LengthAwarePaginator {
        $query = $this->query();

        $keyword = trim(
            $filters['q'] ?? ''
        );

        if ($keyword !== '') {
            $search = "%{$keyword}%";

            $query->where(
                function (Builder $query) use ($search) {
                    $query
                        ->where('m.name', 'like', $search)
                        ->orWhere('m.code', 'like', $search)
                        ->orWhereExists(
                            function (Builder $aliases) use ($search) {
                                $aliases
                                    ->selectRaw('1')
                                    ->from('menu_aliases as a')
                                    ->whereColumn(
                                        'a.menu_item_id',
                                        'm.id'
                                    )
                                    ->where(
                                        'a.alias',
                                        'like',
                                        $search
                                    );
                            }
                        );
                }
            );
        }

        if (! empty($filters['item_type'])) {
            $query->where(
                'm.item_type',
                $filters['item_type']
            );
        }

        if (! empty($filters['category_id'])) {
            $query->where(
                'm.menu_category_id',
                $filters['category_id']
            );
        }

        if (! empty($filters['group_id'])) {
            $query->where(
                'm.menu_group_id',
                $filters['group_id']
            );
        }

        if (! empty($filters['favorites_only'])) {
            $query->where(
                'm.is_favorite',
                true
            );
        }

        return $query
            ->orderByDesc('m.is_favorite')
            ->orderBy('m.name')
            ->orderBy('m.id')
            ->paginate(30)
            ->withQueryString()
            ->through(fn ($menu) => [
                'id' => (int) $menu->id,

                'code' => $menu->code,

                'name' => $menu->name,

                'item_type' => $menu->item_type,

                'is_favorite' => (bool) $menu->is_favorite,

                'category' => [
                    'id' => (int) $menu->menu_category_id,

                    'code' => $menu->category_code,

                    'name' => $menu->category_name,
                ],

                'group' => $menu->menu_group_id
                    ? [
                        'id' => (int) $menu->menu_group_id,

                        'code' => $menu->group_code,

                        'name' => $menu->group_name,
                    ]
                    : null,

                'station' => [
                    'id' => (int) $menu->preparation_station_id,

                    'code' => $menu->station_code,

                    'name' => $menu->station_name,
                ],
            ]);
    }

    public function itemsForOrder(
        array $menuIds
    ): Collection {
        /*
         * Harus dipanggil setelah lockCatalog()
         * di dalam database transaction.
         */

        $menuIds = array_values(
            array_unique($menuIds)
        );

        return $this->query()
            ->whereIn('m.id', $menuIds)
            ->orderBy('m.id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');
    }

    public function filterOptions(
        ?string $itemType = null
    ): array {
        $query = $this->query();

        if ($itemType !== null) {
            $query->where('m.item_type', $itemType);
        }

        $rows = $query
            ->select([
                'c.id as category_id',
                'c.code as category_code',
                'c.name as category_name',

                'g.id as group_id',
                'g.code as group_code',
                'g.name as group_name',
            ])
            ->distinct()
            ->orderBy('c.name')
            ->orderBy('g.name')
            ->get();

        $categories = $rows
            ->unique('category_id')
            ->map(fn ($row) => [
                'id' => (int) $row->category_id,
                'code' => $row->category_code,
                'name' => $row->category_name,
            ])
            ->values()
            ->all();

        $groups = $rows
            ->filter(fn ($row) => $row->group_id !== null)
            ->unique('group_id')
            ->map(fn ($row) => [
                'id' => (int) $row->group_id,
                'code' => $row->group_code,
                'name' => $row->group_name,
                'category_id' => (int) $row->category_id,
            ])
            ->values()
            ->all();

        return [
            'categories' => $categories,
            'groups' => $groups,
        ];
    }
}
