import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, CheckCircle2, AlertCircle } from 'lucide-react';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { useAuth } from '../../context/AuthContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import { customerForgotPasswordSchema } from '../../schemas/commerce.schema';

export function ForgotPasswordPage() {
  usePageSeo({
    title: 'Reset Password — VEYORA',
    description: 'Request a password reset email for your VEYORA customer account.',
    canonicalPath: '/forgot-password',
  });

  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError(null);
    setFormError(null);

    const parsed = customerForgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordReset(parsed.data.email);
      setSent(true);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to send a password reset email right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8 lg:px-12 lg:py-20">
      <div className="mx-auto max-w-lg border border-[#E2DDD3] bg-white p-8 sm:p-10">
        <BrandLogo variant="primary" tone="light" imgClassName="h-6 w-auto" />
        <p className="mt-6 text-xs font-medium tracking-[0.18em] uppercase text-[#B89563]">
          Account Recovery
        </p>
        <h1 className="font-display mt-2 text-3xl font-medium tracking-tight text-[#172B3A]">
          Reset your password
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#5B6066]">
          Enter the email address associated with your VEYORA account and we will send you a password reset link through Firebase Authentication.
        </p>

        {sent ? (
          <div className="mt-6 space-y-5">
            <div className="flex items-start gap-3 border border-[#C5D5CB] bg-[#F4F8F5] p-4 text-sm text-[#263D32]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Password reset instructions sent</p>
                <p className="mt-1 leading-relaxed">
                  If an account exists for <span className="font-medium">{email.trim().toLowerCase()}</span>, check your inbox and spam folder for a reset link.
                </p>
              </div>
            </div>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#172B3A] underline underline-offset-4 hover:text-[#263D32]"
            >
              <ArrowLeft className="h-4 w-4" />
              Return to Sign In
            </Link>
          </div>
        ) : (
          <>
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
                <label htmlFor="reset-email" className="block text-xs font-medium text-[#172B3A]">
                  Email Address
                </label>
                <Input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  aria-invalid={Boolean(fieldError)}
                  className="mt-1.5"
                  required
                />
                {fieldError && <p className="mt-1.5 text-xs text-[#7A2E2A]">{fieldError}</p>}
              </div>

              <Button type="submit" variant="primary" size="lg" className="w-full" disabled={submitting}>
                <Mail className="h-4 w-4" />
                {submitting ? 'Sending Reset Link…' : 'Send Reset Link'}
              </Button>
            </form>

            <div className="mt-6 border-t border-[#E2DDD3] pt-5">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-xs font-medium text-[#5B6066] hover:text-[#172B3A]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign In
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
