import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, UserPlus, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { useAuth } from '../../context/AuthContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import { customerRegisterSchema } from '../../schemas/commerce.schema';

interface RedirectState {
  from?: string;
}

export function CustomerRegisterPage() {
  usePageSeo({
    title: 'Create Account — VEYORA',
    description: 'Register for a VEYORA customer account to save shopping bags, wishlists, Indian delivery addresses, and view your orders.',
    canonicalPath: '/register',
  });

  const { user, authReady, registerWithEmail } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectState = location.state as RedirectState | null;
  const redirectTo =
    redirectState?.from && redirectState.from.startsWith('/') && !redirectState.from.startsWith('/admin')
      ? redirectState.from
      : '/account';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [registrationComplete, setRegistrationComplete] = useState<{
    verificationSent: boolean;
  } | null>(null);

  if (authReady && user && !registrationComplete) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = customerRegisterSchema.safeParse({
      fullName,
      email,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerWithEmail(
        parsed.data.fullName,
        parsed.data.email,
        parsed.data.password,
      );
      setRegistrationComplete(result);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to create your account right now. Please try again later.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8 lg:px-12 lg:py-20">
      <div className="mx-auto grid max-w-4xl grid-cols-1 border border-[#E2DDD3] bg-white lg:grid-cols-12">
        {/* Left editorial panel */}
        <div className="flex flex-col justify-between border-b border-[#E2DDD3] bg-[#F6F4EF] p-8 sm:p-10 lg:col-span-5 lg:border-r lg:border-b-0">
          <div>
            <BrandLogo variant="primary" tone="light" imgClassName="h-6 w-auto" />
            <p className="mt-6 text-xs font-medium tracking-[0.18em] uppercase text-[#B89563]">
              Join VEYORA
            </p>
            <h1 className="font-display mt-3 text-3xl font-medium tracking-tight text-[#172B3A] sm:text-4xl">
              Create your account.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#5B6066]">
              Keep your curated pieces in one place — with persistent shopping bag sync, saved wishlist items, and an Indian address book ready for checkout.
            </p>
          </div>

          <div className="mt-10 border-t border-[#E2DDD3] pt-6 text-xs leading-relaxed text-[#5B6066]">
            <p className="font-medium text-[#172B3A]">Already registered?</p>
            <Link
              to="/login"
              state={{ from: redirectTo }}
              className="mt-3 inline-flex items-center gap-1.5 font-medium text-[#172B3A] underline underline-offset-4 hover:text-[#263D32]"
            >
              Sign in to your account
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Right form panel */}
        <div className="p-8 sm:p-10 lg:col-span-7">
          {registrationComplete ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 border border-[#C5D5CB] bg-[#F4F8F5] p-5 text-[#263D32]">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <h2 className="text-base font-semibold">Your customer account is ready</h2>
                  <p className="mt-1.5 text-sm leading-relaxed">
                    {registrationComplete.verificationSent
                      ? 'We sent a verification link to your email address. Verify your email from your inbox to complete profile synchronization.'
                      : 'Your account has been created. You can request an email verification link from your account overview page.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button variant="primary" size="md" onClick={() => navigate(redirectTo, { replace: true })}>
                  Continue to Account
                </Button>
                <Button variant="subtle" size="md" onClick={() => navigate('/shop')}>
                  Explore Catalogue
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 text-xs font-medium tracking-[0.14em] uppercase text-[#5B6066]">
                <UserPlus className="h-3.5 w-3.5 text-[#172B3A]" />
                <span>Customer Registration</span>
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

              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
                <div>
                  <label htmlFor="register-fullname" className="block text-xs font-medium text-[#172B3A]">
                    Full Name
                  </label>
                  <Input
                    id="register-fullname"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Ananya Sharma"
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    className="mt-1.5"
                    required
                  />
                  {fieldErrors.fullName && (
                    <p className="mt-1.5 text-xs text-[#7A2E2A]">{fieldErrors.fullName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="register-email" className="block text-xs font-medium text-[#172B3A]">
                    Email Address
                  </label>
                  <Input
                    id="register-email"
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
                  <label htmlFor="register-password" className="block text-xs font-medium text-[#172B3A]">
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <Input
                      id="register-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters with a letter and a number"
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

                <div>
                  <label htmlFor="register-confirm-password" className="block text-xs font-medium text-[#172B3A]">
                    Confirm Password
                  </label>
                  <div className="relative mt-1.5">
                    <Input
                      id="register-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      aria-invalid={Boolean(fieldErrors.confirmPassword)}
                      className="pr-11"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#5B6066] hover:text-[#172B3A]"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <p className="mt-1.5 text-xs text-[#7A2E2A]">{fieldErrors.confirmPassword}</p>
                  )}
                </div>

                <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" disabled={submitting}>
                  {submitting ? 'Creating Account…' : 'Create Account'}
                </Button>
              </form>

              <p className="mt-5 text-xs leading-relaxed text-[#777777]">
                By creating an account, you register as a standard VEYORA customer. Customer accounts never receive store administration access.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
