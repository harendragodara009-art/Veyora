import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  MapPin,
  Heart,
  ShoppingBag,
  Package,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Mail,
} from 'lucide-react';
import { AddressBookPanel } from '../../components/commerce/AddressBookPanel';
import { Button } from '../../components/ui/button';
import { useAuth } from '../../context/AuthContext';
import { useCustomerCommerce } from '../../context/CustomerCommerceContext';
import { usePageSeo } from '../../hooks/usePageSeo';

export function CustomerAccountPage() {
  usePageSeo({
    title: 'My Account — VEYORA',
    description: 'Manage your VEYORA customer profile, saved Indian shipping addresses, wishlist, shopping bag, and orders.',
    canonicalPath: '/account',
  });

  const {
    user,
    authReady,
    verifiedSession,
    resendVerificationEmail,
    refreshAuthorization,
    signOutUser,
  } = useAuth();
  const { cartCount, wishlistCount } = useCustomerCommerce();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'overview' | 'addresses'>('overview');
  const [verificationBusy, setVerificationBusy] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);

  if (!authReady) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-12">
        <div className="border border-[#E2DDD3] bg-white p-8 text-sm text-[#5B6066]">
          Checking your session…
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-xl border border-[#E2DDD3] bg-white p-8 text-center sm:p-12">
          <User className="mx-auto h-7 w-7 text-[#B89563]" />
          <p className="mt-4 text-xs font-medium tracking-[0.18em] uppercase text-[#B89563]">
            Customer Account
          </p>
          <h1 className="font-display mt-2 text-3xl font-medium text-[#172B3A]">
            Sign in to view your account
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5B6066]">
            Access your saved Indian shipping addresses, persistent shopping bag, curated wishlist, and order history.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/login"
              state={{ from: '/account' }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] bg-[#172B3A] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#10202C]"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              state={{ from: '/account' }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] border border-[#172B3A] px-6 py-2.5 text-sm font-medium text-[#172B3A] hover:bg-[#172B3A] hover:text-white"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const handleResendVerification = async () => {
    setVerificationBusy(true);
    setVerificationNotice(null);
    setVerificationError(null);
    try {
      await resendVerificationEmail();
      setVerificationNotice('Verification email sent. Please check your inbox and spam folder.');
    } catch (err) {
      setVerificationError(
        err instanceof Error ? err.message : 'Unable to send verification email right now.',
      );
    } finally {
      setVerificationBusy(false);
    }
  };

  const handleRefreshStatus = async () => {
    setVerificationBusy(true);
    setVerificationNotice(null);
    setVerificationError(null);
    try {
      await refreshAuthorization();
      setVerificationNotice('Account status refreshed.');
    } catch (err) {
      setVerificationError(
        err instanceof Error ? err.message : 'Unable to refresh account status.',
      );
    } finally {
      setVerificationBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    navigate('/', { replace: true });
  };

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-12 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
        <div>
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#B89563]">
            Customer Account
          </p>
          <h1 className="font-display mt-2 text-3xl font-medium text-[#172B3A] sm:text-4xl">
            {user.displayName ? `Hello, ${user.displayName}` : 'Your VEYORA Account'}
          </h1>
          <p className="mt-1 text-sm text-[#5B6066]">{user.email}</p>
        </div>

        <Button variant="subtle" size="sm" onClick={() => void handleSignOut()}>
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </Button>
      </div>

      {/* Email verification status notice */}
      {!user.emailVerified && (
        <div className="mt-6 border border-[#DFC9A4] bg-[#FBF7F0] p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#8A6A3B]" />
              <div>
                <p className="text-sm font-medium text-[#172B3A]">
                  Verify your email address
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#5B6066]">
                  Your email address is not yet verified. Verify it via the link sent to {user.email} to complete your customer profile.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleResendVerification()}
                disabled={verificationBusy}
              >
                <Mail className="h-3.5 w-3.5" />
                Resend Verification Email
              </Button>
              <Button
                variant="subtle"
                size="sm"
                onClick={() => void handleRefreshStatus()}
                disabled={verificationBusy}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                I Have Verified
              </Button>
            </div>
          </div>
          {verificationNotice && (
            <p className="mt-3 text-xs text-[#263D32]">{verificationNotice}</p>
          )}
          {verificationError && (
            <p className="mt-3 text-xs text-[#7A2E2A]">{verificationError}</p>
          )}
        </div>
      )}

      {/* Account layout */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Sidebar navigation */}
        <aside className="lg:col-span-3">
          <nav aria-label="Account sections" className="border border-[#E2DDD3] bg-white">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`flex w-full items-center gap-3 border-b border-[#E2DDD3] px-5 py-3.5 text-left text-sm transition-colors ${
                activeTab === 'overview'
                  ? 'bg-[#F6F4EF] font-medium text-[#172B3A]'
                  : 'text-[#5B6066] hover:bg-[#FAF9F6] hover:text-[#172B3A]'
              }`}
            >
              <User className="h-4 w-4" />
              Profile Overview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('addresses')}
              className={`flex w-full items-center gap-3 border-b border-[#E2DDD3] px-5 py-3.5 text-left text-sm transition-colors ${
                activeTab === 'addresses'
                  ? 'bg-[#F6F4EF] font-medium text-[#172B3A]'
                  : 'text-[#5B6066] hover:bg-[#FAF9F6] hover:text-[#172B3A]'
              }`}
            >
              <MapPin className="h-4 w-4" />
              Address Book
            </button>
            <Link
              to="/cart"
              className="flex items-center justify-between border-b border-[#E2DDD3] px-5 py-3.5 text-sm text-[#5B6066] hover:bg-[#FAF9F6] hover:text-[#172B3A]"
            >
              <span className="inline-flex items-center gap-3">
                <ShoppingBag className="h-4 w-4" />
                Shopping Bag
              </span>
              <span className="font-mono-tabular text-xs text-[#172B3A]">{cartCount}</span>
            </Link>
            <Link
              to="/wishlist"
              className="flex items-center justify-between border-b border-[#E2DDD3] px-5 py-3.5 text-sm text-[#5B6066] hover:bg-[#FAF9F6] hover:text-[#172B3A]"
            >
              <span className="inline-flex items-center gap-3">
                <Heart className="h-4 w-4" />
                Wishlist
              </span>
              <span className="font-mono-tabular text-xs text-[#172B3A]">{wishlistCount}</span>
            </Link>
            <Link
              to="/orders"
              className="flex items-center gap-3 px-5 py-3.5 text-sm text-[#5B6066] hover:bg-[#FAF9F6] hover:text-[#172B3A]"
            >
              <Package className="h-4 w-4" />
              Orders
            </Link>
          </nav>
        </aside>

        {/* Main workspace */}
        <div className="lg:col-span-9">
          {activeTab === 'overview' ? (
            <div className="space-y-6">
              <div className="border border-[#E2DDD3] bg-white p-6 sm:p-8">
                <h2 className="font-display text-2xl font-medium text-[#172B3A]">
                  Account Details
                </h2>
                <dl className="mt-5 grid grid-cols-1 gap-5 border-t border-[#E2DDD3] pt-5 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs tracking-[0.12em] uppercase text-[#777777]">Full Name</dt>
                    <dd className="mt-1 text-sm font-medium text-[#172B3A]">
                      {user.displayName || 'Not set'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs tracking-[0.12em] uppercase text-[#777777]">Email Address</dt>
                    <dd className="mt-1 text-sm font-medium text-[#172B3A]">{user.email}</dd>
                  </div>
                  <div>
                    <dt className="text-xs tracking-[0.12em] uppercase text-[#777777]">
                      Email Verification
                    </dt>
                    <dd className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium">
                      {user.emailVerified ? (
                        <span className="inline-flex items-center gap-1.5 text-[#263D32]">
                          <CheckCircle2 className="h-4 w-4" />
                          Verified
                        </span>
                      ) : (
                        <span className="text-[#8A6A3B]">Pending verification</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs tracking-[0.12em] uppercase text-[#777777]">Account Type</dt>
                    <dd className="mt-1 text-sm font-medium text-[#172B3A]">
                      Standard Customer Account
                      {verifiedSession?.canAccessAdmin && (
                        <span className="ml-2 text-xs text-[#263D32]">
                          (<Link to="/admin" className="underline">Admin Portal</Link>)
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Link
                  to="/cart"
                  className="border border-[#E2DDD3] bg-white p-5 transition-colors hover:border-[#172B3A]"
                >
                  <p className="text-xs tracking-[0.12em] uppercase text-[#777777]">Shopping Bag</p>
                  <p className="font-mono-tabular mt-2 text-2xl font-medium text-[#172B3A]">
                    {cartCount}
                  </p>
                  <p className="mt-1 text-xs text-[#5B6066]">Saved units ready for review</p>
                </Link>

                <Link
                  to="/wishlist"
                  className="border border-[#E2DDD3] bg-white p-5 transition-colors hover:border-[#172B3A]"
                >
                  <p className="text-xs tracking-[0.12em] uppercase text-[#777777]">Saved Wishlist</p>
                  <p className="font-mono-tabular mt-2 text-2xl font-medium text-[#172B3A]">
                    {wishlistCount}
                  </p>
                  <p className="mt-1 text-xs text-[#5B6066]">Curated pieces bookmarked</p>
                </Link>

                <Link
                  to="/orders"
                  className="border border-[#E2DDD3] bg-white p-5 transition-colors hover:border-[#172B3A]"
                >
                  <p className="text-xs tracking-[0.12em] uppercase text-[#777777]">Order History</p>
                  <p className="mt-2 text-sm font-medium text-[#172B3A]">View Orders &rarr;</p>
                  <p className="mt-1 text-xs text-[#5B6066]">Track verified purchases</p>
                </Link>
              </div>
            </div>
          ) : (
            <AddressBookPanel />
          )}
        </div>
      </div>
    </section>
  );
}
