import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';
import { cn } from '../../lib/utils';
import { BrandLogo } from '../brand/BrandLogo';
import { Button } from '../ui/button';

export function AdminLayout() {
  const { config } = useStorefrontConfig();
  const {
    user,
    authReady,
    sessionLoading,
    verifiedSession,
    serverVerified,
    serverVerificationError,
    signOutUser,
    refreshAuthorization,
  } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const location = useLocation();

  if (!authReady || sessionLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F4EF] px-4">
        <div className="w-full max-w-sm border border-[#E2DDD3] bg-white p-8 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#172B3A]" aria-hidden="true" />
          <p className="mt-4 text-sm font-medium text-[#172B3A]">
            Verifying Administrative Session
          </p>
          <p className="mt-1 text-xs text-[#5B6066]">
            Validating Firebase ID token and Custom Claims...
          </p>
        </div>
      </div>
    );
  }

  // Logged-out visitors attempting to open /admin/* are redirected to /admin/login
  if (!user) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  // Authenticated user WITHOUT server-verified admin/editor/support custom claim
  if (!verifiedSession || !verifiedSession.canAccessAdmin) {
    return (
      <div className="flex min-h-screen flex-col justify-center bg-[#F6F4EF] px-4 py-12 sm:px-6">
        <div className="mx-auto w-full max-w-lg border border-[#E2DDD3] bg-white p-8 sm:p-10">
          <div className="flex items-center justify-between border-b border-[#E2DDD3] pb-5">
            <BrandLogo variant="primary" tone="light" imgClassName="h-7 w-auto" />
            <span className="font-mono-tabular text-xs text-[#8C2D2D]">403 · Access Denied</span>
          </div>

          <div className="mt-6 flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#8C2D2D]" aria-hidden="true" />
            <div>
              <h1 className="font-display text-3xl font-medium text-[#172B3A]">
                Administrative Access Denied
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6066]">
                Your Firebase account is authenticated, but it does not have an authorized VEYORA
                staff role verified by Firebase Custom Claims.
              </p>
            </div>
          </div>

          <dl className="mt-6 divide-y divide-[#E2DDD3] border border-[#E2DDD3] bg-[#F6F4EF] text-xs">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-[#5B6066]">Account</dt>
              <dd className="truncate font-medium text-[#172B3A]">
                {verifiedSession?.email ?? user.email ?? 'Authenticated User'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-[#5B6066]">UID</dt>
              <dd className="truncate font-mono-tabular text-[#172B3A]">{user.uid}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-[#5B6066]">Email Verification</dt>
              <dd className="font-mono-tabular text-[#172B3A]">
                {user.emailVerified ? 'Verified' : 'Unverified (Required)'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-[#5B6066]">Authorization Role</dt>
              <dd className="font-mono-tabular text-[#172B3A]">
                {verifiedSession?.role ?? 'customer'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-[#5B6066]">Server Verification</dt>
              <dd className="font-mono-tabular text-[#172B3A]">
                {serverVerified ? 'Verified' : 'Rejected / Unavailable'}
              </dd>
            </div>
          </dl>

          {serverVerificationError && (
            <div
              role="alert"
              className="mt-4 border border-[#8C2D2D] bg-[#F9EFEF] px-4 py-3 text-xs text-[#8C2D2D]"
            >
              {serverVerificationError}
            </div>
          )}

          <p className="mt-5 text-xs leading-relaxed text-[#5B6066]">
            If an administrator recently assigned your custom claim (
            <span className="font-mono-tabular text-[#172B3A]">admin</span>,{' '}
            <span className="font-mono-tabular text-[#172B3A]">editor</span>, or{' '}
            <span className="font-mono-tabular text-[#172B3A]">support</span>), refresh your token
            below or sign out and sign in again.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              type="button"
              variant="primary"
              disabled={refreshing}
              onClick={async () => {
                setRefreshing(true);
                try {
                  await refreshAuthorization();
                } finally {
                  setRefreshing(false);
                }
              }}
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {refreshing ? 'Refreshing...' : 'Refresh Authorization'}
            </Button>
            <Button type="button" variant="outline" onClick={() => void signOutUser()}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out
            </Button>
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 px-3 text-xs font-medium text-[#172B3A] underline-offset-4 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Return to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F6F4EF] text-[#202326]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 flex-col border-r border-[#23394A] bg-[#172B3A] text-[#F6F4EF] lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-6">
          <Link
            to="/admin"
            aria-label={`${config.brand.name} Admin Home`}
            className="inline-flex items-center whitespace-nowrap"
          >
            <BrandLogo variant="primary" tone="dark" imgClassName="h-6 w-auto" />
          </Link>
          <span className="font-mono-tabular text-[11px] uppercase text-[#B89563]">
            {verifiedSession.role}
          </span>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-4 py-6">
          <div className="space-y-7">
            {config.navigation.adminGroups.map((group) => (
              <div key={group.id}>
                <p className="px-2.5 text-[11px] font-semibold tracking-wider text-[#B89563]">
                  {group.label}
                </p>
                <ul className="mt-2.5 space-y-1">
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/admin'}
                        className={({ isActive }) =>
                          cn(
                            'flex min-h-[40px] items-center rounded-[2px] px-2.5 text-sm transition-colors duration-150',
                            isActive
                              ? 'bg-white/12 font-medium text-white'
                              : 'text-[#D6D1C7] hover:bg-white/6 hover:text-white',
                          )
                        }
                      >
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        <div className="border-t border-white/10 p-4 space-y-2">
          <div className="border border-white/10 bg-white/5 px-3 py-2.5 text-xs">
            <p className="truncate font-medium text-white">
              {verifiedSession.displayName || verifiedSession.email}
            </p>
            {verifiedSession.displayName && verifiedSession.email && (
              <p className="mt-0.5 truncate text-[11px] text-[#C6C0B4]">{verifiedSession.email}</p>
            )}
            <p className="mt-1 font-mono-tabular text-[10px] text-[#B89563]">
              Claim: {verifiedSession.role} · Verified
            </p>
          </div>

          <Link
            to="/"
            className="flex min-h-[40px] items-center gap-2 rounded-[2px] px-2.5 text-xs font-medium text-[#D6D1C7] transition-colors hover:bg-white/8 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Return to Storefront
          </Link>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="flex min-h-[40px] w-full items-center gap-2 rounded-[2px] px-2.5 text-left text-xs font-medium text-[#D6D1C7] transition-colors hover:bg-white/8 hover:text-white cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#172B3A]/60"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#172B3A] text-[#F6F4EF]">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
              <BrandLogo variant="primary" tone="dark" imgClassName="h-6 w-auto" />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close admin sidebar"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] text-white hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav aria-label="Mobile admin navigation" className="flex-1 overflow-y-auto px-4 py-5">
              <div className="space-y-6">
                {config.navigation.adminGroups.map((group) => (
                  <div key={group.id}>
                    <p className="px-2.5 text-[11px] font-semibold tracking-wider text-[#B89563]">
                      {group.label}
                    </p>
                    <ul className="mt-2 space-y-1">
                      {group.items.map((item) => (
                        <li key={item.id}>
                          <NavLink
                            to={item.to}
                            end={item.to === '/admin'}
                            onClick={() => setSidebarOpen(false)}
                            className={({ isActive }) =>
                              cn(
                                'flex min-h-[44px] items-center rounded-[2px] px-2.5 text-sm transition-colors',
                                isActive
                                  ? 'bg-white/12 font-medium text-white'
                                  : 'text-[#D6D1C7] hover:bg-white/6 hover:text-white',
                              )
                            }
                          >
                            {item.label}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </nav>
            <div className="border-t border-white/10 p-4 space-y-2">
              <div className="border border-white/10 bg-white/5 px-3 py-2 text-xs">
                <p className="truncate font-medium text-white">{verifiedSession.email}</p>
                <p className="mt-0.5 font-mono-tabular text-[10px] text-[#B89563]">
                  Role: {verifiedSession.role} · Server Verified
                </p>
              </div>
              <Link
                to="/"
                onClick={() => setSidebarOpen(false)}
                className="flex min-h-[44px] items-center gap-2 px-2.5 text-xs font-medium text-[#D6D1C7]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Return to Storefront
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  void signOutUser();
                }}
                className="flex min-h-[44px] w-full items-center gap-2 px-2.5 text-left text-xs font-medium text-[#D6D1C7]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Admin Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E2DDD3] bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin navigation"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[#E2DDD3] text-[#172B3A] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#172B3A]">
                {config.brand.name} Admin Portal
              </p>
              <p className="flex items-center gap-1.5 truncate text-xs text-[#5B6066]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#263D32]" aria-hidden="true" />
                <span className="truncate">
                  {verifiedSession.email} · {verifiedSession.role} (verified)
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <Link
              to="/"
              className="text-xs font-medium text-[#172B3A] underline-offset-4 hover:underline whitespace-nowrap"
            >
              View Storefront
            </Link>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex min-h-[36px] items-center gap-1.5 border border-[#E2DDD3] px-3 text-xs font-medium text-[#172B3A] hover:bg-[#F6F4EF] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-10">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
