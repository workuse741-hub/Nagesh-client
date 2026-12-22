import type { ReactNode } from 'react';
import { useState } from 'react';
import {
  LayoutDashboard,
  MapPin,
  Database,
  MessageSquare,
  Phone,
  Kanban,
  Settings as SettingsIcon,
  Menu,
  Crosshair,
  X,
} from 'lucide-react';
import type { Page } from '../pages';

const NAV: { id: Page; label: string; icon: ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { id: 'finder', label: 'Lead Finder', icon: <MapPin size={18} /> },
  { id: 'database', label: 'Lead Database', icon: <Database size={18} /> },
  { id: 'messages', label: 'Message Generator', icon: <MessageSquare size={18} /> },
  { id: 'outreach', label: 'WhatsApp Outreach', icon: <Phone size={18} /> },
  { id: 'pipeline', label: 'Pipeline', icon: <Kanban size={18} /> },
  { id: 'settings', label: 'Settings', icon: <SettingsIcon size={18} /> },
];

export function Layout({
  page,
  onNavigate,
  children,
}: {
  page: Page;
  onNavigate: (p: Page) => void;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav = (
    <nav className="flex flex-col gap-1 px-3">
      {NAV.map((item) => (
        <button
          key={item.id}
          onClick={() => {
            onNavigate(item.id);
            setMobileOpen(false);
          }}
          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors text-left ${
            page === item.id
              ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
              : 'text-slate-300 hover:bg-slate-700/50 hover:text-white border border-transparent'
          }`}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </nav>
  );

  const sidebarInner = (
    <div className="flex h-full flex-col bg-slate-900">
      <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-800">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
          <Crosshair size={20} />
        </div>
        <div>
          <p className="text-sm font-semibold text-white leading-tight">AI Lead Hunter</p>
          <p className="text-[11px] text-slate-400">Free Edition</p>
        </div>
        <button
          className="ml-auto text-slate-400 hover:text-white md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        >
          <X size={20} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto py-4">{nav}</div>
      <div className="border-t border-slate-800 px-5 py-4">
        <p className="text-[11px] leading-relaxed text-slate-500">
          100% free plan. Your data is stored in this browser only and does not sync between devices.
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 md:block">{sidebarInner}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 shadow-xl">{sidebarInner}</aside>
        </div>
      )}

      <div className="md:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 md:px-8">
          <button
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <span className="font-semibold text-slate-900 text-base">{NAV.find((n) => n.id === page)?.label}</span>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}
