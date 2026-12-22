import { useMemo, useState } from 'react';
import { Check, Copy, MessageSquare, Save, Sparkles } from 'lucide-react';
import { SERVICES, type Lead, type ServiceType } from '../lib/types';
import { serviceLabel } from '../lib/types';
import { generateMessage } from '../lib/messages';
import { Button, Card, CardHeader, EmptyState, Input, Notice, Select, Badge } from '../components/ui';
import { rescoreLead } from '../lib/scoring';

interface Props {
  leads: Lead[];
  senderName: string;
  onSaveMessage: (id: string, message: string, status?: 'Message Drafted') => void;
}

export function MessageGenerator({ leads, senderName, onSaveMessage }: Props) {
  const [leadId, setLeadId] = useState('');
  const [service, setService] = useState<ServiceType>('website');
  const [body, setBody] = useState('');
  const [copied, setCopied] = useState(false);

  const lead = leads.find((l) => l.id === leadId) ?? null;
  const preview = useMemo(() => (lead ? generateMessage(lead, service, senderName) : null), [lead, service, senderName]);

  const handleGenerate = () => {
    if (!lead) return;
    const msg = generateMessage(lead, service, senderName);
    setBody(msg.body);
  };

  const handleCopy = async () => {
    if (!body) return;
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = body;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className="space-y-5">
      <Notice kind="info" title="How messages are generated">
        Messages are built from <strong>editable, rule-based templates</strong> using real fields from the lead record
        (business name, city, evidence). This is not AI — when a real AI API is connected later, it can be swapped in
        behind the same screen.
      </Notice>

      <Card>
        <CardHeader title="Pick a lead and service" subtitle="Only leads already in your database can be used, so every message references a real record." />
        <div className="p-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select
            label="Lead"
            value={leadId}
            onChange={(v) => {
              setLeadId(v);
              const l = leads.find((x) => x.id === v);
              if (l) setService(l.service_opportunity);
              setBody('');
            }}
            options={[{ value: '', label: '— Choose a lead —' }, ...leads.map((l) => ({ value: l.id, label: `${l.business_name} (${l.city || 'no city'})` }))]}
          />
          <Select
            label="Service"
            value={service}
            onChange={(v) => { setService(v as ServiceType); setBody(''); }}
            options={SERVICES.map((s) => ({ value: s.value, label: s.label }))}
          />
          <Input label="Your name (used in the message)" value={senderName} onChange={() => {}} placeholder="Set it in Settings" />
        </div>
      </Card>

      {leads.length === 0 ? (
        <Card>
          <EmptyState
            icon={<MessageSquare size={40} />}
            title="No leads in your database"
            description="Add leads first from the Lead Finder — messages are personalized with real business data."
          />
        </Card>
      ) : !lead ? (
        <Card>
          <EmptyState
            icon={<MessageSquare size={40} />}
            title="Choose a lead above"
            description="Select a business and service, then generate a personalized outreach message."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader
              title={`Evidence for ${lead.business_name}`}
              subtitle="What the scoring engine found — this is referenced in the message."
              action={<Badge tone="blue">{serviceLabel(service)}</Badge>}
            />
            <div className="p-5 space-y-3">
              <ul className="space-y-2">
                {(lead.evidence.length > 0
                  ? lead.evidence
                  : [{ label: 'No evidence recorded yet — edit the lead to add details.', source: '' }]
                ).map((ev, i) => (
                  <li key={i} className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-sm">
                    <p className="text-slate-800">{ev.label}</p>
                    {ev.source && <p className="text-xs text-slate-500 mt-0.5">Source: {ev.source}</p>}
                  </li>
                ))}
              </ul>
              <p className="text-xs text-slate-500">
                Current score: <strong>{lead.lead_score}</strong>
                {rescoreLead(lead).score !== lead.lead_score && ' (score recalculates when you edit the lead)'}
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Message"
              action={
                <Button onClick={handleGenerate}>
                  <Sparkles size={15} /> Generate
                </Button>
              }
            />
            <div className="p-5 space-y-3">
              {preview && !body && (
                <p className="text-xs text-slate-500">
                  Preview of the template — press Generate to load it into the editor, where you can edit it freely.
                </p>
              )}
              <textarea
                value={body || preview?.body || ''}
                onChange={(e) => setBody(e.target.value)}
                rows={14}
                placeholder="Press Generate, or write your own message."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
              />
              <div className="flex flex-wrap gap-2">
                <Button onClick={handleCopy} disabled={!body && !preview}>
                  {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy message'}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    onSaveMessage(lead.id, body || preview?.body || '');
                    setBody('');
                  }}
                >
                  <Save size={15} /> Save to lead
                </Button>
              </div>
              {lead.saved_message && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                  <p className="font-semibold">Saved message for this lead:</p>
                  <p className="mt-1 whitespace-pre-wrap">{lead.saved_message}</p>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {lead && (body || preview) && (
        <Card>
          <CardHeader title="WhatsApp preview" subtitle="Exactly how the message will look when pasted into WhatsApp." />
          <div className="p-5 bg-[#efeae2]">
            <div className="max-w-md mx-auto">
              <div className="rounded-lg rounded-tr-sm bg-[#d9fdd3] px-3.5 py-2.5 text-sm text-slate-800 shadow-sm whitespace-pre-wrap">
                {body || preview?.body}
              </div>
              <p className="mt-1 text-right text-[10px] text-slate-500">delivered · not sent automatically</p>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
