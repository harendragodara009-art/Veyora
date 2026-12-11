import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';
import { FIRESTORE_COLLECTION_ARCHITECTURE } from '../../types/firestore';

export function AdminOverviewPage() {
  const { config, configSource, loadedFirestoreDocs, isDirty } = useStorefrontConfig();
  const { verifiedSession } = useAuth();

  return (
    <div className="space-y-10">
      <div className="border border-[#E2DDD3] bg-white p-6 sm:p-8">
        <p className="text-xs font-medium text-[#9E7C4C]">
          Admin Operations · /admin · {config.phaseLabel}
        </p>
        <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#172B3A] sm:text-4xl">
          VEYORA Operations &amp; Security Foundation
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5B6066]">
          No fabricated revenue metrics, mock orders, or synthetic customer records are displayed.
          This overview reflects your verified Firebase Custom Claims session and Firestore
          configuration persistence state.
        </p>

        {/* Verified Session & Persistence Summary */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-4">
            <p className="text-[11px] font-medium text-[#5B6066]">Verified Operator</p>
            <p className="mt-1 truncate text-sm font-semibold text-[#172B3A]">
              {verifiedSession?.email ?? 'Authenticated'}
            </p>
            <p className="mt-1 flex items-center gap-1 font-mono-tabular text-[11px] text-[#263D32]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Role: {verifiedSession?.role} (Custom Claim)
            </p>
          </div>

          <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-4">
            <p className="text-[11px] font-medium text-[#5B6066]">Storefront Config Source</p>
            <p className="mt-1 text-sm font-semibold text-[#172B3A]">
              {configSource === 'firestore' ? 'Cloud Firestore' : 'Phase 01–03 Fallback'}
            </p>
            <p className="mt-1 font-mono-tabular text-[11px] text-[#5B6066]">
              {loadedFirestoreDocs.length > 0
                ? `Loaded: ${loadedFirestoreDocs.join(', ')}`
                : 'Awaiting first admin save'}
            </p>
          </div>

          <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-4">
            <p className="text-[11px] font-medium text-[#5B6066]">Configuration State</p>
            <p className="mt-1 text-sm font-semibold text-[#172B3A]">
              {isDirty ? 'Unsaved Preview Draft' : 'Synchronized'}
            </p>
            <p className="mt-1 font-mono-tabular text-[11px] text-[#5B6066]">
              Write Permission: {verifiedSession?.canWriteConfig ? 'Granted' : 'Read-Only'}
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Link
            to="/admin/settings"
            className="flex flex-col justify-between border border-[#E2DDD3] bg-[#F6F4EF] p-5 transition-colors hover:border-[#172B3A]"
          >
            <div>
              <p className="text-xs text-[#9E7C4C]">Firestore Persistent · Phase 04</p>
              <h2 className="mt-1.5 font-display text-2xl font-medium text-[#172B3A]">
                Storefront Settings
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
                Preview, validate with Zod, and persist brand, homepage, navigation, and SEO config
                to Firestore.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B3A]">
              Open Settings
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>

          <Link
            to="/admin/media"
            className="flex flex-col justify-between border border-[#E2DDD3] bg-[#F6F4EF] p-5 transition-colors hover:border-[#172B3A]"
          >
            <div>
              <p className="text-xs text-[#9E7C4C]">Active Studio</p>
              <h2 className="mt-1.5 font-display text-2xl font-medium text-[#172B3A]">
                Media &amp; Layer Studio
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
                Editable layered SVG studio with DOMPurify sanitization and brand visual workflow.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B3A]">
              Open Studio
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>

          <Link
            to="/brand-guidelines"
            className="flex flex-col justify-between border border-[#E2DDD3] bg-[#F6F4EF] p-5 transition-colors hover:border-[#172B3A]"
          >
            <div>
              <p className="text-xs text-[#9E7C4C]">Internal Reference</p>
              <h2 className="mt-1.5 font-display text-2xl font-medium text-[#172B3A]">
                Brand Guidelines
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
                Logo variations, semantic color tokens, typography scale, and packaging identity.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B3A]">
              Open Guidelines
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </div>

      {/* Firestore Collection Architecture Table */}
      <section className="border border-[#E2DDD3] bg-white p-6 sm:p-8">
        <h2 className="font-display text-2xl font-medium text-[#172B3A]">
          Firestore Collection Architecture (Deny-by-Default Security Rules)
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#5B6066]">
          Phase 04 activates public storefront config persistence and minimum private user profiles.
          All unimplemented commerce collections remain explicitly denied in{' '}
          <span className="font-mono-tabular text-[#172B3A]">firestore.rules</span>.
        </p>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2DDD3] text-[#5B6066]">
                <th className="py-3 pr-4 font-semibold">Collection / Path</th>
                <th className="py-3 pr-4 font-semibold">Domain</th>
                <th className="py-3 pr-4 font-semibold">Phase 04 State</th>
                <th className="py-3 pr-4 font-semibold">Read Policy</th>
                <th className="py-3 font-semibold">Write Policy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE3]">
              {FIRESTORE_COLLECTION_ARCHITECTURE.map((entry) => (
                <tr key={entry.collection}>
                  <td className="py-3 pr-4 font-mono-tabular font-medium text-[#172B3A]">
                    {entry.collection}
                  </td>
                  <td className="py-3 pr-4 text-[#5B6066]">{entry.group}</td>
                  <td className="py-3 pr-4 whitespace-nowrap font-mono-tabular">
                    {entry.phase04Status === 'active' ? (
                      <span className="text-[#263D32]">Active · Phase 04</span>
                    ) : (
                      <span className="text-[#8A6A3B]">Reserved · Denied</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 text-[#5B6066]">{entry.readPolicy}</td>
                  <td className="py-3 text-[#5B6066]">{entry.writePolicy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
