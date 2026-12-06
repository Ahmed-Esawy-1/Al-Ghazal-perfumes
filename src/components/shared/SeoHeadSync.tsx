import { useEffect } from 'react';
import { FaqItem, Perfume, StoreSettings } from '../../types/store';

interface SeoHeadSyncProps {
  settings: StoreSettings;
  perfumes: Perfume[];
  faqs?: FaqItem[];
  route: 'home' | 'dashboard' | 'auth';
}

function setMetaTag(selector: string, attribute: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function SeoHeadSync({ settings, perfumes, faqs = [], route }: SeoHeadSyncProps) {
  useEffect(() => {
    const isPrivateRoute = route === 'dashboard' || route === 'auth';
    const title =
      route === 'dashboard'
        ? `لوحة التحكم | ${settings.brandName}`
        : route === 'auth'
        ? `تسجيل الدخول | ${settings.brandName}`
        : settings.seoTitle;
    const description = settings.seoDescription;
    const origin = window.location.origin;
    const canonicalUrl = `${origin}${window.location.pathname}`;
    const rawShareImage =
      settings.heroImageUrl?.trim() || settings.logoUrl?.trim() || '/elghazal-logo.webp';
    const heroAbsUrl = rawShareImage.startsWith('http')
      ? rawShareImage
      : `${origin}${rawShareImage.startsWith('/') ? rawShareImage : `/${rawShareImage}`}`;

    document.title = title;
    setMetaTag('meta[name="description"]', 'name', 'description', description);
    if (settings.seoKeywords) {
      setMetaTag('meta[name="keywords"]', 'name', 'keywords', settings.seoKeywords);
    }
    setMetaTag(
      'meta[name="robots"]',
      'name',
      'robots',
      isPrivateRoute ? 'noindex, nofollow' : 'index, follow'
    );

    setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
    setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', settings.brandName);
    if (!heroAbsUrl.startsWith('data:')) {
      setMetaTag('meta[property="og:image"]', 'property', 'og:image', heroAbsUrl);
      setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', heroAbsUrl);
    }

    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);

    const existingGoogleVerify = document.head.querySelector<HTMLMetaElement>(
      'meta[name="google-site-verification"]'
    );
    const verifyCode = (settings.googleVerificationCode || '').trim();
    if (verifyCode && !isPrivateRoute) {
      setMetaTag(
        'meta[name="google-site-verification"]',
        'name',
        'google-site-verification',
        verifyCode
      );
    } else if (existingGoogleVerify) {
      existingGoogleVerify.remove();
    }

    let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    const jsonLdEl = document.getElementById('elghazal-jsonld');
    if (jsonLdEl && !isPrivateRoute) {
      const schemaGraph: Record<string, unknown>[] = [
        {
          '@type': 'Store',
          name: settings.brandName,
          description,
          url: origin,
          telephone: settings.phoneDisplay,
          email: settings.email,
          address: {
            '@type': 'PostalAddress',
            streetAddress: settings.address,
            addressLocality: 'القاهرة',
            addressCountry: 'EG',
          },
          hasOfferCatalog: {
            '@type': 'OfferCatalog',
            name: `تشكيلة عطور ${settings.brandName}`,
            itemListElement: perfumes.slice(0, 12).map((p, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              item: {
                '@type': 'Product',
                name: p.name,
                description: p.description,
                category: p.category,
                brand: {
                  '@type': 'Brand',
                  name: settings.brandName,
                },
                offers: {
                  '@type': 'Offer',
                  priceCurrency: 'EGP',
                  price: String(p.price),
                  availability: p.inStock
                    ? 'https://schema.org/InStock'
                    : 'https://schema.org/OutOfStock',
                },
              },
            })),
          },
        },
      ];

      const activeFaqs = faqs.filter((f) => f.isActive);
      if (activeFaqs.length > 0) {
        schemaGraph.push({
          '@type': 'FAQPage',
          mainEntity: activeFaqs.slice(0, 10).map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: f.answer,
            },
          })),
        });
      }

      jsonLdEl.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': schemaGraph,
      });
    }
  }, [settings, perfumes, faqs, route]);

  return null;
}
