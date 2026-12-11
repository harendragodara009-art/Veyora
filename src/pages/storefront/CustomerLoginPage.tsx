import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, ArrowRight, AlertCircle } from 'lucide-react';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { useAuth } from '../../context/AuthContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import { customerLoginSchema } from '../../schemas/commerce.schema';

interface RedirectState {
  from?: string;
}

export function CustomerLoginPage() {
  usePageSeo({
    title: 'Sign In — VEYORA',
    description: 'Sign in to your VEYORA customer account to access your shopping bag, wishlist, saved Indian addresses, and order history.',
    canonicalPath: '/login',
  });

  const { user, authReady, googleSignInAvailable, signInWithEmail, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectState = location.state as RedirectState | null;
  const redirectTo =
    redirectState?.from && redirectState.from.startsWith('/') && !redirectState.from.startsWith('/admin')
      ? redirectState.from
      : '/account';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  if (authReady && user) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = customerLoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'email') nextErrors.email = issue.message;
        if (issue.path[0] === 'password') nextErrors.password = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmail(parsed.data.email, parsed.data.password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in right now. Verify your credentials and Firebase Auth setup.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to complete Google sign-in right now.',
      );
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8 lg:px-12 lg:py-20">
      <div className="mx-auto grid max-w-4xl grid-cols-1 border border-[#E2DDD3] bg-white lg:grid-cols-12">
        {/* Editorial left column */}
        <div className="flex flex-col justify-between border-b border-[#E2DDD3] bg-[#F6F4EF] p-8 sm:p-10 lg:col-span-5 lg:border-r lg:border-b-0">
          <div>
            <BrandLogo variant="primary" tone="light" imgClassName="h-6 w-auto" />
            <p className="mt-6 text-xs font-medium tracking-[0.18em] uppercase text-[#B89563]">
              Customer Account
            </p>
            <h1 className="font-display mt-3 text-3xl font-medium tracking-tight text-[#172B3A] sm:text-4xl">
              Welcome back.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#5B6066]">
              Sign in to keep your shopping bag, saved wishlist pieces, Indian delivery addresses, and order records synchronized across visits.
            </p>
          </div>

          <div className="mt-10 border-t border-[#E2DDD3] pt-6 text-xs leading-relaxed text-[#5B6066]">
            <p className="font-medium text-[#172B3A]">New to VEYORA?</p>
            <p className="mt-1">
              Create a customer account in moments to save pieces and manage your shipping addresses.
            </p>
            <Link
              to="/register"
              state={{ from: redirectTo }}
              className="mt-4 inline-flex items-center gap-1.5 font-medium text-[#172B3A] underline underline-offset-4 hover:text-[#263D32]"
            >
              Create an account
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Form column */}
        <div className="p-8 sm:p-10 lg:col-span-7">
          <div className="flex items-center gap-2 text-xs font-medium tracking-[0.14em] uppercase text-[#5B6066]">
            <Lock className="h-3.5 w-3.5 text-[#172B3A]" />
            <span>Secure Sign In</span>
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-3 border border-[#D4B3B0] bg-[#FDF8F7] p-4 text-sm text-[#7A2E2A]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{formError}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <div>
              <label htmlFor="customer-login-email" className="block text-xs font-medium text-[#172B3A]">
                Email Address
              </label>
              <Input
                id="customer-login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                className="mt-1.5"
                required
              />
              {fieldErrors.email && (
                <p className="mt-1.5 text-xs text-[#7A2E2A]">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="customer-login-password" className="block text-xs font-medium text-[#172B3A]">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-[#5B6066] underline underline-offset-4 hover:text-[#172B3A]"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative mt-1.5">
                <Input
                  id="customer-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  aria-invalid={Boolean(fieldErrors.password)}
                  className="pr-11"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#5B6066] hover:text-[#172B3A]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1.5 text-xs text-[#7A2E2A]">{fieldErrors.password}</p>
              )}
            </div>

            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={submitting || googleSubmitting}>
              {submitting ? 'Signing in…' : 'Sign In'}
            </Button>
          </form>

          {googleSignInAvailable && (
            <div className="mt-6">
              <div className="relative flex items-center py-2">
                <div className="flex-grow border-t border-[#E2DDD3]" />
                <span className="mx-3 shrink-0 text-xs text-[#777777]">or continue with</span>
                <div className="flex-grow border-t border-[#E2DDD3]" />
              </div>
              <Button
                type="button"
                variant="subtle"
                size="md"
                className="mt-3 w-full"
                onClick={handleGoogleSignIn}
                disabled={submitting || googleSubmitting}
              >
                {googleSubmitting ? 'Connecting Google…' : 'Continue with Google'}
              </Button>
            </div>
          )}

          <p className="mt-6 text-xs leading-relaxed text-[#777777]">
            Customer sign-in uses Firebase Authentication. Administrative staff sign in separately through the{' '}
            <Link to="/admin/login" className="text-[#172B3A] underline underline-offset-4">
              Admin Portal
            </Link>
            .
          </p>
        </div>
      </div>
    </section>
  );
}
