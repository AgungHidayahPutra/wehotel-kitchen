<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\LocationCategory;
use App\Models\OrderLocation;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class LocationController extends Controller
{
    public function categories(Request $request)
    {
        $filters = $this->filters($request);

        $query = LocationCategory::query();

        $this->applyFilters($query, $filters);

        return Inertia::render('Admin/MasterData/Locations', [
            'kind' => 'categories',

            'records' => $query
                ->orderBy('name')
                ->paginate(12)
                ->withQueryString(),

            'categories' => [],

            'filters' => $filters,
        ]);
    }

    public function locations(Request $request)
    {
        $filters = $this->filters($request);

        $query = OrderLocation::query()
            ->with('category:id,name,code,is_active');

        $this->applyFilters($query, $filters);

        return Inertia::render('Admin/MasterData/Locations', [
            'kind' => 'locations',

            'records' => $query
                ->orderBy('code')
                ->paginate(12)
                ->withQueryString(),

            'categories' => LocationCategory::query()
                ->orderBy('name')
                ->get([
                    'id',
                    'code',
                    'name',
                    'is_active',
                ]),

            'filters' => $filters,
        ]);
    }

    public function storeCategory(Request $request)
    {
        $data = $this->validateCategory($request);

        LocationCategory::create($data);

        return back();
    }

    public function updateCategory(
        Request $request,
        LocationCategory $category
    ) {
        $data = $this->validateCategory(
            $request,
            $category
        );

        DB::transaction(function () use ($category, $data) {
            $lockedCategory = LocationCategory::query()
                ->lockForUpdate()
                ->findOrFail($category->id);

            if (
                ! $data['is_active'] &&
                $lockedCategory->locations()
                    ->where('is_active', true)
                    ->exists()
            ) {
                throw ValidationException::withMessages([
                    'is_active' => 'Nonaktifkan seluruh lokasi aktif pada kategori ini terlebih dahulu.',
                ]);
            }

            $lockedCategory->update($data);
        });

        return back();
    }

    public function storeLocation(Request $request)
    {
        $data = $this->validateLocation($request);

        DB::transaction(function () use ($data) {
            $this->ensureCategoryAvailable($data);

            OrderLocation::create($data);
        });

        return back();
    }

    public function updateLocation(
        Request $request,
        OrderLocation $location
    ) {
        $data = $this->validateLocation(
            $request,
            $location
        );

        DB::transaction(function () use ($location, $data) {
            $this->ensureCategoryAvailable($data);

            $location->update($data);
        });

        return back();
    }

    private function filters(Request $request): array
    {
        $data = $request->validate([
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
        ]);

        return [
            'q' => trim($data['q'] ?? ''),
            'status' => $data['status'] ?? 'all',
        ];
    }

    private function applyFilters(
        Builder $query,
        array $filters
    ): void {
        if ($filters['q'] !== '') {
            $search = $filters['q'];

            $query->where(function (Builder $builder) use ($search) {
                $builder
                    ->where('code', 'like', "%{$search}%")
                    ->orWhere('name', 'like', "%{$search}%");
            });
        }

        if ($filters['status'] === 'active') {
            $query->where('is_active', true);
        }

        if ($filters['status'] === 'inactive') {
            $query->where('is_active', false);
        }
    }

    private function normalize(Request $request): void
    {
        if (is_string($request->input('code'))) {
            $request->merge([
                'code' => strtoupper(
                    trim($request->input('code'))
                ),
            ]);
        }

        if (is_string($request->input('name'))) {
            $request->merge([
                'name' => trim($request->input('name')),
            ]);
        }
    }

    private function validateCategory(
        Request $request,
        ?LocationCategory $category = null
    ): array {
        $this->normalize($request);

        $uniqueCode = Rule::unique(
            'location_categories',
            'code'
        );

        if ($category) {
            $uniqueCode->ignore($category);
        }

        return $request->validate([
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
        ]);
    }

    private function validateLocation(
        Request $request,
        ?OrderLocation $location = null
    ): array {
        $this->normalize($request);

        $uniqueCode = Rule::unique(
            'order_locations',
            'code'
        );

        if ($location) {
            $uniqueCode->ignore($location);
        }

        return $request->validate([
            'location_category_id' => [
                'required',
                'integer',
                'exists:location_categories,id',
            ],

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
                'max:150',
            ],

            'is_active' => [
                'required',
                'boolean',
            ],
        ]);
    }

    private function ensureCategoryAvailable(
        array $data
    ): void {
        $category = LocationCategory::query()
            ->lockForUpdate()
            ->findOrFail($data['location_category_id']);

        if ($data['is_active'] && ! $category->is_active) {
            throw ValidationException::withMessages([
                'location_category_id' => 'Lokasi aktif harus menggunakan kategori aktif.',
            ]);
        }
    }
}
