'use client';

import React from 'react';
import { Home, BarChart2, Handshake, Settings, Plus, type LucideIcon } from 'lucide-react';
import { View } from '@/app/page';

interface NavItem {
  v: View;
  icon: LucideIcon;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { v: 'home', icon: Home, label: 'Home' },
  { v: 'reports', icon: BarChart2, label: 'Reports' },
  { v: 'loans', icon: Handshake, label: 'Loans' },
  { v: 'manage', icon: Settings, label: 'Manage' },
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
      style={{
        position: 'sticky',
        bottom: 0,
        background: 'var(--card)',
        borderTop: '1px solid var(--line)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        padding: '8px 12px',
        paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
        zIndex: 10,
        boxShadow: '0 -1px 0 var(--line)',
      }}
    >
      {NAV_ITEMS.slice(0, 2).map(({ v, icon, label }) => (
        <NavBtn key={v} Icon={icon} label={label} active={view === v} onClick={() => setView(v)} />
      ))}

      {/* FAB */}
      <button
        onClick={onFab}
        aria-label="Add entry"
        style={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: 'var(--accent)',
          color: 'var(--on-acc)',
          boxShadow: '0 6px 20px rgba(26,58,92,.45)',
          display: 'grid',
          placeItems: 'center',
          marginTop: -24,
          transition: 'transform .15s, box-shadow .15s',
          flexShrink: 0,
        }}
      >
        <Plus size={28} strokeWidth={2.4} />
      </button>

      {NAV_ITEMS.slice(2).map(({ v, icon, label }) => (
        <NavBtn key={v} Icon={icon} label={label} active={view === v} onClick={() => setView(v)} />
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
      onClick={onClick}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 3,
        fontSize: '.7rem',
        fontWeight: active ? 700 : 500,
        color: active ? 'var(--accent)' : 'var(--mute)',
        width: 58,
        padding: '4px 0',
        transition: 'color .15s',
      }}
    >
      <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
      <span>{label}</span>
    </button>
  );
}
