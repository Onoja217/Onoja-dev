import { useEffect } from 'react';

const SITE_NAME = 'Onoja Monday Ojonugba | Software Engineer';
const SITE_ORIGIN = 'https://onoja.is-a.dev';

function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);

  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }

  element.content = content;
}

function setCanonical(url: string) {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!element) {
    element = document.createElement('link');
    element.rel = 'canonical';
    document.head.appendChild(element);
  }
  element.href = url;
}

export function usePageMetadata(title: string, description: string) {
  useEffect(() => {
    const pageTitle = title === SITE_NAME ? title : `${title} | Onoja Monday Ojonugba`;
    const path = window.location.pathname === '/' ? '/' : window.location.pathname.replace(/\/$/, '');
    const pageUrl = `${SITE_ORIGIN}${path}`;
    const imageUrl = `${SITE_ORIGIN}/og-cover.svg`;

    document.title = pageTitle;
    setCanonical(pageUrl);
    setMeta('name', 'description', description);
    setMeta('property', 'og:type', path.startsWith('/projects/') ? 'article' : 'website');
    setMeta('property', 'og:title', pageTitle);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:url', pageUrl);
    setMeta('property', 'og:image', imageUrl);
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', pageTitle);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', imageUrl);
  }, [title, description]);
}
