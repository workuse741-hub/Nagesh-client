import { useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Phone } from 'lucide-react';
import { type Lead, serviceLabel } from '../lib/types';
import { generateMessage, whatsappLink } from '../lib/messages';
import { Badge, Button, Card, CardHeader, EmptyState, Input, Modal, Notice, Select } from '../components/ui';

interface Props {
  leads: Lead[];
  senderName: string;
  onUpdate: (id: string, changes: Partial<Lead>) => void;
}

export function Outreach({ leads, senderName, onUpdate }: Props) {
  const [active, setActive] = useState<Lead | null>(null);
  const [copied, setCopied] = useState(false);

  const queue = leads.filter((l) => l.opt_in_status !== 'opt-out');
  const contacted = leads.filter((l) =>
    ['Contacted', 'Interested', 'Follow-up', 'Converted', 'Not Interested'].includes(l.status)
  ).length;
  const interested = leads.filter((l) => l.status === 'Interested' || l.status === 'Converted').length;
  const followups = leads.filter((l) => {
    if (!l.followup_date) return false;
    return new Date(l.followup_date).getTime() <= Date.now() && l.status !== 'Converted' && l.status !== 'Not Interested';
  }).length;

  const msg = active ? generateMessage(active, active.service_opportunity, senderName) : null;
  const messageText = active?.saved_message || msg?.body || '';
  const link = active ? whatsappLink(active.phone, messageText) : '';

  const copyMessage = async () => {
    if (!messageText) return;
    try {
      await navigator.clipboard.writeText(messageText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = messageText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const markContacted = (lead: Lead) => {
    onUpdate(lead.id, {
      status: 'Contacted',
      contacted_date: new Date().toISOString().slice(0, 10),
    });
    setActive(null);
  };

  return (
    <div className="space-y-5">
      <Notice kind="warning" title="No automatic or bulk sending">
        Messages are never sent automatically. Each conversation is opened by you in WhatsApp after the business has
        given consent (opt-in). This tool only helps you personalize, copy, open and track one-to-one chats.
      </Notice>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-slate-500">Contacted (all time)</p>
          <p className="text-2xl font-bold text-slate-900">{contacted}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-slate-500">Interested</p>
          <p className="text-2xl font-bold text-emerald-700">{interested}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-slate-500">Follow-ups due today or overdue</p>
          <p className="text-2xl font-bold text-amber-600">{followups}</p>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Outreach queue"
          subtitle="Businesses not marked opt-out. Click Prepare Chat to review the message, open WhatsApp, and record the result."
        />
        {queue.length === 0 ? (
          <EmptyState
            icon={<MessageCircle size={40} />}
            title="Nobody to reach out to yet"
            description="Add leads in the Lead Finder first. Leads marked opt-out are hidden from this queue."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Opt-in status</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last contacted</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {queue.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{l.business_name}</p>
                      <p className="text-xs text-slate-500">{serviceLabel(l.service_opportunity)}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{l.phone || <span className="text-amber-600">no phone</span>}</td>
                    <td className="px-4 py-3">
                      <Badge tone={l.opt_in_status === 'opt-in' ? 'green' : l.opt_in_status === 'opt-out' ? 'red' : 'slate'}>
                        {l.opt_in_status === 'unknown' ? 'not recorded' : l.opt_in_status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3"><Badge tone={l.status === 'Interested' ? 'green' : l.status === 'Contacted' ? 'blue' : 'slate'}>{l.status}</Badge></td>
                    <td className="px-4 py-3 text-xs text-slate-500">{l.contacted_date ?? '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="secondary" onClick={() => setActive(l)}>
                        <Phone size={14} /> Prepare chat
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={active !== null} onClose={() => setActive(null)} title={`WhatsApp chat: ${active?.business_name ?? ''}`} wide>
        {active && msg && (
          <div className="space-y-4">
            {active.opt_in_status !== 'opt-in' && (
              <Notice kind="warning">
                Opt-in not recorded for this business. Confirm they are okay with WhatsApp messages before sending.
              </Notice>
            )}
            {active.saved_message ? (
              <Notice kind="info" title="Using the message you saved earlier for this lead.">
                You can regenerate a fresh template below.
              </Notice>
            ) : null}
            <div className="rounded-lg bg-[#efeae2] p-4">
              <div className="max-w-md mx-auto">
                <div className="rounded-lg rounded-tr-sm bg-[#d9fdd3] px-3.5 py-2.5 text-sm text-slate-800 shadow-sm whitespace-pre-wrap">
                  {messageText}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Record reply (manual)"
                value={active.reply_note}
                onChange={(v) => onUpdate(active.id, { reply_note: v })}
                placeholder="e.g. 'said call on Monday'"
              />
              <Select
                label="Update status"
                value={active.status}
                onChange={(v) => onUpdate(active.id, { status: v as Lead['status'] })}
                options={['New', 'Qualified', 'Message Drafted', 'Contacted', 'Interested', 'Not Interested', 'Follow-up', 'Converted'].map((s) => ({ value: s, label: s }))}
              />
              <Input
                label="Follow-up date"
                type="date"
                value={active.followup_date ?? ''}
                onChange={(v) => onUpdate(active.id, { followup_date: v || null })}
              />
              <Select
                label="Consent (opt-in / opt-out)"
                value={active.opt_in_status}
                onChange={(v) => onUpdate(active.id, { opt_in_status: v as Lead['opt_in_status'] })}
                options={[
                  { value: 'unknown', label: 'Not recorded' },
                  { value: 'opt-in', label: 'Opted in to messages' },
                  { value: 'opt-out', label: 'Opted out — do not contact' },
                ]}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={copyMessage}>
                {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy message'}
              </Button>
              <a href={link} target="_blank" rel="noopener noreferrer">
                <Button variant="secondary" onClick={() => {}}>
                  <ExternalLink size={15} /> Open WhatsApp chat
                </Button>
              </a>
              <Button onClick={() => markContacted(active)}>
                <Check size={15} /> Mark as contacted
              </Button>
              <Button variant="ghost" onClick={() => setActive(null)}>Done</Button>
            </div>
            <p className="text-xs text-slate-500 break-all">
              WhatsApp link used: {link}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
