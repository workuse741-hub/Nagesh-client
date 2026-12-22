import type { Evidence, Lead } from './types';

export interface ScoreResult {
  score: number;
  service: 'website' | 'app' | 'meta_ads' | 'social_media';
  reasons: string[];
  evidence: Evidence[];
}

const STALE_HINTS = [
  'wordpress',
  'wix',
  'weebly',
  'blogspot',
  'tk',
  '.in/201',
  '2015',
  '2016',
  '2017',
  '2018',
  '2019',
  '/20',
  'index.html',
  'godaddy',
  'webnode',
  'jimdo',
];

function bestService(matched: Record<string, number>): 'website' | 'app' | 'meta_ads' | 'social_media' {
  const entries = Object.entries(matched).filter(([, v]) => v > 0);
  if (entries.length === 0) return 'website';
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0] as 'website' | 'app' | 'meta_ads' | 'social_media';
}

/**
 * Automated (rule-based, NOT AI) lead scoring.
 * Points are awarded only for verifiable signals present in the record.
 */
export function scoreLead(input: {
  business_name: string;
  category: string;
  website: string;
  phone: string;
  email: string;
  instagram: string;
  google_maps_url: string;
  rating: number | null;
  review_count: number | null;
}): ScoreResult {
  const reasons: string[] = [];
  const evidence: Evidence[] = [];
  const matched: Record<string, number> = { website: 0, app: 0, meta_ads: 0, social_media: 0 };

  const hasWebsite = input.website.trim().length > 0;

  // --- Website Design signals ---
  if (!hasWebsite) {
    matched.website += 30;
    reasons.push('No website on record — strong website design opportunity.');
    evidence.push({ label: 'No website listed in business record', source: 'Business record (manual/imported data)' });
  } else if (STALE_HINTS.some((h) => input.website.toLowerCase().includes(h))) {
    matched.website += 20;
    reasons.push('Website URL suggests an outdated or template platform — modernization opportunity.');
    evidence.push({ label: `Website URL pattern: ${input.website}`, source: 'Website field of business record' });
  }

  // --- Social Media signals ---
  if (!input.instagram.trim()) {
    matched.social_media += 18;
    reasons.push('No Instagram/social profile on record — weak public social presence.');
    evidence.push({ label: 'No social media profile recorded', source: 'Business record' });
  }

  // --- Contact reachability (all services benefit) ---
  if (input.phone.trim()) {
    const pts = 8;
    matched.website += pts;
    matched.social_media += pts;
    reasons.push('Public phone number available — easy to contact.');
    evidence.push({ label: 'Phone number on record', source: 'Public business listing' });
  }
  if (input.email.trim()) {
    matched.meta_ads += 6;
    matched.website += 4;
    reasons.push('Email address available — professional outreach possible.');
    evidence.push({ label: 'Email on record', source: 'Business record' });
  }

  // --- Popularity signals (all services) ---
  if (input.review_count != null && input.review_count >= 20) {
    matched.meta_ads += 8;
    matched.social_media += 5;
    matched.app += 4;
    reasons.push(`${input.review_count} reviews — established demand and online demand capture.`);
    evidence.push({ label: `${input.review_count} public reviews`, source: input.google_maps_url ? 'Google Maps listing' : 'Imported rating data' });
  }

  // --- Category-based service fit (documented rules, not guesses) ---
  const cat = input.category.toLowerCase();
  if (cat === 'startups') {
    matched.app += 18;
    reasons.push('Startups often need digital products — app design fit.');
    evidence.push({ label: 'Category: Startups', source: 'Business category' });
  }
  if (cat === 'restaurants' || cat === 'hotels') {
    matched.app += 8;
    matched.meta_ads += 6;
    reasons.push('Restaurants/hotels commonly run local promotions — Meta Ads and app fit.');
    evidence.push({ label: `Category: ${input.category}`, source: 'Business category' });
  }
  if (cat === 'gyms' || cat === 'salons' || cat === 'coaching institutes') {
    matched.social_media += 8;
    matched.meta_ads += 6;
    reasons.push('Gyms, salons and coaching institutes rely on social content and local ads.');
    evidence.push({ label: `Category: ${input.category}`, source: 'Business category' });
  }
  if (cat === 'real estate') {
    matched.meta_ads += 8;
    matched.app += 6;
    reasons.push('Real estate typically advertises listings — Meta Ads and app/portal fit.');
    evidence.push({ label: `Category: ${input.category}`, source: 'Business category' });
  }

  // --- Reachability bonus: only qualify if we can actually contact them ---
  if (input.google_maps_url.trim()) {
    matched.meta_ads += 3;
    matched.social_media += 3;
  }
  const reachable = input.phone.trim() || input.email.trim() || input.instagram.trim();
  if (!reachable) {
    reasons.push('No contact channel recorded yet — find contact details before outreach.');
  }

  const service = bestService(matched);

  let score = 0;
  if (service === 'website') score = matched.website;
  else if (service === 'app') score = matched.app;
  else if (service === 'meta_ads') score = matched.meta_ads;
  else if (service === 'social_media') score = matched.social_media;
  // Small cross-service boost capped so single-service misses still rank sensibly
  const total = Object.values(matched).reduce((a, b) => a + b, 0);
  score = Math.round(score * 0.7 + total * 0.15);
  if (!reachable) score = Math.min(score, 55);
  score = Math.max(0, Math.min(100, score));

  if (reasons.length === 0) {
    reasons.push('No strong opportunity signals found in available data.');
  }

  return { score, service, reasons, evidence };
}

export function rescoreLead(lead: Lead): ScoreResult {
  return scoreLead({
    business_name: lead.business_name,
    category: lead.category,
    website: lead.website,
    phone: lead.phone,
    email: lead.email,
    instagram: lead.instagram,
    google_maps_url: lead.google_maps_url,
    rating: lead.rating,
    review_count: lead.review_count,
  });
}
