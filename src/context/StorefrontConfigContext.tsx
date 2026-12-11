import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  defaultStorefrontConfig,
  storefrontConfigSchema,
  type StorefrontConfig,
} from '../config';
import {
  loadPublicStorefrontConfig,
  persistPublicStorefrontConfig,
} from '../services/firestoreConfigService';
import { useAuth } from './AuthContext';

export interface SaveConfigFeedback {
  kind: 'success' | 'error';
  message: string;
  savedAtIso?: string;
}

interface StorefrontConfigContextValue {
  config: StorefrontConfig;
  savedConfig: StorefrontConfig;
  isDirty: boolean;
  configSource: 'default-fallback' | 'firestore';
  loadedFirestoreDocs: Array<'storefront' | 'navigation' | 'seo'>;
  loadingConfig: boolean;
  loadError: string | null;
  loadWarnings: string[];
  savingConfig: boolean;
  saveFeedback: SaveConfigFeedback | null;
  updateBrandIdentity: (patch: { name?: string; tagline?: string; positioning?: string }) => {
    ok: boolean;
    error?: string;
  };
  updateBrowserIdentity: (patch: { title?: string; themeColor?: string; socialImage?: string }) => {
    ok: boolean;
    error?: string;
  };
  updateBrandAssets: (patch: Partial<StorefrontConfig['brand']['assets']>) => {
    ok: boolean;
    error?: string;
  };
  updateNavigationSettings: (patch: {
    sticky?: boolean;
    logoVariant?: 'primary' | 'secondary';
    utilityBarVisible?: boolean;
    announcementText?: string;
    showNewsletter?: boolean;
  }) => {
    ok: boolean;
    error?: string;
  };
  toggleHomepageSection: (sectionId: StorefrontConfig['homepage']['sections'][number]['id']) => void;
  moveHomepageSection: (
    sectionId: StorefrontConfig['homepage']['sections'][number]['id'],
    direction: 'up' | 'down',
  ) => void;
  persistConfigChanges: () => Promise<{ ok: boolean; error?: string }>;
  discardUnsavedChanges: () => void;
  resetConfigToDefaultsPreview: () => void;
  reloadConfigFromFirestore: () => Promise<void>;
  clearSaveFeedback: () => void;
}

const StorefrontConfigContext = createContext<StorefrontConfigContextValue | null>(null);

export function StorefrontConfigProvider({ children }: { children: React.ReactNode }) {
  const { verifiedSession, getFreshIdToken } = useAuth();

  const [savedConfig, setSavedConfig] = useState<StorefrontConfig>(defaultStorefrontConfig);
  const [config, setConfig] = useState<StorefrontConfig>(defaultStorefrontConfig);
  const [isDirty, setIsDirty] = useState(false);
  const [configSource, setConfigSource] = useState<'default-fallback' | 'firestore'>(
    'default-fallback',
  );
  const [loadedFirestoreDocs, setLoadedFirestoreDocs] = useState<
    Array<'storefront' | 'navigation' | 'seo'>
  >([]);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadWarnings, setLoadWarnings] = useState<string[]>([]);
  const [savingConfig, setSavingConfig] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<SaveConfigFeedback | null>(null);

  const reloadConfigFromFirestore = useCallback(async () => {
    setLoadingConfig(true);
    setLoadError(null);
    try {
      const result = await loadPublicStorefrontConfig();
      setSavedConfig(result.config);
      setConfig(result.config);
      setIsDirty(false);
      setConfigSource(result.source);
      setLoadedFirestoreDocs(result.loadedDocs);
      setLoadWarnings(result.warnings);
    } catch (err) {
      let readable = 'Unable to read storefront configuration from Firestore; rendering Phase 01–03 defaults.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          if (parsed.error) {
            readable = `Firestore config load error (${parsed.error}). Rendering Phase 01–03 defaults without overwriting database.`;
          }
        } catch {
          readable = err.message;
        }
      }
      setLoadError(readable);
      // Preserve defaults safely without overwriting database
      setConfigSource('default-fallback');
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  // Load persisted public configuration once on application start
  useEffect(() => {
    void reloadConfigFromFirestore();
  }, [reloadConfigFromFirestore]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--veyora-primary', config.theme.palette.deepNavy);
    root.style.setProperty('--veyora-surface-canvas', config.theme.palette.warmIvory);
    root.style.setProperty('--veyora-accent-champagne', config.theme.palette.champagne);
    root.style.setProperty('--veyora-accent-forest', config.theme.palette.forestGreen);

    const sem = config.theme.semanticColors;
    root.style.setProperty('--veyora-bg', sem.background);
    root.style.setProperty('--veyora-surface', sem.surface);
    root.style.setProperty('--veyora-surface-muted', sem.surfaceMuted);
    root.style.setProperty('--veyora-text-primary', sem.primaryText);
    root.style.setProperty('--veyora-text-secondary-accessible', sem.secondaryText);
    root.style.setProperty('--veyora-action-primary', sem.primaryAction);
    root.style.setProperty('--veyora-action-primary-hover', sem.primaryActionHover);
    root.style.setProperty('--veyora-action-secondary', sem.secondaryAction);
    root.style.setProperty('--veyora-action-secondary-hover', sem.secondaryActionHover);
    root.style.setProperty('--veyora-border-hairline', sem.borderSubtle);
    root.style.setProperty('--veyora-border-strong', sem.borderStrong);
    root.style.setProperty('--veyora-success', sem.success);
    root.style.setProperty('--veyora-success-bg', sem.successSurface);
    root.style.setProperty('--veyora-warning', sem.warning);
    root.style.setProperty('--veyora-warning-bg', sem.warningSurface);
    root.style.setProperty('--veyora-error', sem.error);
    root.style.setProperty('--veyora-error-bg', sem.errorSurface);
    root.style.setProperty('--veyora-disabled-bg', sem.disabledSurface);
    root.style.setProperty('--veyora-disabled-text', sem.disabledText);
  }, [config.theme]);

  useEffect(() => {
    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.content = config.brand.browserIdentity.themeColor;
    }

    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink) {
      iconLink.href = config.brand.assets.faviconSvg;
    }
  }, [config.brand.browserIdentity.themeColor, config.brand.assets.faviconSvg]);

  const persistConfigChanges = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!verifiedSession || !verifiedSession.canWriteConfig) {
      const error =
        'Only verified administrators or editors with Firebase Custom Claims can persist storefront configuration to Firestore.';
      setSaveFeedback({ kind: 'error', message: error });
      return { ok: false, error };
    }

    const parsed = storefrontConfigSchema.safeParse(config);
    if (!parsed.success) {
      const error = parsed.error.issues[0]?.message ?? 'Configuration failed Zod schema validation.';
      setSaveFeedback({ kind: 'error', message: error });
      return { ok: false, error };
    }

    setSavingConfig(true);
    setSaveFeedback(null);

    try {
      const idToken = await getFreshIdToken(false);
      if (!idToken) {
        throw new Error('Authentication session expired. Please sign in again.');
      }

      const result = await persistPublicStorefrontConfig({
        config: parsed.data,
        idToken,
        actorUid: verifiedSession.uid,
        actorRole: verifiedSession.role,
      });

      // Only update persisted baseline after Firestore confirms the commit
      setSavedConfig(result.savedConfig);
      setConfig(result.savedConfig);
      setIsDirty(false);
      setConfigSource('firestore');
      setLoadedFirestoreDocs(['storefront', 'navigation', 'seo']);
      setSaveFeedback({
        kind: 'success',
        message:
          'Configuration confirmed and persisted to Firestore (config/storefront, config/navigation, config/seo).',
        savedAtIso: result.savedAtIso,
      });

      return { ok: true };
    } catch (err) {
      let readable = 'Firestore rejected the configuration write.';
      if (err instanceof Error) {
        try {
          const parsedErr = JSON.parse(err.message) as { error?: string };
          readable = parsedErr.error
            ? `Firestore write denied: ${parsedErr.error}`
            : err.message;
        } catch {
          readable = err.message;
        }
      }
      setSaveFeedback({ kind: 'error', message: readable });
      return { ok: false, error: readable };
    } finally {
      setSavingConfig(false);
    }
  }, [config, verifiedSession, getFreshIdToken]);

  const discardUnsavedChanges = useCallback(() => {
    setConfig(savedConfig);
    setIsDirty(false);
    setSaveFeedback(null);
  }, [savedConfig]);

  const resetConfigToDefaultsPreview = useCallback(() => {
    setConfig(defaultStorefrontConfig);
    setIsDirty(JSON.stringify(defaultStorefrontConfig) !== JSON.stringify(savedConfig));
    setSaveFeedback(null);
  }, [savedConfig]);

  const value = useMemo<StorefrontConfigContextValue>(
    () => ({
      config,
      savedConfig,
      isDirty,
      configSource,
      loadedFirestoreDocs,
      loadingConfig,
      loadError,
      loadWarnings,
      savingConfig,
      saveFeedback,
      updateBrandIdentity: (patch) => {
        const candidate: StorefrontConfig = {
          ...config,
          brand: {
            ...config.brand,
            ...patch,
            logoText: patch.name ?? config.brand.logoText,
          },
          homepage: {
            ...config.homepage,
            hero: {
              ...config.homepage.hero,
              headline: patch.tagline ?? config.homepage.hero.headline,
            },
          },
        };

        const parsed = storefrontConfigSchema.safeParse(candidate);
        if (!parsed.success) {
          return {
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Configuration validation failed.',
          };
        }

        setConfig(parsed.data);
        setIsDirty(true);
        setSaveFeedback(null);
        return { ok: true };
      },
      updateBrowserIdentity: (patch) => {
        const candidate: StorefrontConfig = {
          ...config,
          brand: {
            ...config.brand,
            browserIdentity: {
              ...config.brand.browserIdentity,
              ...(patch.title !== undefined ? { title: patch.title } : {}),
              ...(patch.themeColor !== undefined ? { themeColor: patch.themeColor } : {}),
            },
            assets: {
              ...config.brand.assets,
              ...(patch.socialImage !== undefined ? { socialShareImage: patch.socialImage } : {}),
            },
          },
          seo: {
            ...config.seo,
            ...(patch.title !== undefined ? { defaultTitle: patch.title } : {}),
            ...(patch.socialImage !== undefined ? { socialImage: patch.socialImage } : {}),
          },
        };

        const parsed = storefrontConfigSchema.safeParse(candidate);
        if (!parsed.success) {
          return {
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Browser identity validation failed.',
          };
        }

        setConfig(parsed.data);
        setIsDirty(true);
        setSaveFeedback(null);
        return { ok: true };
      },
      updateBrandAssets: (patch) => {
        const candidate: StorefrontConfig = {
          ...config,
          brand: {
            ...config.brand,
            faviconPath: patch.faviconSvg ?? config.brand.faviconPath,
            assets: {
              ...config.brand.assets,
              ...patch,
            },
          },
        };

        const parsed = storefrontConfigSchema.safeParse(candidate);
        if (!parsed.success) {
          return {
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Brand asset path validation failed.',
          };
        }

        setConfig(parsed.data);
        setIsDirty(true);
        setSaveFeedback(null);
        return { ok: true };
      },
      updateNavigationSettings: (patch) => {
        const candidate: StorefrontConfig = {
          ...config,
          navigation: {
            ...config.navigation,
            header: {
              ...config.navigation.header,
              ...(patch.sticky !== undefined ? { sticky: patch.sticky } : {}),
              ...(patch.logoVariant !== undefined ? { logoVariant: patch.logoVariant } : {}),
              utilityBar: {
                ...config.navigation.header.utilityBar,
                ...(patch.utilityBarVisible !== undefined
                  ? { visible: patch.utilityBarVisible }
                  : {}),
                ...(patch.announcementText !== undefined
                  ? { announcementText: patch.announcementText }
                  : {}),
              },
            },
            footer: {
              ...config.navigation.footer,
              ...(patch.showNewsletter !== undefined
                ? { showNewsletter: patch.showNewsletter }
                : {}),
            },
          },
        };

        const parsed = storefrontConfigSchema.safeParse(candidate);
        if (!parsed.success) {
          return {
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Navigation configuration validation failed.',
          };
        }

        setConfig(parsed.data);
        setIsDirty(true);
        setSaveFeedback(null);
        return { ok: true };
      },
      toggleHomepageSection: (sectionId) => {
        setConfig((prev) => ({
          ...prev,
          homepage: {
            ...prev.homepage,
            sections: prev.homepage.sections.map((section) =>
              section.id === sectionId
                ? { ...section, visible: !section.visible }
                : section,
            ),
          },
        }));
        setIsDirty(true);
        setSaveFeedback(null);
      },
      moveHomepageSection: (sectionId, direction) => {
        setConfig((prev) => {
          const ordered = [...prev.homepage.sections].sort((a, b) => a.order - b.order);
          const idx = ordered.findIndex((s) => s.id === sectionId);
          if (idx === -1) return prev;
          const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= ordered.length) return prev;
          const [item] = ordered.splice(idx, 1);
          ordered.splice(targetIdx, 0, item);
          const reindexed = ordered.map((section, position) => ({
            ...section,
            order: position + 1,
          }));
          return {
            ...prev,
            homepage: {
              ...prev.homepage,
              sections: reindexed,
            },
          };
        });
        setIsDirty(true);
        setSaveFeedback(null);
      },
      persistConfigChanges,
      discardUnsavedChanges,
      resetConfigToDefaultsPreview,
      reloadConfigFromFirestore,
      clearSaveFeedback: () => setSaveFeedback(null),
    }),
    [
      config,
      savedConfig,
      isDirty,
      configSource,
      loadedFirestoreDocs,
      loadingConfig,
      loadError,
      loadWarnings,
      savingConfig,
      saveFeedback,
      persistConfigChanges,
      discardUnsavedChanges,
      resetConfigToDefaultsPreview,
      reloadConfigFromFirestore,
    ],
  );

  return (
    <StorefrontConfigContext.Provider value={value}>
      {children}
    </StorefrontConfigContext.Provider>
  );
}

export function useStorefrontConfig(): StorefrontConfigContextValue {
  const ctx = useContext(StorefrontConfigContext);
  if (!ctx) {
    throw new Error('useStorefrontConfig must be used inside StorefrontConfigProvider');
  }
  return ctx;
}
