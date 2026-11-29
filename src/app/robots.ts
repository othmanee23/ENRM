import type { MetadataRoute } from 'next';
import { getSiteUrl } from '../lib/seo';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  const catalogueFilterParams = [
    'search',
    'q',
    'category',
    'brand',
    'marque',
    'range',
    'viscosity',
    'viscosite',
    'volume',
    'sort',
  ].map((parameter) => `/catalogue?*${parameter}=`);

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', ...catalogueFilterParams],
      },
    ],
    sitemap: new URL('/sitemap.xml', siteUrl).href,
    host: new URL(siteUrl).origin,
  };
}
