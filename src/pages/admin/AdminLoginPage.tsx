import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { useAuth } from '../../context/AuthContext';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';

export function AdminLoginPage() {
  const { config } = useStorefrontConfig();
  const {
    user,
    authReady,
    sessionLoading,
    verifiedSession,
    serverVerified,
    serverVerificationError,
    googleSignInAvailable,
    signInWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    signOutUser,
    refreshAuthorization,
  } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();
  const targetPath = (location.state as { from?: string } | null)?.from ?? '/admin';

  const [mode, setMode] = useState<'signin' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Redirect automatically once server-verified admin access is confirmed
  useEffect(() => {
    if (authReady && !sessionLoading && user && verifiedSession?.canAccessAdmin) {
      navigate(targetPath, { replace: true });
    }
  }, [authReady, sessionLoading, user, verifiedSession, navigate, targetPath]);

  const handleEmailSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMessage('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Enter your password (at least 6 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmail(trimmedEmail, password);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMessage('Enter the email address associated with your admin account.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordReset(trimmedEmail);
      setStatusMessage(
        'If an account exists for that email address, a Firebase password reset link has been dispatched.',
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleRefreshClaims = async () => {
    setRefreshing(true);
    setErrorMessage(null);
    try {
      await refreshAuthorization();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not refresh session claims.');
    } finally {
      setRefreshing(false);
    }
  };

  const isCheckingAuth = !authReady || sessionLoading;

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F6F4EF] px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <Link
          to="/"
          className="inline-flex min-h-[40px] items-center gap-2 text-xs font-medium text-[#5B6066] transition-colors hover:text-[#172B3A]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to {config.brand.name} Storefront
        </Link>

        <div className="mt-6 border border-[#E2DDD3] bg-white p-6 sm:p-10">
          <div className="flex items-center justify-between border-b border-[#E2DDD3] pb-5">
            <BrandLogo variant="primary" tone="light" imgClassName="h-7 w-auto" />
            <span className="font-mono-tabular text-xs text-[#9E7C4C]">/admin/login</span>
          </div>

          {isCheckingAuth ? (
            <div className="py-12 text-center">
              <Loader2
                className="mx-auto h-6 w-6 animate-spin text-[#172B3A]"
                aria-hidden="true"
              />
              <p className="mt-4 text-sm font-medium text-[#172B3A]">
                Verifying Firebase Authentication
              </p>
              <p className="mt-1 text-xs text-[#5B6066]">
                Checking session token and server-verified custom claims...
              </p>
            </div>
          ) : user && !verifiedSession?.canAccessAdmin ? (
            <div className="mt-6 space-y-5">
              <div className="flex items-start gap-3">
                <ShieldAlert
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#8C2D2D]"
                  aria-hidden="true"
                />
                <div>
                  <h1 className="font-display text-3xl font-medium text-[#172B3A]">
                    Admin Authorization Required
                  </h1>
                  <p className="mt-2 text-sm leading-relaxed text-[#5B6066]">
                    You are authenticated with Firebase, but your verified account does not hold an
                    authorized staff role (<span className="font-mono-tabular">admin</span>,{' '}
                    <span className="font-mono-tabular">editor</span>, or{' '}
                    <span className="font-mono-tabular">support</span>).
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-[#E2DDD3] border border-[#E2DDD3] bg-[#F6F4EF] text-xs">
                <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="text-[#5B6066]">Signed-in Account</dt>
                  <dd className="truncate font-medium text-[#172B3A]">
                    {verifiedSession?.email ?? user.email ?? 'Unknown'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="text-[#5B6066]">Email Verified</dt>
                  <dd className="font-mono-tabular text-[#172B3A]">
                    {user.emailVerified ? 'Verified' : 'Unverified'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="text-[#5B6066]">Verified Claim Role</dt>
                  <dd className="font-mono-tabular text-[#172B3A]">
                    {verifiedSession?.role ?? 'customer'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="text-[#5B6066]">Server Token Check</dt>
                  <dd className="font-mono-tabular text-[#172B3A]">
                    {serverVerified ? 'Verified' : 'Unavailable'}
                  </dd>
                </div>
              </dl>

              {serverVerificationError && (
                <div
                  role="alert"
                  className="border border-[#8C2D2D] bg-[#F9EFEF] px-4 py-3 text-xs leading-relaxed text-[#8C2D2D]"
                >
                  {serverVerificationError}
                </div>
              )}

              <p className="text-xs leading-relaxed text-[#5B6066]">
                Admin roles cannot be granted from the browser. Assign a custom claim from a
                trusted Firebase Admin environment using{' '}
                <span className="font-mono-tabular text-[#172B3A]">
                  scripts/set-admin-claim.mjs
                </span>
                , then refresh your session below.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={handleRefreshClaims}
                  disabled={refreshing}
                  className="flex-1"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  {refreshing ? 'Refreshing...' : 'Refresh Claims'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => void signOutUser()}
                  className="flex-1"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign Out
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#263D32]"
                  aria-hidden="true"
                />
                <div>
                  <h1 className="font-display text-3xl font-medium text-[#172B3A]">
                    {mode === 'signin' ? 'Admin Portal Sign In' : 'Reset Admin Password'}
                  </h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#5B6066]">
                    {mode === 'signin'
                      ? 'Sign in with your VEYORA Firebase account. Access is granted only after server-side Custom Claims verification.'
                      : 'Enter your registered email address to receive a Firebase password reset link.'}
                  </p>
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-5 border border-[#8C2D2D] bg-[#F9EFEF] px-4 py-3 text-xs leading-relaxed text-[#8C2D2D]"
                >
                  {errorMessage}
                </div>
              )}

              {statusMessage && (
                <div
                  role="status"
                  className="mt-5 border border-[#263D32] bg-[#EDF2EF] px-4 py-3 text-xs leading-relaxed text-[#263D32]"
                >
                  {statusMessage}
                </div>
              )}

              {mode === 'signin' ? (
                <form onSubmit={handleEmailSignIn} noValidate className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="admin-login-email"
                      className="mb-1.5 block text-xs font-medium text-[#172B3A]"
                    >
                      Email Address
                    </label>
                    <Input
                      id="admin-login-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@veyora.in"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="admin-login-password"
                        className="block text-xs font-medium text-[#172B3A]"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('reset');
                          setErrorMessage(null);
                          setStatusMessage(null);
                        }}
                        className="text-xs font-medium text-[#5B6066] underline-offset-4 hover:text-[#172B3A] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Input
                        id="admin-login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="pr-12"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-[#5B6066] hover:text-[#172B3A] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    disabled={submitting || googleSubmitting}
                    className="mt-2 w-full"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Signing In...
                      </>
                    ) : (
                      'Sign In with Email'
                    )}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handlePasswordReset} noValidate className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="admin-reset-email"
                      className="mb-1.5 block text-xs font-medium text-[#172B3A]"
                    >
                      Registered Email Address
                    </label>
                    <Input
                      id="admin-reset-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@veyora.in"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    disabled={submitting}
                    className="w-full"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Sending Reset Link...
                      </>
                    ) : (
                      'Send Password Reset Email'
                    )}
                  </Button>

                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setErrorMessage(null);
                      setStatusMessage(null);
                    }}
                    className="w-full py-2 text-center text-xs font-medium text-[#5B6066] underline-offset-4 hover:text-[#172B3A] hover:underline cursor-pointer"
                  >
                    Return to Sign In
                  </button>
                </form>
              )}

              {mode === 'signin' && googleSignInAvailable && (
                <>
                  <div className="my-6 flex items-center gap-3">
                    <span className="h-px flex-1 bg-[#E2DDD3]" aria-hidden="true" />
                    <span className="text-[11px] uppercase tracking-wider text-[#5B6066]">or</span>
                    <span className="h-px flex-1 bg-[#E2DDD3]" aria-hidden="true" />
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={handleGoogleSignIn}
                    disabled={submitting || googleSubmitting}
                    className="w-full"
                  >
                    {googleSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Opening Google Sign-In...
                      </>
                    ) : (
                      'Continue with Google'
                    )}
                  </Button>
                </>
              )}

              <div className="mt-6 border-t border-[#E2DDD3] pt-4 text-[11px] leading-relaxed text-[#5B6066]">
                Protected by Firebase Authentication and server-side Firebase Admin ID token
                verification. Standard customer accounts do not receive administrative access.
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="mt-10 text-center text-xs text-[#5B6066]">
        {config.brand.name} · {config.phaseLabel} · Secure Admin Boundary
      </p>
    </div>
  );
}
