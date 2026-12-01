<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\MenuCategory;
use App\Models\MenuGroup;
use App\Models\PreparationStation;
use App\Services\Menus\MenuMasterService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class MenuMasterController extends Controller
{
    public function __construct(
        private readonly MenuMasterService $service
    ) {}

    public function index(
        Request $request,
        string $kind
    ) {
        $modelClass = $this->service->modelClass($kind);

        $filters = $request->validate([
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

            'type' => [
                'nullable',
                Rule::in([
                    'all',
                    'food',
                    'beverage',
                ]),
            ],

            'availability' => [
                'nullable',
                Rule::in([
                    'all',
                    'available',
                    'unavailable',
                ]),
            ],

            'category_id' => [
                'nullable',
                'integer',
                'exists:menu_categories,id',
            ],
        ]);

        $filters = [
            'q' => trim($filters['q'] ?? ''),
            'status' => $filters['status'] ?? 'all',
            'type' => $filters['type'] ?? 'all',
            'availability' => $filters['availability'] ?? 'all',
            'category_id' => isset($filters['category_id'])
                    ? (string) $filters['category_id']
                    : '',
        ];

        $query = $modelClass::query();

        if ($kind === 'items') {
            $query->with([
                'category:id,code,name,is_active',
                'group:id,code,name,menu_category_id,is_active',
                'station:id,code,name,is_active',
                'aliases:id,menu_item_id,alias',
            ]);
        }

        if ($kind === 'groups') {
            $query->with(
                'category:id,code,name,is_active'
            );
        }

        if ($filters['q'] !== '') {
            $search = $filters['q'];

            $query->where(
                function (Builder $builder) use (
                    $kind,
                    $search
                ) {
                    $builder
                        ->where('code', 'like', "%{$search}%")
                        ->orWhere('name', 'like', "%{$search}%");

                    if ($kind === 'items') {
                        $builder->orWhereHas(
                            'aliases',
                            fn (Builder $aliasQuery) => $aliasQuery->where(
                                'alias',
                                'like',
                                "%{$search}%"
                            )
                        );
                    }
                }
            );
        }

        if ($filters['status'] !== 'all') {
            $query->where(
                'is_active',
                $filters['status'] === 'active'
            );
        }

        if (
            in_array($kind, ['groups', 'items'], true) &&
            $filters['category_id'] !== ''
        ) {
            $query->where(
                'menu_category_id',
                $filters['category_id']
            );
        }

        if ($kind === 'items') {
            if ($filters['type'] !== 'all') {
                $query->where(
                    'item_type',
                    $filters['type']
                );
            }

            if ($filters['availability'] !== 'all') {
                $query->where(
                    'is_available',
                    $filters['availability'] === 'available'
                );
            }

            $query->orderByDesc('is_favorite');
        }

        return Inertia::render('Admin/MasterData/Menus', [
            'kind' => $kind,

            'records' => $query
                ->orderBy('name')
                ->orderBy('id')
                ->paginate(15)
                ->withQueryString(),

            'filters' => $filters,

            'categories' => MenuCategory::query()
                ->orderBy('name')
                ->get([
                    'id',
                    'code',
                    'name',
                    'is_active',
                ]),

            'groups' => $kind === 'items'
                ? MenuGroup::query()
                    ->orderBy('name')
                    ->get([
                        'id',
                        'menu_category_id',
                        'code',
                        'name',
                        'is_active',
                    ])
                : [],

            'stations' => $kind === 'items'
                ? PreparationStation::query()
                    ->whereIn('code', [
                        PreparationStation::KITCHEN,
                        PreparationStation::RESTO,
                    ])
                    ->orderBy('name')
                    ->get([
                        'id',
                        'code',
                        'name',
                        'is_active',
                    ])
                : [],
        ]);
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
