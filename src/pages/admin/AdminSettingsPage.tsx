import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CloudUpload,
  Database,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input, Textarea } from '../../components/ui/input';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { ArchitectureIntelligence } from '../../components/studio/ArchitectureIntelligence';
import { useAuth } from '../../context/AuthContext';
import { useStorefrontConfig } from '../../context/StorefrontConfigContext';

export function AdminSettingsPage() {
  const { verifiedSession } = useAuth();
  const {
    config,
    isDirty,
    configSource,
    loadedFirestoreDocs,
    loadingConfig,
    loadError,
    loadWarnings,
    savingConfig,
    saveFeedback,
    updateBrandIdentity,
    updateBrowserIdentity,
    updateNavigationSettings,
    toggleHomepageSection,
    moveHomepageSection,
    persistConfigChanges,
    discardUnsavedChanges,
    resetConfigToDefaultsPreview,
  } = useStorefrontConfig();

  const [brandName, setBrandName] = useState(config.brand.name);
  const [tagline, setTagline] = useState(config.brand.tagline);
  const [positioning, setPositioning] = useState(config.brand.positioning);
  const [browserTitle, setBrowserTitle] = useState(config.brand.browserIdentity.title);
  const [themeColor, setThemeColor] = useState(config.brand.browserIdentity.themeColor);
  const [utilityText, setUtilityText] = useState(
    config.navigation.header.utilityBar.announcementText,
  );
  const [navFeedback, setNavFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [validationFeedback, setValidationFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [browserFeedback, setBrowserFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);

  // Sync controlled inputs whenever persisted Firestore config loads or preview is discarded/reset
  useEffect(() => {
    setBrandName(config.brand.name);
    setTagline(config.brand.tagline);
    setPositioning(config.brand.positioning);
    setBrowserTitle(config.brand.browserIdentity.title);
    setThemeColor(config.brand.browserIdentity.themeColor);
    setUtilityText(config.navigation.header.utilityBar.announcementText);
  }, [
    config.brand.name,
    config.brand.tagline,
    config.brand.positioning,
    config.brand.browserIdentity.title,
    config.brand.browserIdentity.themeColor,
    config.navigation.header.utilityBar.announcementText,
  ]);

  const orderedSections = [...config.homepage.sections].sort((a, b) => a.order - b.order);
  const canPersist = Boolean(verifiedSession?.canWriteConfig);

  const handlePreviewBrand = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateBrandIdentity({
      name: brandName.trim(),
      tagline: tagline.trim(),
      positioning: positioning.trim(),
    });
    if (!res.ok) {
      setValidationFeedback({
        kind: 'error',
        message: res.error ?? 'Brand configuration failed Zod validation.',
      });
      return;
    }
    setValidationFeedback({
      kind: 'success',
      message:
        'Preview updated in memory after Zod validation. Click "Save to Firestore" above to persist permanently.',
    });
  };

  const handlePreviewBrowserIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateBrowserIdentity({
      title: browserTitle.trim(),
      themeColor: themeColor.trim(),
    });
    if (!res.ok) {
      setBrowserFeedback({
        kind: 'error',
        message: res.error ?? 'Browser identity failed Zod validation (check hex color format).',
      });
      return;
    }
    setBrowserFeedback({
      kind: 'success',
      message:
        'Preview metadata updated in memory. Use "Save to Firestore" above to publish to config/storefront & config/seo.',
    });
  };

  const handlePreviewUtilityText = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateNavigationSettings({ announcementText: utilityText.trim() });
    if (!res.ok) {
      setNavFeedback({
        kind: 'error',
        message: res.error ?? 'Utility announcement failed Zod validation.',
      });
      return;
    }
    setNavFeedback({
      kind: 'success',
      message:
        'Preview navigation updated in memory. Use "Save to Firestore" above to persist to config/navigation.',
    });
  };

  const handleDiscard = () => {
    discardUnsavedChanges();
    setValidationFeedback(null);
    setBrowserFeedback(null);
    setNavFeedback(null);
  };

  const handleLoadDefaultsPreview = () => {
    resetConfigToDefaultsPreview();
    setValidationFeedback({
      kind: 'success',
      message:
        'Phase 01–03 defaults loaded into preview only. Firestore remains untouched until you explicitly save.',
    });
    setBrowserFeedback(null);
    setNavFeedback(null);
  };

  const handlePersistToFirestore = async () => {
    await persistConfigChanges();
  };

  return (
    <div className="space-y-10">
      {/* Header + Firestore Persistence Control Bar */}
      <div className="border border-[#E2DDD3] bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B6066]">
              <span>Firestore Storefront CMS</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[#172B3A]">/admin/settings</span>
              <span aria-hidden="true">·</span>
              <span>Zod Schema Validated</span>
            </div>
            <h1 className="mt-3 font-display text-3xl font-medium tracking-tight text-[#172B3A] sm:text-4xl">
              Storefront Configuration &amp; Persistence
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5B6066]">
              Edit settings in live preview first, then explicitly persist validated public
              configuration to Firestore (<span className="font-mono-tabular">config/storefront</span>
              , <span className="font-mono-tabular">config/navigation</span>,{' '}
              <span className="font-mono-tabular">config/seo</span>) or discard unsaved changes.
            </p>
          </div>
        </div>

        {/* Persistence Status & Actions Bar */}
        <div className="flex flex-col gap-4 border border-[#E2DDD3] bg-[#F6F4EF] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#172B3A]" aria-hidden="true" />
            <div className="text-xs">
              <p className="font-semibold text-[#172B3A]">
                {loadingConfig
                  ? 'Loading configuration from Firestore...'
                  : configSource === 'firestore'
                    ? `Active Source: Cloud Firestore (${loadedFirestoreDocs.join(', ')})`
                    : 'Active Source: Phase 01–03 Default Fallback (No Firestore config saved yet)'}
              </p>
              <p className="mt-0.5 text-[#5B6066]">
                {isDirty
                  ? 'Unsaved preview changes active in browser memory.'
                  : 'Preview matches current saved configuration.'}{' '}
                {!canPersist &&
                  'Your current role has read/preview access only (admin or editor custom claim required to persist).'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!canPersist || savingConfig || loadingConfig || (!isDirty && configSource === 'firestore')}
              onClick={() => void handlePersistToFirestore()}
            >
              {savingConfig ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : (
                <>
                  <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                  Save to Firestore
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!isDirty || savingConfig}
              onClick={handleDiscard}
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Discard Unsaved
            </Button>

            <Button
              type="button"
              variant="subtle"
              size="sm"
              disabled={savingConfig}
              onClick={handleLoadDefaultsPreview}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Preview Defaults
            </Button>
          </div>
        </div>

        {loadError && (
          <div
            role="alert"
            className="border border-[#8C2D2D] bg-[#F9EFEF] px-4 py-3 text-xs leading-relaxed text-[#8C2D2D]"
          >
            {loadError}
          </div>
        )}

        {loadWarnings.length > 0 && (
          <div
            role="status"
            className="border border-[#B89563] bg-[#FBF8F1] px-4 py-3 text-xs leading-relaxed text-[#172B3A]"
          >
            {loadWarnings.join(' ')}
          </div>
        )}

        {saveFeedback && (
          <div
            role="status"
            className={`border px-4 py-3 text-xs leading-relaxed ${
              saveFeedback.kind === 'error'
                ? 'border-[#8C2D2D] bg-[#F9EFEF] text-[#8C2D2D]'
                : 'border-[#263D32] bg-[#EDF2EF] text-[#263D32]'
            }`}
          >
            {saveFeedback.message}
          </div>
        )}
      </div>

      {/* Live Preview Config Editor + Section Order */}
      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handlePreviewBrand}
          className="border border-[#E2DDD3] bg-white p-6 space-y-5 lg:col-span-6"
        >
          <div>
            <h2 className="text-base font-semibold text-[#172B3A]">
              Brand Identity (Preview Before Saving)
            </h2>
            <p className="mt-1 text-xs text-[#5B6066]">
              Validates via <span className="font-mono-tabular">storefrontConfigSchema</span> and
              updates the live preview immediately. Persist via Save to Firestore above.
            </p>
          </div>

          <div>
            <label
              htmlFor="cfg-brand-name"
              className="mb-1.5 block text-xs font-medium text-[#172B3A]"
            >
              Brand Wordmark
            </label>
            <Input
              id="cfg-brand-name"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="cfg-brand-tagline"
              className="mb-1.5 block text-xs font-medium text-[#172B3A]"
            >
              Tagline / Hero Headline
            </label>
            <Input
              id="cfg-brand-tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="cfg-brand-positioning"
              className="mb-1.5 block text-xs font-medium text-[#172B3A]"
            >
              Brand Positioning Statement
            </label>
            <Textarea
              id="cfg-brand-positioning"
              rows={3}
              value={positioning}
              onChange={(e) => setPositioning(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="primary">
              Apply to Preview
            </Button>
            <Button
              type="button"
              variant="subtle"
              onClick={() => setShowRawJson((prev) => !prev)}
            >
              {showRawJson ? 'Hide Validated JSON' : 'Inspect Validated JSON'}
            </Button>
          </div>

          {validationFeedback && (
            <div
              role="status"
              className={`border px-4 py-3 text-xs leading-relaxed ${
                validationFeedback.kind === 'error'
                  ? 'border-[#8C2D2D] bg-[#F9EFEF] text-[#8C2D2D]'
                  : 'border-[#B89563] bg-[#F6F4EF] text-[#172B3A]'
              }`}
            >
              {validationFeedback.message}
            </div>
          )}
        </form>

        <div className="border border-[#E2DDD3] bg-white p-6 space-y-5 lg:col-span-6">
          <div>
            <h2 className="text-base font-semibold text-[#172B3A]">
              Homepage Section Order &amp; Visibility
            </h2>
            <p className="mt-1 text-xs text-[#5B6066]">
              Reorder or hide homepage modules in preview, then save to Firestore when ready.
            </p>
          </div>

          <ul className="space-y-2.5">
            {orderedSections.map((section, idx) => (
              <li
                key={section.id}
                className="flex items-center justify-between gap-3 border border-[#E2DDD3] bg-[#F6F4EF] px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#172B3A]">
                    <span className="mr-2 font-mono-tabular text-xs text-[#9E7C4C]">
                      0{section.order}
                    </span>
                    {section.label}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-[#5B6066]">
                    {section.id} · {section.visible ? 'Visible' : 'Hidden'}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleHomepageSection(section.id)}
                    aria-label={`${section.visible ? 'Hide' : 'Show'} ${section.label}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[#CCC4B6] bg-white text-[#172B3A] hover:bg-[#EDE9E0] cursor-pointer"
                  >
                    {section.visible ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <EyeOff className="h-4 w-4 text-[#777777]" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveHomepageSection(section.id, 'up')}
                    aria-label={`Move ${section.label} up`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[#CCC4B6] bg-white text-[#172B3A] hover:bg-[#EDE9E0] disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === orderedSections.length - 1}
                    onClick={() => moveHomepageSection(section.id, 'down')}
                    aria-label={`Move ${section.label} down`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[#CCC4B6] bg-white text-[#172B3A] hover:bg-[#EDE9E0] disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Phase 02 Brand Asset Registry & Browser Identity Preview */}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="border border-[#E2DDD3] bg-white p-6 space-y-5 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#172B3A]">
                Brand Identity Asset Registry (URL References Only)
              </h2>
              <p className="mt-1 text-xs text-[#5B6066]">
                Firestore stores validated asset references only — never large binary blobs.
              </p>
            </div>
            <Link
              to="/brand-guidelines"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#172B3A] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              Brand Guidelines
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-4">
              <p className="text-[11px] font-medium text-[#5B6066]">Primary Logo</p>
              <div className="mt-3 flex h-12 items-center">
                <BrandLogo
                  variant="primary"
                  tone="light"
                  respectPreviewWordmark={false}
                  imgClassName="h-6 w-auto"
                />
              </div>
              <p className="mt-3 truncate font-mono-tabular text-[11px] text-[#5B6066]">
                {config.brand.assets.primaryLogoLight}
              </p>
            </div>

            <div className="border border-[#E2DDD3] bg-[#172B3A] p-4">
              <p className="text-[11px] font-medium text-[#C6C0B4]">Secondary Compact</p>
              <div className="mt-3 flex h-12 items-center">
                <BrandLogo
                  variant="secondary"
                  tone="dark"
                  respectPreviewWordmark={false}
                  imgClassName="h-10 w-auto"
                />
              </div>
              <p className="mt-3 truncate font-mono-tabular text-[11px] text-[#C6C0B4]">
                {config.brand.assets.secondaryLogoDark}
              </p>
            </div>

            <div className="border border-[#E2DDD3] bg-[#F6F4EF] p-4">
              <p className="text-[11px] font-medium text-[#5B6066]">Monogram &amp; Favicon</p>
              <div className="mt-3 flex h-12 items-center gap-3">
                <BrandLogo variant="monogram" tone="light" imgClassName="h-9 w-9" />
                <img
                  src={config.brand.assets.faviconSvg}
                  alt="VEYORA browser favicon"
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 object-contain"
                />
              </div>
              <p className="mt-3 truncate font-mono-tabular text-[11px] text-[#5B6066]">
                {config.brand.assets.faviconSvg}
              </p>
            </div>
          </div>

          <div className="grid gap-3 border-t border-[#E2DDD3] pt-4 text-xs sm:grid-cols-2">
            <div>
              <p className="text-[#5B6066]">Typography Families</p>
              <p className="mt-1 font-medium text-[#172B3A]">
                {config.theme.typography.displayFont} · {config.theme.typography.bodyFont} ·{' '}
                {config.theme.typography.monoFont}
              </p>
            </div>
            <div>
              <p className="text-[#5B6066]">Social Share Image (Open Graph)</p>
              <p className="mt-1 truncate font-mono-tabular text-[#172B3A]">
                {config.brand.assets.socialShareImage}
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handlePreviewBrowserIdentity}
          className="border border-[#E2DDD3] bg-white p-6 space-y-5 lg:col-span-5"
        >
          <div>
            <h2 className="text-base font-semibold text-[#172B3A]">
              Browser &amp; SEO Identity (Preview)
            </h2>
            <p className="mt-1 text-xs text-[#5B6066]">
              Updates <span className="font-mono-tabular">document.title</span> and{' '}
              <span className="font-mono-tabular">meta[name=&quot;theme-color&quot;]</span> in
              preview. Persist via Save to Firestore above.
            </p>
          </div>

          <div>
            <label
              htmlFor="cfg-browser-title"
              className="mb-1.5 block text-xs font-medium text-[#172B3A]"
            >
              Default Browser Title
            </label>
            <Input
              id="cfg-browser-title"
              value={browserTitle}
              onChange={(e) => setBrowserTitle(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="cfg-theme-color"
              className="mb-1.5 block text-xs font-medium text-[#172B3A]"
            >
              Browser Theme Color (Hex)
            </label>
            <div className="flex items-center gap-3">
              <Input
                id="cfg-theme-color"
                value={themeColor}
                onChange={(e) => setThemeColor(e.target.value)}
                className="font-mono-tabular"
              />
              <span
                aria-hidden="true"
                className="h-11 w-11 shrink-0 rounded-[2px] border border-[#CCC4B6]"
                style={{
                  backgroundColor: /^#[0-9A-Fa-f]{6}$/.test(themeColor) ? themeColor : '#172B3A',
                }}
              />
            </div>
          </div>

          <Button type="submit" variant="outline">
            Apply Browser Preview
          </Button>

          {browserFeedback && (
            <div
              role="status"
              className={`border px-4 py-3 text-xs leading-relaxed ${
                browserFeedback.kind === 'error'
                  ? 'border-[#8C2D2D] bg-[#F9EFEF] text-[#8C2D2D]'
                  : 'border-[#263D32] bg-[#EDF2EF] text-[#263D32]'
              }`}
            >
              {browserFeedback.message}
            </div>
          )}
        </form>
      </div>

      {/* Phase 03 Navigation, Mega Menu & Footer CMS Schema Controls */}
      <section className="border border-[#E2DDD3] bg-white p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#172B3A]">
              Navigation, Mega Menu &amp; Footer (Preview Before Saving)
            </h2>
            <p className="mt-1 text-xs text-[#5B6066]">
              Validated via <span className="font-mono-tabular">navigationConfigSchema</span> and
              persisted to <span className="font-mono-tabular">config/navigation</span> when saved.
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-[#8A6A3B]">
            {config.navigation.categoryNav.length} Mega Menu Categories ·{' '}
            {config.navigation.footerColumns.length} Footer Columns
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handlePreviewUtilityText} className="space-y-4 lg:col-span-6">
            <div>
              <label
                htmlFor="cfg-utility-announcement"
                className="mb-1.5 block text-xs font-medium text-[#172B3A]"
              >
                Header Utility Bar Announcement (Restrained Copy Only)
              </label>
              <Input
                id="cfg-utility-announcement"
                value={utilityText}
                onChange={(e) => setUtilityText(e.target.value)}
                maxLength={160}
              />
            </div>
            <Button type="submit" variant="outline" size="sm">
              Apply Announcement Preview
            </Button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-6">
            <button
              type="button"
              onClick={() =>
                updateNavigationSettings({
                  utilityBarVisible: !config.navigation.header.utilityBar.visible,
                })
              }
              className="flex min-h-[48px] items-center justify-between border border-[#E2DDD3] bg-[#F6F4EF] px-4 text-left text-xs cursor-pointer hover:border-[#172B3A]"
            >
              <span className="font-medium text-[#172B3A]">Utility Bar</span>
              <span className="font-mono-tabular text-[#5B6066]">
                {config.navigation.header.utilityBar.visible ? 'Visible' : 'Hidden'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                updateNavigationSettings({ sticky: !config.navigation.header.sticky })
              }
              className="flex min-h-[48px] items-center justify-between border border-[#E2DDD3] bg-[#F6F4EF] px-4 text-left text-xs cursor-pointer hover:border-[#172B3A]"
            >
              <span className="font-medium text-[#172B3A]">Sticky Header</span>
              <span className="font-mono-tabular text-[#5B6066]">
                {config.navigation.header.sticky ? 'Enabled' : 'Static'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                updateNavigationSettings({
                  logoVariant:
                    config.navigation.header.logoVariant === 'primary' ? 'secondary' : 'primary',
                })
              }
              className="flex min-h-[48px] items-center justify-between border border-[#E2DDD3] bg-[#F6F4EF] px-4 text-left text-xs cursor-pointer hover:border-[#172B3A]"
            >
              <span className="font-medium text-[#172B3A]">Header Logo Variant</span>
              <span className="font-mono-tabular text-[#5B6066]">
                {config.navigation.header.logoVariant}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                updateNavigationSettings({
                  showNewsletter: !config.navigation.footer.showNewsletter,
                })
              }
              className="flex min-h-[48px] items-center justify-between border border-[#E2DDD3] bg-[#F6F4EF] px-4 text-left text-xs cursor-pointer hover:border-[#172B3A]"
            >
              <span className="font-medium text-[#172B3A]">Footer Newsletter Block</span>
              <span className="font-mono-tabular text-[#5B6066]">
                {config.navigation.footer.showNewsletter ? 'Visible' : 'Hidden'}
              </span>
            </button>
          </div>
        </div>

        {navFeedback && (
          <div
            role="status"
            className={`border px-4 py-3 text-xs leading-relaxed ${
              navFeedback.kind === 'error'
                ? 'border-[#8C2D2D] bg-[#F9EFEF] text-[#8C2D2D]'
                : 'border-[#263D32] bg-[#EDF2EF] text-[#263D32]'
            }`}
          >
            {navFeedback.message}
          </div>
        )}
      </section>

      {showRawJson && (
        <section className="border border-[#E2DDD3] bg-[#172B3A] p-6 text-[#F6F4EF]">
          <p className="text-xs font-semibold text-[#B89563]">
            Live Validated StorefrontConfig Snapshot (JSON)
          </p>
          <pre className="mt-3 max-h-80 overflow-auto font-mono-tabular text-xs leading-relaxed text-[#E5E0D5]">
            {JSON.stringify(config, null, 2)}
          </pre>
        </section>
      )}

      {/* High-Thinking Advisor + Autonomous Deep Research */}
      <ArchitectureIntelligence />
    </div>
  );
}
