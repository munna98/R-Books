'use client';

import { useState } from 'react';
import {
  Users,
  Phone,
  Check,
  Plus,
  Trash2,
  Pencil,
  Search,
  Copy,
  CheckCheck,
  ArrowDownLeft,
  ArrowUpRight,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { formatDDMMYYYY, inr, r2 } from '@/lib/store';
import { Card, ListRow } from '@/components/ui';
import AddPartySheet from '@/components/sheets/AddPartySheet';
import type { Entry, EntryType, PartySummary } from '@/lib/types';

export default function LoansView({
  openAdd,
  openEdit,
}: {
  openAdd: (type: EntryType, party?: string, amount?: number) => void;
  openEdit: (entry: Entry) => void;
}) {
  const { parties, deleteEntry } = useKhata();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [armId, setArmId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [addPartyOpen, setAddPartyOpen] = useState(false);

  // Exclude 'Owner / Myself' from standard customer/vendor "You'll get / You owe" totals so business owner capital doesn't distort party receivables
  const nonOwnerParties = parties.filter(
    p => !p.key.includes('owner') && !p.key.includes('myself')
  );

  const rec = nonOwnerParties
    .filter(p => p.net > 0.004)
    .reduce((n, p) => n + p.net, 0);

  const pay = nonOwnerParties
    .filter(p => p.net < -0.004)
    .reduce((n, p) => n - p.net, 0);

  function handleDelEntry(id: number) {
    if (armId !== id) {
      setArmId(id);
      return;
    }
    deleteEntry(id);
    setArmId(null);
  }

  const filtered = parties.filter(
    p =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.phone && p.phone.includes(search))
  );

  return (
    <div style={{ padding: '16px 16px 20px' }}>
      {/* Header with Title and Add Party Button */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          margin: '4px 0 14px',
        }}
      >
        <h2 style={{ fontWeight: 800, fontSize: '1.4rem', margin: 0 }}>
          Parties & Accounts
        </h2>
        <button
          onClick={() => setAddPartyOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            background: 'var(--accent)',
            color: '#ffffff',
            border: 0,
            padding: '8px 14px',
            borderRadius: 12,
            fontWeight: 700,
            fontSize: '.82rem',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(30,58,138,0.25)',
          }}
        >
          <UserPlus size={16} />
          <span>+ Add Party</span>
        </button>
      </div>

      {/* Summary card for external counterparties */}
      <Card
        style={{
          padding: '16px 20px',
          display: 'flex',
          justifyContent: 'space-around',
          textAlign: 'center',
          marginBottom: 12,
        }}
      >
        <div>
          <div style={{ fontSize: '.78rem', color: 'var(--mute)', marginBottom: 2 }}>
            You&apos;ll get
          </div>
          <div
            className="num"
            style={{ fontWeight: 700, fontSize: '1.2rem', color: 'var(--green)' }}
          >
            {inr(rec)}
          </div>
        </div>
        <div style={{ width: 1, background: 'var(--line)' }} />
        <div>
          <div style={{ fontSize: '.78rem', color: 'var(--mute)', marginBottom: 2 }}>
            You owe
          </div>
          <div
            className="num"
            style={{ fontWeight: 700, fontSize: '1.2rem', color: 'var(--red)' }}
          >
            {inr(pay)}
          </div>
        </div>
      </Card>

      {/* Quick Add Buttons */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
        <button
          onClick={() => openAdd('out')}
          style={{
            flex: 1,
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            fontWeight: 700,
            background: 'var(--card)',
            color: 'var(--red)',
            boxShadow: 'var(--shadow-sm)',
            fontSize: '.9rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            border: 0,
            cursor: 'pointer',
          }}
        >
          <ArrowUpRight size={18} strokeWidth={2.6} />
          <span>You Paid / Gave</span>
        </button>

        <button
          onClick={() => openAdd('in')}
          style={{
            flex: 1,
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            fontWeight: 700,
            background: 'var(--card)',
            color: 'var(--green)',
            boxShadow: 'var(--shadow-sm)',
            fontSize: '.9rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            border: 0,
            cursor: 'pointer',
          }}
        >
          <ArrowDownLeft size={18} strokeWidth={2.6} />
          <span>You Received / Got</span>
        </button>
      </div>

      {/* Search Input */}
      {parties.length > 3 && (
        <div style={{ position: 'relative', marginBottom: 10 }}>
          <Search
            size={15}
            style={{ position: 'absolute', left: 12, top: 12, color: 'var(--mute)' }}
          />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search party or account..."
            style={{
              width: '100%',
              padding: '9px 12px 9px 36px',
              borderRadius: 12,
              background: 'var(--card)',
              border: '1px solid var(--line)',
              fontSize: '.88rem',
              color: 'var(--ink)',
            }}
          />
        </div>
      )}

      {/* Dashed Add Party Button */}
      <button
        onClick={() => setAddPartyOpen(true)}
        style={{
          width: '100%',
          padding: '11px',
          borderRadius: 12,
          border: '1.5px dashed var(--line)',
          background: 'none',
          color: 'var(--accent)',
          fontWeight: 600,
          fontSize: '.86rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          marginBottom: 12,
          cursor: 'pointer',
        }}
      >
        <UserPlus size={16} />
        <span>+ Add New Party or Account</span>
      </button>

      {parties.length === 0 ? (
        <div style={{ textAlign: 'center', color: 'var(--mute)', padding: '48px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <Users size={48} strokeWidth={1.5} color="var(--mute)" />
          </div>
          <div style={{ fontWeight: 600 }}>No accounts or parties yet.</div>
          <div style={{ fontSize: '.85rem', marginTop: 4 }}>
            Record an entry using Cash IN or Cash OUT to start.
          </div>
        </div>
      ) : (
        <Card>
          {filtered.map((p, i) => {
            const isOwner = p.key.includes('owner') || p.key.includes('myself');
            const settled = Math.abs(p.net) < 0.005;
            const isOpen = openKey === p.key;
            const hue = [...p.name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

            let statusSubtitle = 'Settled';
            if (!settled) {
              if (isOwner) {
                statusSubtitle =
                  p.net < 0
                    ? `Biz owes you ${inr(-p.net)}`
                    : `You owe biz ${inr(p.net)}`;
              } else {
                statusSubtitle = p.net > 0 ? 'owes you' : 'you owe';
              }
            }

            return (
              <div key={p.key}>
                <ListRow
                  icon={
                    <span
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: '50%',
                        background: isOwner
                          ? 'rgba(59, 130, 246, 0.15)'
                          : `hsl(${hue} 55% 50% / .2)`,
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 700,
                        color: isOwner ? 'var(--accent)' : `hsl(${hue} 55% 38%)`,
                        fontSize: '1rem',
                      }}
                    >
                      {isOwner ? '👤' : p.name[0].toUpperCase()}
                    </span>
                  }
                  title={
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {p.name}
                      {isOwner && (
                        <span
                          style={{
                            fontSize: '.68rem',
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: 10,
                            background: 'rgba(59, 130, 246, 0.15)',
                            color: 'var(--accent)',
                          }}
                        >
                          Capital & Personal
                        </span>
                      )}
                    </span>
                  }
                  sub={
                    settled ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Check size={13} strokeWidth={2.5} color="var(--green)" /> Settled
                      </span>
                    ) : (
                      statusSubtitle
                    )
                  }
                  style={{
                    borderBottom:
                      i < filtered.length - 1 || isOpen ? '1px solid var(--line)' : 'none',
                  }}
                  onClick={() => setOpenKey(isOpen ? null : p.key)}
                  right={
                    <span
                      className="num"
                      style={{
                        fontWeight: 700,
                        fontSize: '.95rem',
                        color: settled
                          ? 'var(--mute)'
                          : isOwner
                          ? p.net < 0
                            ? 'var(--green)'
                            : 'var(--red)'
                          : p.net > 0
                          ? 'var(--green)'
                          : 'var(--red)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                      }}
                    >
                      {settled ? (
                        <Check size={18} strokeWidth={2.5} color="var(--green)" />
                      ) : (
                        inr(Math.abs(p.net))
                      )}
                    </span>
                  }
                />
                {isOpen && (
                  <PartyDetails
                    p={p}
                    isOwner={isOwner}
                    armId={armId}
                    onDelEntry={handleDelEntry}
                    openAdd={openAdd}
                    openEdit={openEdit}
                  />
                )}
              </div>
            );
          })}
        </Card>
      )}

      {/* Add Party Sheet */}
      <AddPartySheet
        open={addPartyOpen}
        onClose={() => setAddPartyOpen(false)}
      />
    </div>
  );
}

function PartyDetails({
  p,
  isOwner,
  armId,
  onDelEntry,
  openAdd,
  openEdit,
}: {
  p: PartySummary;
  isOwner: boolean;
  armId: number | null;
  onDelEntry: (id: number) => void;
  openAdd: (type: EntryType, party?: string, amount?: number) => void;
  openEdit: (entry: Entry) => void;
}) {
  const [copied, setCopied] = useState(false);
  const settled = Math.abs(p.net) < 0.005;

  function copySummary() {
    let statusText = 'Fully Settled';
    if (!settled) {
      if (isOwner) {
        statusText =
          p.net < 0
            ? `Business owes you ${inr(-p.net)}`
            : `You owe business ${inr(p.net)}`;
      } else {
        statusText =
          p.net > 0 ? `They owe you ${inr(p.net)}` : `You owe them ${inr(Math.abs(p.net))}`;
      }
    }

    const text =
      `Passbook Statement: ${p.name}\n` +
      `---------------------------\n` +
      `${isOwner ? 'Paid into Business' : 'Total Given / Paid'}: ${inr(p.totalOut)}\n` +
      `${isOwner ? 'Taken from Business' : 'Total Received / Got'}: ${inr(p.totalIn)}\n` +
      `Net Status: ${statusText}\n` +
      `Total Entries: ${p.items.length}`;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div
      style={{
        padding: '8px 16px 14px',
        borderBottom: '1px solid var(--line)',
        background: 'rgba(0,0,0,0.015)',
      }}
    >
      {/* Top action row */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 10,
        }}
      >
        <span style={{ fontSize: '.78rem', color: 'var(--mute)' }}>
          {isOwner ? 'Owner Capital & Drawings' : 'Account History'}
        </span>
        <button
          onClick={copySummary}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: '.75rem',
            padding: '3px 8px',
            borderRadius: 8,
            background: 'var(--bg)',
            border: '1px solid var(--line)',
            color: copied ? 'var(--green)' : 'var(--mute)',
            cursor: 'pointer',
          }}
        >
          {copied ? <CheckCheck size={12} /> : <Copy size={12} />}
          <span>{copied ? 'Copied' : 'Share Statement'}</span>
        </button>
      </div>

      {/* 3-Column Summary: In / Out / Net */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1.2fr',
          gap: 6,
          background: 'var(--bg)',
          borderRadius: 12,
          padding: '8px 10px',
          marginBottom: 12,
          textAlign: 'center',
        }}
      >
        <div>
          <div
            style={{
              fontSize: '.68rem',
              color: 'var(--mute)',
              textTransform: 'uppercase',
              letterSpacing: '.4px',
            }}
          >
            {isOwner ? 'Paid In' : 'Total Paid'}
          </div>
          <div
            className="num"
            style={{ fontWeight: 700, fontSize: '.9rem', color: 'var(--red)', marginTop: 1 }}
          >
            {inr(p.totalOut)}
          </div>
        </div>
        <div style={{ borderLeft: '1px solid var(--line)', borderRight: '1px solid var(--line)' }}>
          <div
            style={{
              fontSize: '.68rem',
              color: 'var(--mute)',
              textTransform: 'uppercase',
              letterSpacing: '.4px',
            }}
          >
            {isOwner ? 'Taken Out' : 'Total Got'}
          </div>
          <div
            className="num"
            style={{ fontWeight: 700, fontSize: '.9rem', color: 'var(--green)', marginTop: 1 }}
          >
            {inr(p.totalIn)}
          </div>
        </div>
        <div>
          <div
            style={{
              fontSize: '.68rem',
              color: 'var(--mute)',
              textTransform: 'uppercase',
              letterSpacing: '.4px',
            }}
          >
            Net
          </div>
          <div
            className="num"
            style={{
              fontWeight: 700,
              fontSize: '.9rem',
              color: settled
                ? 'var(--green)'
                : isOwner
                ? p.net < 0
                  ? 'var(--green)'
                  : 'var(--red)'
                : p.net > 0
                ? 'var(--green)'
                : 'var(--red)',
              marginTop: 1,
            }}
          >
            {settled
              ? 'Settled ✓'
              : isOwner
              ? p.net < 0
                ? `Biz owes ${inr(-p.net)}`
                : `You owe ${inr(p.net)}`
              : p.net > 0
              ? `+${inr(p.net)}`
              : `-${inr(Math.abs(p.net))}`}
          </div>
        </div>
      </div>

      {/* Dual action buttons */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button
          onClick={() => openAdd('out', p.name)}
          style={{
            flex: 1,
            padding: '9px 6px',
            borderRadius: 11,
            background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            color: 'var(--red)',
            fontWeight: 700,
            fontSize: '.82rem',
            cursor: 'pointer',
          }}
        >
          {isOwner ? '- Take Money from Biz' : '+ You Paid / Gave'}
        </button>
        <button
          onClick={() => openAdd('in', p.name)}
          style={{
            flex: 1,
            padding: '9px 6px',
            borderRadius: 11,
            background: 'rgba(34, 197, 94, 0.08)',
            border: '1px solid rgba(34, 197, 94, 0.25)',
            color: 'var(--green)',
            fontWeight: 700,
            fontSize: '.82rem',
            cursor: 'pointer',
          }}
        >
          {isOwner ? '+ Put Money into Biz' : '+ You Received / Got'}
        </button>
      </div>

      {/* Entry History */}
      <div
        style={{
          fontSize: '.74rem',
          color: 'var(--mute)',
          fontWeight: 600,
          marginBottom: 4,
          textTransform: 'uppercase',
          letterSpacing: '.4px',
        }}
      >
        Transactions with {p.name}
      </div>

      {[...p.items].reverse().map(e => {
        const isIn = e.type === 'in';
        return (
          <div
            key={e.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              padding: '8px 0',
              fontSize: '.86rem',
              borderTop: '1px solid var(--line)',
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    fontWeight: 600,
                    color: isIn ? 'var(--green)' : 'var(--red)',
                    fontSize: '.82rem',
                  }}
                >
                  {isIn ? 'Cash IN' : 'Cash OUT'}
                </span>
                <span
                  style={{
                    fontSize: '.68rem',
                    padding: '1px 6px',
                    borderRadius: 8,
                    background: 'var(--bg)',
                    color: 'var(--mute)',
                    border: '1px solid var(--line)',
                  }}
                >
                  {e.account}
                </span>
              </div>
              <div style={{ color: 'var(--mute)', fontSize: '.76rem', marginTop: 2 }}>
                {formatDDMMYYYY(e.date)}
                {e.note ? ` · ${e.note}` : ''}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                className="num"
                style={{
                  fontWeight: 700,
                  color: isIn ? 'var(--green)' : 'var(--red)',
                  fontSize: '.92rem',
                }}
              >
                {isIn ? '+' : '-'}{inr(e.amount)}
              </div>

              <button
                onClick={() => openEdit(e)}
                style={{
                  color: 'var(--accent)',
                  padding: '4px',
                  background: 'none',
                  border: 0,
                  cursor: 'pointer',
                }}
                title="Edit entry"
              >
                <Pencil size={13} />
              </button>

              <button
                onClick={() => onDelEntry(e.id)}
                style={{
                  color: armId === e.id ? 'var(--red)' : 'var(--mute)',
                  padding: '4px 6px',
                  fontSize: '.78rem',
                  fontWeight: 600,
                  background: 'none',
                  border: 0,
                  cursor: 'pointer',
                }}
              >
                {armId === e.id ? <span>Sure?</span> : <Trash2 size={13} />}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
