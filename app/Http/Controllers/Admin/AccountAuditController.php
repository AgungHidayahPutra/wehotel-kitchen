<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AccountAuditLog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class AccountAuditController extends Controller
{
    public function index(Request $request)
    {
        $data = $request->validate([
            'q' => [
                'nullable',
                'string',
                'max:100',
            ],

            'event' => [
                'nullable',
                Rule::in([
                    'all',
                    ...AccountAuditLog::EVENTS,
                ]),
            ],
        ]);

        $filters = [
            'q' => trim($data['q'] ?? ''),

            'event' => $data['event'] ?? 'all',
        ];

        $query = AccountAuditLog::query();

        if ($filters['q'] !== '') {
            $keyword = $filters['q'];

            $query->where(
                function (Builder $builder) use (
                    $keyword
                ) {
                    $builder
                        ->where(
                            'actor_username',
                            'like',
                            "%{$keyword}%"
                        )
                        ->orWhere(
                            'target_username',
                            'like',
                            "%{$keyword}%"
                        );
                }
            );
        }

        if ($filters['event'] !== 'all') {
            $query->where(
                'event',
                $filters['event']
            );
        }

        return Inertia::render(
            'Admin/Users/Audit',
            [
                'records' => $query
                    ->latest('created_at')
                    ->orderByDesc('id')
                    ->paginate(20)
                    ->withQueryString(),

                'filters' => $filters,
            ]
        );
    }
}
