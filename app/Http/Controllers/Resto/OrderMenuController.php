<?php

namespace App\Http\Controllers\Resto;

use App\Http\Controllers\Controller;
use App\Services\Orders\RestoMenuCatalog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderMenuController extends Controller
{
    public function __construct(
        private readonly RestoMenuCatalog $catalog
    ) {}

    public function index(
        Request $request
    ): JsonResponse {
        $validated = $request->validate([
            'q' => [
                'nullable',
                'string',
                'max:100',
            ],

            'item_type' => [
                'nullable',
                'in:food,beverage',
            ],

            'category_id' => [
                'nullable',
                'integer',
                'min:1',
            ],

            'group_id' => [
                'nullable',
                'integer',
                'min:1',
            ],

            'favorites_only' => [
                'nullable',
                'boolean',
            ],

            'page' => [
                'nullable',
                'integer',
                'min:1',
            ],
        ]);

        $page = $this->catalog->paginate(
            $validated
        );

        return response()->json([
            ...$page->toArray(),

            'options' => $this->catalog->filterOptions(
                $validated['item_type'] ?? null
            ),
        ]);
    }
}
