<?php

namespace App\Http\Middleware;

use App\Support\WorkspaceAccess;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureActiveUser
{
    public function handle(
        Request $request,
        Closure $next
    ): Response {
        if (! WorkspaceAccess::canAccess($request->user())) {
            Auth::logout();

            $request->session()->invalidate();

            $request->session()->regenerateToken();

            return redirect()
                ->route('login')
                ->withErrors([
                    'username' => 'Akun atau petugas tidak aktif. Hubungi admin.',
                ]);
        }

        return $next($request);
    }
}
