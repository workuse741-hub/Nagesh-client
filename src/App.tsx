import { useState } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { LeadFinder } from './pages/LeadFinder';
import { LeadDatabase } from './pages/LeadDatabase';
import { MessageGenerator } from './pages/MessageGenerator';
import { Outreach } from './pages/Outreach';
import { Pipeline } from './pages/Pipeline';
import { Settings } from './pages/Settings';
import { useAppSettings, useLeads } from './lib/store';

export type Page =
  | 'dashboard'
  | 'finder'
  | 'database'
  | 'messages'
  | 'outreach'
  | 'pipeline'
  | 'settings';

function App() {
  const [page, setPage] = useState<Page>('dashboard');
  const { leads, addLead, updateLead, deleteLead, bulkAddLeads, setLeads } = useLeads();
  const { settings, setSettings } = useAppSettings();
  const [senderName, setSenderName] = useState<string>(() => {
    return localStorage.getItem('ai-lead-hunter:sender_name') ?? '';
  });

  const saveSenderName = (name: string) => {
    setSenderName(name);
    localStorage.setItem('ai-lead-hunter:sender_name', name);
  };

  return (
    <Layout page={page} onNavigate={setPage}>
      {page === 'dashboard' && <Dashboard leads={leads} onNavigate={setPage} />}
      {page === 'finder' && (
        <LeadFinder
          city={settings.target_city}
          country={settings.target_country}
          onAddLead={addLead}
          onBulkAdd={bulkAddLeads}
          onNavigate={setPage}
        />
      )}
      {page === 'database' && (
        <LeadDatabase leads={leads} onUpdate={updateLead} onDelete={deleteLead} onBulkAdd={bulkAddLeads} />
      )}
      {page === 'messages' && (
        <MessageGenerator
          leads={leads}
          senderName={senderName}
          onSaveMessage={(id, message) => updateLead(id, { saved_message: message, status: 'Message Drafted' })}
        />
      )}
      {page === 'outreach' && <Outreach leads={leads} senderName={senderName} onUpdate={updateLead} />}
      {page === 'pipeline' && <Pipeline leads={leads} onMove={updateLead} />}
      {page === 'settings' && (
        <Settings
          settings={{ ...settings, preferred_services: settings.preferred_services }}
          onSave={setSettings}
          leadCount={leads.length}
          onWipeData={() => setLeads([])}
        />
      )}
      {page === 'settings' && (
        <div className="mt-5 max-w-3xl">
          <label className="block">
            <span className="block text-xs font-medium text-slate-600 mb-1">
              Your name (signs your outreach messages)
            </span>
            <input
              value={senderName}
              onChange={(e) => saveSenderName(e.target.value)}
              placeholder="e.g. Rahul"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
            />
          </label>
        </div>
      )}
    </Layout>
  );
}

export default App;
