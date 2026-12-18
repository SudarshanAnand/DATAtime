import type { Metadata } from 'next';

export const SITE_URL = 'https://app.datatime.workers.dev';
export const REPO_URL = 'https://github.com/SudarshanAnand/DATAtime';
export const SITE_NAME = 'DATAtime';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.webp`;

export function buildPageMetadata({
  title,
  description,
  path,
  noindex = false,
}: {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
}): Metadata {
  const normalized = path === '/' ? '/' : `${path.replace(/\/+$/, '')}/`;
  const canonicalUrl = `${SITE_URL}${normalized}`;
  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      types: {
        'text/markdown': `${SITE_URL}/llms.txt`,
      },
    },
    robots: noindex
      ? { index: false, follow: false, nocache: true }
      : { index: true, follow: true, googleBot: { index: true, follow: true } },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: 'en_US',
      url: canonicalUrl,
      title,
      description,
      images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: `${SITE_NAME} analytics dashboard` }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export function buildRootJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/icon.svg`,
        },
        sameAs: [REPO_URL],
        description:
          'BITS Pilani BSc Computer Science & AI capstone analytics platform for Meta Ads, Instagram Organic, and Hotmart sales.',
        parentOrganization: {
          '@type': 'CollegeOrUniversity',
          name: 'Birla Institute of Technology and Science, Pilani',
        },
      },
      {
        '@type': 'Person',
        '@id': `${SITE_URL}/#author-sudarshan`,
        name: 'Sudarshan',
        jobTitle: 'Frontend, AI & Architecture Lead',
        affiliation: { '@type': 'CollegeOrUniversity', name: 'BITS Pilani' },
      },
      {
        '@type': 'Person',
        '@id': `${SITE_URL}/#author-victor`,
        name: 'Victor Goncalves De Antoni',
        jobTitle: 'Data & Pipeline Lead',
        affiliation: { '@type': 'CollegeOrUniversity', name: 'BITS Pilani' },
      },
      {
        '@type': 'Person',
        '@id': `${SITE_URL}/#author-sruti`,
        name: 'Sruti Ranjan Samanta Roy',
        jobTitle: 'Backend & QA Lead',
        affiliation: { '@type': 'CollegeOrUniversity', name: 'BITS Pilani' },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: `${SITE_NAME} Analytics`,
        inLanguage: 'en',
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': ['SoftwareApplication', 'SoftwareSourceCode'],
        '@id': `${SITE_URL}/#app`,
        name: SITE_NAME,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        url: `${SITE_URL}/`,
        softwareVersion: '2.2.0',
        license: 'https://opensource.org/licenses/MIT',
        codeRepository: REPO_URL,
        description:
          'Privacy-first omnichannel marketing and settlement analytics workspace with MapLibre GL geography, pure-Python explainable ML, SQL lineage inspection, and zero paid external AI APIs.',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        author: [
          { '@id': `${SITE_URL}/#author-sudarshan` },
          { '@id': `${SITE_URL}/#author-victor` },
          { '@id': `${SITE_URL}/#author-sruti` },
        ],
        featureList: [
          'Separated BRL and USD settlement tracking with currency isolation',
          'MapLibre GL JS Positron vector geography map with IBGE city coordinates',
          'Pure-Python Holt forecast, K-Means PCA, Adstock Ridge, and MAD anomaly detection',
          'Chi-square product-region affinity matrix and IBGE 2022 per-capita index',
          'Raw vs cleaned geography audit with k>=5 neighborhood privacy suppression',
          'Grounded Okapi BM25 analyst and 5 read-only MCP inspection tools',
        ],
      },
      {
        '@type': 'Dataset',
        '@id': `${SITE_URL}/#dataset`,
        name: 'DATAtime 2025 Anonymized Marketing and Settlement Aggregates',
        description:
          'Zero-PII anonymized aggregates combining 83,959 Meta Ads rows, 365 Instagram organic days, and 9,892 Hotmart sales transactions (19 zero-PII columns; rare neighborhoods under 5 orders suppressed).',
        temporalCoverage: '2025-01-01/2025-12-31',
        spatialCoverage: 'Brazil and 14 international markets',
        isAccessibleForFree: true,
        license: 'https://opensource.org/licenses/MIT',
        creator: { '@id': `${SITE_URL}/#organization` },
      },
    ],
  };
}

export function buildBreadcrumbJsonLd(pageName: string, path: string) {
  const normalized = path === '/' ? '/' : `${path.replace(/\/+$/, '')}/`;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Overview',
        item: `${SITE_URL}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: pageName,
        item: `${SITE_URL}${normalized}`,
      },
    ],
  };
}
