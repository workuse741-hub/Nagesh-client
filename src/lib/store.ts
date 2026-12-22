import type { Lead, Settings } from './types';
import { DEFAULT_SETTINGS, makeLead } from './types';
import { useStoredState } from './storage';
import { rescoreLead } from './scoring';
import { scoreLead } from './scoring';

export function useLeads() {
  const [leads, setLeads] = useStoredState<Lead[]>('leads', []);

  const addLead = (partial: Partial<Lead> & { business_name: string }): { ok: boolean; error?: string; lead?: Lead } => {
    const duplicate = leads.find(
      (l) =>
        l.business_name.trim().toLowerCase() === partial.business_name.trim().toLowerCase() &&
        l.city.trim().toLowerCase() === (partial.city ?? '').trim().toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: `A lead named "${duplicate.business_name}" already exists in ${duplicate.city || 'this city'}.` };
    }
    const scored = scoreLead({
      business_name: partial.business_name ?? '',
      category: partial.category ?? 'Other businesses',
      website: partial.website ?? '',
      phone: partial.phone ?? '',
      email: partial.email ?? '',
      instagram: partial.instagram ?? '',
      google_maps_url: partial.google_maps_url ?? '',
      rating: partial.rating ?? null,
      review_count: partial.review_count ?? null,
    });
    const lead = makeLead({
      ...partial,
      service_opportunity: partial.service_opportunity ?? scored.service,
      lead_score: scored.score,
      evidence: partial.evidence && partial.evidence.length > 0 ? partial.evidence : scored.evidence,
    });
    setLeads((prev) => [lead, ...prev]);
    return { ok: true, lead };
  };

  const updateLead = (id: string, changes: Partial<Lead>) => {
    setLeads((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const merged = { ...l, ...changes, updated_at: new Date().toISOString() };
        const fieldSignalsChanged =
          changes.website !== undefined ||
          changes.phone !== undefined ||
          changes.email !== undefined ||
          changes.instagram !== undefined ||
          changes.category !== undefined ||
          changes.google_maps_url !== undefined ||
          changes.review_count !== undefined;
        if (fieldSignalsChanged && changes.lead_score === undefined) {
          const re = rescoreLead(merged);
          merged.lead_score = re.score;
          merged.service_opportunity = re.service;
          merged.evidence = re.evidence;
        }
        return merged;
      })
    );
  };

  const deleteLead = (id: string) => {
    setLeads((prev) => prev.filter((l) => l.id !== id));
  };

  const bulkAddLeads = (
    rows: (Partial<Lead> & { business_name: string })[]
  ): { added: number; duplicates: string[]; errors: string[] } => {
    const duplicates: string[] = [];
    const errors: string[] = [];
    const existing = new Map(leads.map((l) => [l.business_name.trim().toLowerCase() + '|' + l.city.trim().toLowerCase(), true]));
    const fresh: Lead[] = [];
    for (const row of rows) {
      const key = row.business_name.trim().toLowerCase() + '|' + (row.city ?? '').trim().toLowerCase();
      if (existing.has(key)) {
        duplicates.push(row.business_name);
        continue;
      }
      const scored = scoreLead({
        business_name: row.business_name,
        category: row.category ?? 'Other businesses',
        website: row.website ?? '',
        phone: row.phone ?? '',
        email: row.email ?? '',
        instagram: row.instagram ?? '',
        google_maps_url: row.google_maps_url ?? '',
        rating: row.rating ?? null,
        review_count: row.review_count ?? null,
      });
      const lead = makeLead({
        ...row,
        service_opportunity: row.service_opportunity ?? scored.service,
        lead_score: scored.score,
        evidence: row.evidence && row.evidence.length > 0 ? row.evidence : scored.evidence,
      });
      existing.set(key, true);
      fresh.push(lead);
    }
    if (fresh.length > 0) setLeads((prev) => [...fresh, ...prev]);
    return { added: fresh.length, duplicates, errors };
  };

  return { leads, addLead, updateLead, deleteLead, bulkAddLeads, setLeads };
}

export function useAppSettings() {
  const [settings, setSettings] = useStoredState<Settings>('settings', DEFAULT_SETTINGS);
  return { settings, setSettings };
}
