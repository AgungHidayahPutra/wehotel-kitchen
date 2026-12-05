<?php

namespace App\Http\Controllers;

use App\Services\Security\ChangePasswordService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class AccountSecurityController extends Controller
{
    public function __construct(
        private readonly ChangePasswordService $service
    ) {}

    public function show()
    {
        return Inertia::render(
            'Account/Security'
        );
    }

    public function update(Request $request)
    {
        $this->service->change(
            $request,
            $request->user()
        );

        Auth::guard('web')
            ->logoutCurrentDevice();

        $request->session()
            ->invalidate();

        $request->session()
            ->regenerateToken();

        return redirect()->route('login');
    }
}
