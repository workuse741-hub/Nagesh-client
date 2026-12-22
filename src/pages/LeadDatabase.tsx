import { useMemo, useState } from 'react';
import { ArrowUpDown, Database, Download, Pencil, Search, Trash2, FileUp } from 'lucide-react';
import { CATEGORIES, SERVICES, STATUSES, type Lead, type LeadStatus, type ServiceType } from '../lib/types';
import { serviceLabel } from '../lib/types';
import { Button, Card, EmptyState, Input, Modal, Select, Badge, ScorePill, Notice } from '../components/ui';
import { downloadCsv, leadToExportRow, objectsToCsv, parseCsv } from '../lib/csv';

interface Props {
  leads: Lead[];
  onUpdate: (id: string, changes: Partial<Lead>) => void;
  onDelete: (id: string) => void;
  onBulkAdd: (rows: (Partial<Lead> & { business_name: string })[]) => { added: number; duplicates: string[]; errors: string[] };
}

type SortDir = 'desc' | 'asc';

export function LeadDatabase({ leads, onUpdate, onDelete, onBulkAdd }: Props) {
  const [q, setQ] = useState('');
  const [fCity, setFCity] = useState('all');
  const [fCategory, setFCategory] = useState('all');
  const [fService, setFService] = useState('all');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [editing, setEditing] = useState<Lead | null>(null);
  const [deleting, setDeleting] = useState<Lead | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importResult, setImportResult] = useState<{ added: number; duplicates: string[]; errors: string[] } | null>(null);

  const cities = useMemo(() => Array.from(new Set(leads.map((l) => l.city).filter(Boolean))).sort(), [leads]);

  const filtered = useMemo(() => {
    let out = leads;
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      out = out.filter((l) =>
        [l.business_name, l.category, l.city, l.address, l.phone, l.email, l.website, l.notes]
          .join(' ')
          .toLowerCase()
          .includes(needle)
      );
    }
    if (fCity !== 'all') out = out.filter((l) => l.city === fCity);
    if (fCategory !== 'all') out = out.filter((l) => l.category === fCategory);
    if (fService !== 'all') out = out.filter((l) => l.service_opportunity === fService);
    return [...out].sort((a, b) => (sortDir === 'desc' ? b.lead_score - a.lead_score : a.lead_score - b.lead_score));
  }, [leads, q, fCity, fCategory, fService, sortDir]);

  const exportCsv = () => {
    if (filtered.length === 0) return;
    const csv = objectsToCsv(filtered.map(leadToExportRow));
    downloadCsv(`ai-lead-hunter-export-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const parsed = parseCsv(text);
      const headerLower = parsed.headers.map((h) => h.toLowerCase());
      const col = (names: string[]) => {
        for (const n of names) {
          const idx = headerLower.findIndex((h) => h.includes(n));
          if (idx >= 0) return idx;
        }
        return -1;
      };
      const iName = col(['business name']);
      const iCat = col(['category']);
      const iPhone = col(['phone']);
      const iWeb = col(['website']);
      const iCity = col(['city']);
      const iAddr = col(['address']);
      const iEmail = col(['email']);
      const iInsta = col(['instagram']);
      const iMaps = col(['maps']);
      const iRating = col(['rating']);
      const iReviews = col(['review']);
      const errors: string[] = [...parsed.errors];
      if (iName < 0 || iCat < 0) {
        setImportResult({ added: 0, duplicates: [], errors: ['Required headers not found. The file must include "Business Name" and "Category" columns.'] });
        return;
      }
      const rows: (Partial<Lead> & { business_name: string })[] = [];
      parsed.rows.forEach((cells, i) => {
        const name = cells[iName]?.trim() ?? '';
        if (!name) {
          errors.push(`Row ${i + 2}: Business Name empty — skipped.`);
          return;
        }
        const ratingRaw = iRating >= 0 ? cells[iRating]?.trim() : '';
        const reviewsRaw = iReviews >= 0 ? cells[iReviews]?.trim() : '';
        rows.push({
          business_name: name,
          category: cells[iCat]?.trim() || 'Other businesses',
          city: iCity >= 0 ? cells[iCity]?.trim() : '',
          address: iAddr >= 0 ? cells[iAddr]?.trim() : '',
          phone: iPhone >= 0 ? cells[iPhone]?.trim() : '',
          website: iWeb >= 0 ? cells[iWeb]?.trim() : '',
          email: iEmail >= 0 ? cells[iEmail]?.trim() : '',
          instagram: iInsta >= 0 ? cells[iInsta]?.trim() : '',
          google_maps_url: iMaps >= 0 ? cells[iMaps]?.trim() : '',
          rating: ratingRaw && !isNaN(Number(ratingRaw)) ? Number(ratingRaw) : null,
          review_count: reviewsRaw && !isNaN(Number(reviewsRaw)) ? Number(reviewsRaw) : null,
          source: 'CSV Import',
        });
      });
      const res = onBulkAdd(rows);
      setImportResult({ ...res, errors: [...errors, ...res.errors] });
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-[38px] text-slate-400" />
            <Input label="Search" value={q} onChange={setQ} placeholder="Name, phone, notes…" className="pl-0" />
          </div>
          <Select
            label="City"
            value={fCity}
            onChange={setFCity}
            options={[{ value: 'all', label: 'All cities' }, ...cities.map((c) => ({ value: c, label: c }))]}
          />
          <Select
            label="Category"
            value={fCategory}
            onChange={setFCategory}
            options={[{ value: 'all', label: 'All categories' }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]}
          />
          <Select
            label="Service"
            value={fService}
            onChange={setFService}
            options={[{ value: 'all', label: 'All services' }, ...SERVICES.map((s) => ({ value: s.value, label: s.label }))]}
          />
          <div className="flex items-end gap-2">
            <Button variant="secondary" onClick={() => setSortDir(sortDir === 'desc' ? 'asc' : 'desc')} className="flex-1">
              <ArrowUpDown size={15} /> Score {sortDir === 'desc' ? 'high→low' : 'low→high'}
            </Button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={exportCsv} disabled={filtered.length === 0}>
            <Download size={15} /> Export CSV ({filtered.length})
          </Button>
          <Button variant="secondary" onClick={() => { setImportOpen(true); setImportResult(null); }}>
            <FileUp size={15} /> Import CSV
          </Button>
        </div>
      </Card>

      <Card>
        {leads.length === 0 ? (
          <EmptyState
            icon={<Database size={40} />}
            title="No leads yet"
            description="Add your first lead from the Lead Finder, or import a CSV file here."
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Search size={40} />}
            title="No matches"
            description="No leads match your current search or filters. Try clearing them."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">City</th>
                  <th className="px-4 py-3">Service Opportunity</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Phone / Website</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{l.business_name}</p>
                      <p className="text-xs text-slate-500">{l.category}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{l.city || '—'}</td>
                    <td className="px-4 py-3"><Badge tone="blue">{serviceLabel(l.service_opportunity)}</Badge></td>
                    <td className="px-4 py-3"><ScorePill score={l.lead_score} /></td>
                    <td className="px-4 py-3">
                      <select
                        value={l.status}
                        onChange={(e) => onUpdate(l.id, { status: e.target.value as LeadStatus })}
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 focus:border-emerald-500 outline-none"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {l.phone || 'no phone'}
                      <br />
                      {l.website ? (
                        <a href={l.website} target="_blank" rel="noopener noreferrer" className="text-emerald-700 hover:underline break-all">
                          website
                        </a>
                      ) : (
                        'no website'
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button onClick={() => setEditing({ ...l })} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700" title="Edit lead">
                        <Pencil size={15} />
                      </button>
                      <button onClick={() => setDeleting(l)} className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Delete lead">
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Edit modal */}
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={`Edit: ${editing?.business_name ?? ''}`} wide>
        {editing && (
          <EditForm
            key={editing.id}
            lead={editing}
            onSave={(changes) => {
              onUpdate(editing.id, changes);
              setEditing(null);
            }}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      {/* Delete confirm */}
      <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="Delete lead?">
        <p className="text-sm text-slate-600">
          This permanently removes <strong>{deleting?.business_name}</strong> from your database. This cannot be
          undone.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleting(null)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              if (deleting) onDelete(deleting.id);
              setDeleting(null);
            }}
          >
            <Trash2 size={15} /> Delete
          </Button>
        </div>
      </Modal>

      {/* Import modal */}
      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Import leads from CSV" wide>
        <div className="space-y-4">
          <Notice kind="info" title="Required columns">
            <code className="text-xs">Business Name, Category</code>. Optional: <code className="text-xs">Phone, Website, City, Address, Email, Instagram, Google Maps URL, Rating, Review Count</code>. Duplicates are detected automatically.
          </Notice>
          <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-6 py-10 text-center cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors">
            <FileUp size={28} className="text-slate-400" />
            <span className="text-sm font-medium text-slate-700">Click to choose a .csv file</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImportFile(file);
                e.target.value = '';
              }}
            />
          </label>
          {importResult && (
            <div className="space-y-2">
              {importResult.added > 0 && <Notice kind="success" title={`${importResult.added} lead(s) imported and scored.`} />}
              {importResult.duplicates.length > 0 && (
                <Notice kind="warning" title={`${importResult.duplicates.length} duplicate(s) skipped`}>
                  {importResult.duplicates.join(', ')}
                </Notice>
              )}
              {importResult.errors.length > 0 && (
                <Notice kind="error" title={`${importResult.errors.length} error(s)`}>
                  <ul className="list-disc pl-4 max-h-40 overflow-y-auto">
                    {importResult.errors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </Notice>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

function EditForm({
  lead,
  onSave,
  onCancel,
}: {
  lead: Lead;
  onSave: (changes: Partial<Lead>) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    business_name: lead.business_name,
    category: lead.category,
    city: lead.city,
    address: lead.address,
    website: lead.website,
    phone: lead.phone,
    email: lead.email,
    instagram: lead.instagram,
    google_maps_url: lead.google_maps_url,
    service_opportunity: lead.service_opportunity as ServiceType,
    status: lead.status,
    notes: lead.notes,
    followup_date: lead.followup_date ?? '',
    opt_in_status: lead.opt_in_status,
    reply_note: lead.reply_note,
  });

  const upd = (k: keyof typeof form, v: string) => setForm((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Business name" value={form.business_name} onChange={(v) => upd('business_name', v)} />
        <Select label="Category" value={form.category} onChange={(v) => upd('category', v)} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
        <Input label="City" value={form.city} onChange={(v) => upd('city', v)} />
        <Input label="Address" value={form.address} onChange={(v) => upd('address', v)} />
        <Input label="Website" value={form.website} onChange={(v) => upd('website', v)} placeholder="blank = no website" />
        <Input label="Phone" value={form.phone} onChange={(v) => upd('phone', v)} />
        <Input label="Email" value={form.email} onChange={(v) => upd('email', v)} />
        <Input label="Instagram" value={form.instagram} onChange={(v) => upd('instagram', v)} />
        <Input label="Google Maps URL" value={form.google_maps_url} onChange={(v) => upd('google_maps_url', v)} />
        <Select
          label="Service opportunity"
          value={form.service_opportunity}
          onChange={(v) => upd('service_opportunity', v)}
          options={SERVICES.map((s) => ({ value: s.value, label: s.label }))}
        />
        <Select label="Pipeline status" value={form.status} onChange={(v) => upd('status', v)} options={STATUSES.map((s) => ({ value: s, label: s }))} />
        <Select
          label="Opt-in / Opt-out"
          value={form.opt_in_status}
          onChange={(v) => upd('opt_in_status', v)}
          options={[
            { value: 'unknown', label: 'Unknown' },
            { value: 'opt-in', label: 'Opted in to messages' },
            { value: 'opt-out', label: 'Opted out — do not contact' },
          ]}
        />
        <Input label="Follow-up date" type="date" value={form.followup_date} onChange={(v) => upd('followup_date', v)} />
        <Input label="Reply / outcome note" value={form.reply_note} onChange={(v) => upd('reply_note', v)} placeholder="e.g. asked to call Monday" />
      </div>
      <label className="block">
        <span className="block text-xs font-medium text-slate-600 mb-1">Notes</span>
        <textarea
          value={form.notes}
          onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
          rows={3}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
        />
      </label>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button onClick={() => onSave({ ...form, followup_date: form.followup_date || null })}>Save changes</Button>
      </div>
    </div>
  );
}
