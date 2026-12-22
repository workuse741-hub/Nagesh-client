import { type Lead, STATUSES, serviceLabel } from '../lib/types';
import { Card, Badge, EmptyState } from '../components/ui';
import type { LeadStatus } from '../lib/types';

const STATUS_TONES: Record<LeadStatus, string> = {
  New: 'slate',
  Qualified: 'blue',
  'Message Drafted': 'blue',
  Contacted: 'amber',
  Interested: 'green',
  'Not Interested': 'red',
  'Follow-up': 'amber',
  Converted: 'green',
};

export function Pipeline({
  leads,
  onMove,
}: {
  leads: Lead[];
  onMove: (id: string, changes: Partial<Lead>) => void;
}) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-500">
        Drag-free pipeline: use the dropdown in each card to move a lead to the next stage. Counts are live from your
        database.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {STATUSES.map((status) => {
          const items = leads.filter((l) => l.status === status);
          return (
            <Card key={status} className="flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <Badge tone={STATUS_TONES[status]}>{status}</Badge>
                <span className="text-sm font-semibold text-slate-700">{items.length}</span>
              </div>
              <div className="flex-1 space-y-2 p-3 min-h-[120px]">
                {items.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">Empty</p>
                ) : (
                  items.map((l) => (
                    <div key={l.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="text-sm font-medium text-slate-900">{l.business_name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {serviceLabel(l.service_opportunity)} · score {l.lead_score}
                      </p>
                      <select
                        value={l.status}
                        onChange={(e) => onMove(l.id, { status: e.target.value as LeadStatus })}
                        className="mt-2 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 focus:border-emerald-500 outline-none"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      {l.followup_date && (
                        <p className="mt-1.5 text-[11px] text-amber-700">Follow-up: {l.followup_date}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </Card>
          );
        })}
      </div>
      {leads.length === 0 && (
        <Card>
          <EmptyState
            icon={<KanbanIcon />}
            title="Pipeline is empty"
            description="Leads appear here as soon as you add them to your database."
          />
        </Card>
      )}
    </div>
  );
}

function KanbanIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-slate-300">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M8 7v10M12 7v6M16 7v3" />
    </svg>
  );
}
