import type { Lead } from './types';

export interface CsvParseResult<T> {
  rows: T[];
  errors: string[];
  headers: string[];
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQuotes = false;
      } else cur += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export function parseCsv(text: string): CsvParseResult<string[]> {
  const errors: string[] = [];
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { rows: [], errors: ['The file is empty.'], headers: [] };
  const headers = splitCsvLine(lines[0]).map((h) => h.trim());
  const rows: string[][] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    if (cells.length !== headers.length) {
      errors.push(`Row ${i + 1}: expected ${headers.length} columns but found ${cells.length} — skipped.`);
      continue;
    }
    rows.push(cells);
  }
  return { rows, errors, headers };
}

export function objectsToCsv<T extends Record<string, unknown>>(objects: T[]): string {
  if (objects.length === 0) return '';
  const headers = Object.keys(objects[0]);
  const escape = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(',')];
  for (const o of objects) {
    lines.push(headers.map((h) => escape(o[h])).join(','));
  }
  return lines.join('\n');
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function leadToExportRow(lead: Lead): Record<string, unknown> {
  return {
    'Business Name': lead.business_name,
    Category: lead.category,
    City: lead.city,
    Address: lead.address,
    Website: lead.website,
    Phone: lead.phone,
    Email: lead.email,
    Instagram: lead.instagram,
    'Google Maps URL': lead.google_maps_url,
    Rating: lead.rating ?? '',
    'Review Count': lead.review_count ?? '',
    'Service Opportunity': lead.service_opportunity,
    'Lead Score': lead.lead_score,
    Source: lead.source,
    Status: lead.status,
    'Date Added': lead.created_at,
    Notes: lead.notes,
  };
}
