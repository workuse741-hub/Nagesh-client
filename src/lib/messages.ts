import type { Lead, ServiceType } from './types';

export interface GeneratedMessage {
  subject: string;
  body: string;
}

const OPENERS: Record<ServiceType, string> = {
  website:
    'I noticed your business does not have a website yet (or has an older one), which means customers searching online may not be finding you easily.',
  app:
    'I noticed your business is growing and thought a simple mobile app could make it easier for your customers to reach you.',
  meta_ads:
    'I noticed your business has a strong local reputation, and with a small Meta (Facebook/Instagram) ad budget you could be reaching many more nearby customers.',
  social_media:
    'I noticed your business is not very active on social media right now, which is where many customers first discover local businesses.',
};

/**
 * Rule-based template personalization. This is NOT AI — it fills an editable
 * template with real fields from the lead record.
 */
export function generateMessage(lead: Lead, service: ServiceType, senderName: string): GeneratedMessage {
  const name = lead.business_name.trim() || 'there';
  const city = lead.city.trim() || 'your area';
  const serviceNames: Record<ServiceType, string> = {
    website: 'website design',
    app: 'app design',
    meta_ads: 'Meta ads management',
    social_media: 'social media marketing',
  };

  const evidenceLine =
    lead.evidence.length > 0
      ? lead.evidence[0].label
      : 'a few things I noticed about your online presence';

  const body = [
    `Hello ${name} team,`,
    '',
    `My name is ${senderName || '[Your Name]'} and I help local businesses in ${city} grow online.`,
    '',
    `${OPENERS[service]}`,
    '',
    `What I noticed: ${evidenceLine}.`,
    '',
    `I offer ${serviceNames[service]} for businesses like yours and thought it could bring in more customers.`,
    '',
    'Would you be open to a quick 10-minute chat this week? I am happy to share 2-3 specific ideas, free of charge, with no obligation.',
    '',
    `Thank you,\n${senderName || '[Your Name]'}`,
  ].join('\n');

  return { subject: `${serviceNames[service]} idea for ${name}`, body };
}

export function whatsappLink(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '');
  const text = encodeURIComponent(message);
  if (digits.length === 0) return `https://wa.me/?text=${text}`;
  return `https://wa.me/${digits}?text=${text}`;
}

export function mapsSearchUrl(name: string, category: string, city: string, area: string): string {
  const q = [name, category, area, city].filter((p) => p && p.trim().length > 0).join(' ');
  return `https://www.google.com/maps/search/${encodeURIComponent(q)}`;
}

export function mapsCategorySearchUrl(category: string, city: string, area: string): string {
  return mapsSearchUrl('', category, city, area);
}
