import { useEffect } from 'react';

interface PageSeoOptions {
  title: string;
  description?: string;
  canonicalPath?: string;
}

export function usePageSeo({ title, description, canonicalPath }: PageSeoOptions): void {
  useEffect(() => {
    if (title) {
      document.title = title;
    }

    if (description) {
      let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'description';
        document.head.appendChild(meta);
      }
      meta.content = description;
    }

    if (canonicalPath && typeof window !== 'undefined') {
      const canonicalUrl = `${window.location.origin}${canonicalPath}`;
      let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = canonicalUrl;
    }
  }, [title, description, canonicalPath]);
}
