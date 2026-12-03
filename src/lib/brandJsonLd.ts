// schema.org Organization markup of a brand page. foundingDate and dissolutionDate are Organization properties
// (schema.org Brand has neither), so a brand is marked up as the Organization behind it.
// The dates are the brand's launched and ended as the data states them, in ISO 8601 at the precision given ("2017",
// "2024-08", "2016-06-13"); a date with a doubt note is left out, and ended only counts for a brand that is gone.

export interface BrandDates {
  name: string;
  legal_name?: string;
  website?: string;
  // set when the website's domain is no longer the maker's: the site is then not the organisation's url
  website_archive?: string;
  status: string;
  launched?: string;
  launched_doubt?: string;
  ended?: string;
  ended_doubt?: string;
}

const ISO_DATE = /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;

function isoDate(brand: BrandDates, field: 'launched' | 'ended', value: string): string {
  if (!ISO_DATE.test(value)) throw new Error(`brand ${brand.name}: ${field} "${value}" is not an ISO 8601 date (YYYY, YYYY-MM or YYYY-MM-DD)`);
  return value;
}

// page: the absolute URL of the brand page; sameAs: other pages about the brand (its Wikipedia article)
export function brandJsonLd(brand: BrandDates, page: string, sameAs: string[] = []) {
  const founded = brand.launched && !brand.launched_doubt ? isoDate(brand, 'launched', brand.launched) : undefined;
  const dissolved = brand.status === 'gone' && brand.ended && !brand.ended_doubt ? isoDate(brand, 'ended', brand.ended) : undefined;
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${page}#organization`,
    name: brand.name.trim(),
    ...(brand.legal_name ? { legalName: brand.legal_name } : {}),
    ...(brand.website && !brand.website_archive ? { url: brand.website } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(founded ? { foundingDate: founded } : {}),
    ...(dissolved ? { dissolutionDate: dissolved } : {}),
  };
}
