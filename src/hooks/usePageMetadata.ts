import { useEffect } from 'react';

const SITE_NAME = 'Onoja Monday Ojonugba | Software Engineer';

function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);

  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }

  element.content = content;
}

export function usePageMetadata(title: string, description: string) {
  useEffect(() => {
    const pageTitle = title === SITE_NAME ? title : `${title} | Onoja Monday Ojonugba`;
    const pageUrl = `${window.location.origin}${window.location.pathname}`;
    const imageUrl = `${window.location.origin}/og-cover.svg`;

    document.title = pageTitle;
    setMeta('name', 'description', description);
    setMeta('property', 'og:type', 'website');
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
