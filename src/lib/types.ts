export type ServiceType = 'website' | 'app' | 'meta_ads' | 'social_media';

export const SERVICES: { value: ServiceType; label: string }[] = [
  { value: 'website', label: 'Website Design' },
  { value: 'app', label: 'App Design' },
  { value: 'meta_ads', label: 'Meta Ads' },
  { value: 'social_media', label: 'Social Media Marketing' },
];

export function serviceLabel(s: ServiceType | string): string {
  return SERVICES.find((x) => x.value === s)?.label ?? String(s);
}

export const CATEGORIES = [
  'Restaurants',
  'Dental Clinics',
  'Hospitals',
  'Gyms',
  'Real Estate',
  'Hotels',
  'Salons',
  'Coaching Institutes',
  'Retail Stores',
  'Startups',
  'Other businesses',
] as const;

export type LeadStatus =
  | 'New'
  | 'Qualified'
  | 'Message Drafted'
  | 'Contacted'
  | 'Interested'
  | 'Not Interested'
  | 'Follow-up'
  | 'Converted';

export const STATUSES: LeadStatus[] = [
  'New',
  'Qualified',
  'Message Drafted',
  'Contacted',
  'Interested',
  'Not Interested',
  'Follow-up',
  'Converted',
];

export type ContactMethod = 'phone' | 'whatsapp' | 'email' | 'instagram';

export interface Evidence {
  label: string;
  source: string;
}

export interface Lead {
  id: string;
  business_name: string;
  category: string;
  city: string;
  address: string;
  website: string;
  phone: string;
  email: string;
  instagram: string;
  google_maps_url: string;
  rating: number | null;
  review_count: number | null;
  area: string;
  opening_hours: string;
  source: string;
  service_opportunity: ServiceType;
  lead_score: number;
  evidence: Evidence[];
  status: LeadStatus;
  contacted_date: string | null;
  followup_date: string | null;
  opt_in_status: 'unknown' | 'opt-in' | 'opt-out';
  reply_note: string;
  saved_message: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export function makeLead(partial: Partial<Lead> & { business_name: string }): Lead {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    business_name: partial.business_name,
    category: partial.category ?? 'Other businesses',
    city: partial.city ?? '',
    address: partial.address ?? '',
    website: partial.website ?? '',
    phone: partial.phone ?? '',
    email: partial.email ?? '',
    instagram: partial.instagram ?? '',
    google_maps_url: partial.google_maps_url ?? '',
    rating: partial.rating ?? null,
    review_count: partial.review_count ?? null,
    area: partial.area ?? '',
    opening_hours: partial.opening_hours ?? '',
    source: partial.source ?? 'Manual Entry',
    service_opportunity: partial.service_opportunity ?? 'website',
    lead_score: partial.lead_score ?? 0,
    evidence: partial.evidence ?? [],
    status: partial.status ?? 'New',
    contacted_date: partial.contacted_date ?? null,
    followup_date: partial.followup_date ?? null,
    opt_in_status: partial.opt_in_status ?? 'unknown',
    reply_note: partial.reply_note ?? '',
    saved_message: partial.saved_message ?? '',
    notes: partial.notes ?? '',
    created_at: partial.created_at ?? now,
    updated_at: partial.updated_at ?? now,
  };
}

export interface Settings {
  target_city: string;
  target_country: string;
  preferred_categories: string[];
  preferred_services: ServiceType[];
  daily_lead_target: number;
  default_import_source: string;
  google_places_api_connected: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  target_city: 'Pune',
  target_country: 'India',
  preferred_categories: [...CATEGORIES],
  preferred_services: ['website', 'app', 'meta_ads', 'social_media'],
  daily_lead_target: 10,
  default_import_source: 'CSV Import',
  google_places_api_connected: false,
};
