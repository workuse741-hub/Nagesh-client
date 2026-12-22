import { useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { CATEGORIES, SERVICES, type Settings as SettingsType } from '../lib/types';
import { Button, Card, CardHeader, Input, Notice, Badge } from '../components/ui';

interface Props {
  settings: SettingsType;
  onSave: (s: SettingsType) => void;
  leadCount: number;
  onWipeData: () => void;
}

export function Settings({ settings, onSave, leadCount, onWipeData }: Props) {
  const [draft, setDraft] = useState<SettingsType>(settings);
  const [saved, setSaved] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const toggleCategory = (c: string) => {
    setDraft((p) => ({
      ...p,
      preferred_categories: p.preferred_categories.includes(c)
        ? p.preferred_categories.filter((x) => x !== c)
        : [...p.preferred_categories, c],
    }));
  };

  const toggleService = (s: SettingsType['preferred_services'][number]) => {
    setDraft((p) => ({
      ...p,
      preferred_services: p.preferred_services.includes(s)
        ? p.preferred_services.filter((x) => x !== s)
        : [...p.preferred_services, s],
    }));
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <Card>
        <CardHeader title="Target market" subtitle="Used as defaults across the Lead Finder and messages." />
        <div className="p-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input label="Target city" value={draft.target_city} onChange={(v) => setDraft({ ...draft, target_city: v })} />
          <Input label="Target country" value={draft.target_country} onChange={(v) => setDraft({ ...draft, target_country: v })} />
          <Input
            label="Daily lead target"
            type="number"
            value={draft.daily_lead_target}
            onChange={(v) => setDraft({ ...draft, daily_lead_target: Math.max(0, Number(v) || 0) })}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="Preferred services" subtitle="Which services you sell — used to prioritize scoring." />
        <div className="p-5 flex flex-wrap gap-2">
          {SERVICES.map((s) => {
            const active = draft.preferred_services.includes(s.value);
            return (
              <button
                key={s.value}
                onClick={() => toggleService(s.value)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-400'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </Card>

      <Card>
        <CardHeader title="Preferred business categories" subtitle="Categories you want to focus on in Pune and beyond." />
        <div className="p-5 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => {
            const active = draft.preferred_categories.includes(c);
            return (
              <button
                key={c}
                onClick={() => toggleCategory(c)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 bg-white text-slate-500 hover:border-emerald-400'
                }`}
              >
                {active && <Check size={13} className="inline mr-1 -mt-0.5" />}
                {c}
              </button>
            );
          })}
        </div>
      </Card>

      <Card>
        <CardHeader title="Data & import settings" />
        <div className="p-5 space-y-4">
          <Input
            label="Default source label for imported leads"
            value={draft.default_import_source}
            onChange={(v) => setDraft({ ...draft, default_import_source: v })}
          />
          <Notice kind="warning" title="Where your data lives">
            All leads and settings are saved in <strong>this browser only</strong> (local storage). Nothing is synced
            between devices or uploaded to a server. Clearing your browser data will erase your leads — use
            <strong> Export CSV</strong> on the Lead Database page regularly as your backup.
          </Notice>
          <p className="text-sm text-slate-600">
            Leads currently stored: <strong>{leadCount}</strong>
          </p>
        </div>
      </Card>

      <Card>
        <CardHeader title="Integration status" subtitle="Everything works on the free plan. Paid integrations are optional." />
        <div className="p-5 divide-y divide-slate-100">
          {[
            { name: 'Local lead database (browser storage)', status: 'Active', ok: true },
            { name: 'Rule-based lead scoring engine', status: 'Active (automated scoring — not AI)', ok: true },
            { name: 'Template-based message generator', status: 'Active (editable templates — not AI)', ok: true },
            { name: 'CSV import / export', status: 'Active', ok: true },
            { name: 'WhatsApp click-to-chat (wa.me)', status: 'Active — one chat at a time, opened by you', ok: true },
            { name: 'Google Places API (maps data)', status: 'Not connected — optional, requires a Google API key with billing', ok: false },
            { name: 'AI message generation (real AI model)', status: 'Not connected — optional, requires a paid AI API', ok: false },
          ].map((row) => (
            <div key={row.name} className="flex items-center justify-between py-2.5 text-sm">
              <span className="text-slate-700">{row.name}</span>
              <Badge tone={row.ok ? 'green' : 'amber'}>{row.status}</Badge>
            </div>
          ))}
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={() => {
            onSave(draft);
            setSaved(true);
            setTimeout(() => setSaved(false), 1500);
          }}
        >
          {saved ? <Check size={15} /> : null} {saved ? 'Settings saved' : 'Save settings'}
        </Button>
      </div>

      <Card>
        <CardHeader title="Danger zone" subtitle="Deletes every lead stored in this browser. Export a CSV backup first." />
        <div className="p-5">
          {confirmWipe ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-red-700 font-medium">Are you sure? All {leadCount} leads will be deleted.</span>
              <Button variant="danger" onClick={() => { onWipeData(); setConfirmWipe(false); }}>
                <Trash2 size={15} /> Yes, delete everything
              </Button>
              <Button variant="secondary" onClick={() => setConfirmWipe(false)}>Cancel</Button>
            </div>
          ) : (
            <Button variant="danger" onClick={() => setConfirmWipe(true)}>
              <Trash2 size={15} /> Delete all data
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
