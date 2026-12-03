'use client';

import React from 'react';
import { Home, PieChart, FolderKanban, ReceiptText, Plus, type LucideIcon } from 'lucide-react';
import { View } from '@/app/page';

interface NavItem {
  v: View;
  icon: LucideIcon;
  label: string;
}

const LEFT_ITEMS: NavItem[] = [
  { v: 'home', icon: Home, label: 'Home' },
  { v: 'loans', icon: FolderKanban, label: 'Categories' },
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
      style={{
        position: 'sticky',
        bottom: 0,
        background: 'var(--card)',
        borderTop: '1px solid var(--line)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        padding: '6px 8px',
        paddingBottom: 'calc(6px + env(safe-area-inset-bottom, 0px))',
        zIndex: 10,
        boxShadow: '0 -1px 0 var(--line)',
      }}
    >
      {/* 2 Tabs on the Left */}
      {LEFT_ITEMS.map(({ v, icon, label }) => (
        <NavBtn
          key={v}
          Icon={icon}
          label={label}
          active={view === v}
          onClick={() => setView(v)}
        />
      ))}

      {/* Center Elevated FAB */}
      <button
        onClick={onFab}
        aria-label="Add entry"
        style={{
          width: 50,
          height: 50,
          borderRadius: '50%',
          background: 'var(--accent)',
          color: '#ffffff',
          boxShadow: '0 4px 16px rgba(30,58,138,0.4)',
          display: 'grid',
          placeItems: 'center',
          marginTop: -20,
          border: 0,
          cursor: 'pointer',
          transition: 'transform .15s',
          flexShrink: 0,
        }}
      >
        <Plus size={26} strokeWidth={2.6} />
      </button>

      {/* 2 Tabs on the Right */}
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
      onClick={onClick}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 3,
        fontSize: '.7rem',
        fontWeight: active ? 700 : 500,
        color: active ? 'var(--accent)' : 'var(--mute)',
        background: 'none',
        border: 0,
        cursor: 'pointer',
        padding: '4px 6px',
        minWidth: 54,
      }}
    >
      <Icon size={19} strokeWidth={active ? 2.4 : 1.8} />
      <span style={{ letterSpacing: '-0.2px' }}>{label}</span>
    </button>
  );
}
