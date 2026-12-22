import {
  Users,
  Globe,
  Smartphone,
  Megaphone,
  Share2,
  PhoneOutgoing,
  ThumbsUp,
  Database,
} from 'lucide-react';
import type { Lead, ServiceType } from '../lib/types';
import { Card } from '../components/ui';

function StatCard({
  label,
  value,
  icon,
  tone = 'bg-emerald-600',
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone?: string;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-4">
        <div className={`flex h-11 w-11 items-center justify-center rounded-lg text-white ${tone}`}>{icon}</div>
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="text-2xl font-bold text-slate-900">{value}</p>
        </div>
      </div>
    </Card>
  );
}

function serviceCount(leads: Lead[], s: ServiceType) {
  return leads.filter((l) => l.service_opportunity === s).length;
}

export function Dashboard({
  leads,
  onNavigate,
}: {
  leads: Lead[];
  onNavigate: (p: 'finder' | 'database' | 'outreach') => void;
}) {
  const contacted = leads.filter((l) =>
    ['Contacted', 'Interested', 'Follow-up', 'Converted', 'Not Interested'].includes(l.status)
  ).length;
  const interested = leads.filter((l) => l.status === 'Interested' || l.status === 'Converted').length;
  const converted = leads.filter((l) => l.status === 'Converted').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Dashboard</h2>
          <p className="text-sm text-slate-500">Live counts from your lead database — nothing is fabricated.</p>
        </div>
        <button
          onClick={() => onNavigate('finder')}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Find Leads
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Leads" value={leads.length} icon={<Database size={20} />} tone="bg-slate-800" />
        <StatCard label="Website Design Opportunities" value={serviceCount(leads, 'website')} icon={<Globe size={20} />} />
        <StatCard label="App Design Opportunities" value={serviceCount(leads, 'app')} icon={<Smartphone size={20} />} tone="bg-sky-600" />
        <StatCard label="Meta Ads Opportunities" value={serviceCount(leads, 'meta_ads')} icon={<Megaphone size={20} />} tone="bg-amber-600" />
        <StatCard label="Social Media Opportunities" value={serviceCount(leads, 'social_media')} icon={<Share2 size={20} />} tone="bg-violet-600" />
        <StatCard label="Contacted Leads" value={contacted} icon={<PhoneOutgoing size={20} />} tone="bg-slate-600" />
        <StatCard label="Interested Leads" value={interested} icon={<ThumbsUp size={20} />} tone="bg-emerald-700" />
        <StatCard label="Converted" value={converted} icon={<Users size={20} />} tone="bg-red-500" />
      </div>

      {leads.length === 0 && (
        <Card className="p-8 text-center">
          <p className="text-sm text-slate-600">
            Your database is empty, so all numbers above are real zeros. Use the Lead Finder to add your first
            businesses — via manual entry, CSV import, or Google Maps discovery links.
          </p>
        </Card>
      )}

      <Card className="p-5">
        <h3 className="text-sm font-semibold text-slate-900">Top scored leads</h3>
        {leads.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No leads yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {[...leads]
              .sort((a, b) => b.lead_score - a.lead_score)
              .slice(0, 5)
              .map((l) => (
                <li key={l.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-slate-800">{l.business_name}</p>
                    <p className="text-xs text-slate-500">
                      {l.category} · {l.city}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    {l.lead_score}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
