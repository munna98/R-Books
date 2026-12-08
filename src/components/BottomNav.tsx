'use client';

import React from 'react';
import { Home, PieChart, Users, ReceiptText, Plus, type LucideIcon } from 'lucide-react';
import { View } from '@/app/page';

interface NavItem {
  v: View;
  icon: LucideIcon;
  label: string;
}

const LEFT_ITEMS: NavItem[] = [
  { v: 'home', icon: Home, label: 'Home' },
  { v: 'loans', icon: Users, label: 'Accounts' },
];

const RIGHT_ITEMS: NavItem[] = [
  { v: 'statements', icon: ReceiptText, label: 'Statements' },
  { v: 'reports', icon: PieChart, label: 'Reports' },
];

export default function BottomNav({
  view,
  setView,
  onFab,
}: {
  view: View;
  setView: (v: View) => void;
  onFab: () => void;
}) {
  return (
    <nav
      aria-label="Primary navigation"
      className="shrink-0 z-20 bg-[var(--card)]/95 backdrop-blur-md border-t border-[var(--border)] flex items-center justify-around px-2 pt-1.5"
      style={{ paddingBottom: 'max(6px, calc(env(safe-area-inset-bottom, 0px) - 12px))' }}
    >
      {LEFT_ITEMS.map(({ v, icon, label }) => (
        <NavBtn
          key={v}
          Icon={icon}
          label={label}
          active={view === v}
          onClick={() => setView(v)}
        />
      ))}

      {/* Center Elevated Quick Add Button */}
      <button
        type="button"
        onClick={onFab}
        aria-label="Record new entry"
        title="Record new entry"
        className="w-12 h-12 rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] shadow-[var(--shadow-md)] grid place-items-center -mt-4 border border-[var(--border)] shrink-0 hover:opacity-95 transition-transform focus-ring"
      >
        <Plus size={22} strokeWidth={2.5} />
      </button>

      {RIGHT_ITEMS.map(({ v, icon, label }) => (
        <NavBtn
          key={v}
          Icon={icon}
          label={label}
          active={view === v}
          onClick={() => setView(v)}
        />
      ))}
    </nav>
  );
}

function NavBtn({
  Icon,
  label,
  active,
  onClick,
}: {
  Icon: LucideIcon;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-xl min-w-[60px] transition-colors focus-ring ${
        active
          ? 'text-[var(--foreground)] font-semibold'
          : 'text-[var(--muted-foreground)] font-medium hover:text-[var(--foreground)]'
      }`}
    >
      <div
        className={`px-3 py-1 rounded-full transition-colors ${
          active ? 'bg-[var(--muted)]' : 'bg-transparent'
        }`}
      >
        <Icon size={18} strokeWidth={active ? 2.3 : 1.8} />
      </div>
      <span className="text-[11px] tracking-tight leading-none">{label}</span>
    </button>
  );
}
