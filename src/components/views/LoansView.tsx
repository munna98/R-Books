'use client';

import { useState } from 'react';
import {
  Building2,
  Users,
  Check,
  Trash2,
  Pencil,
  Search,
  Copy,
  CheckCheck,
  FolderTree,
  Plus,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { formatDDMMYYYY, inr } from '@/lib/store';
import { Card, ListRow } from '@/components/ui';
import AddPartySheet, { type AccountCreateMode } from '@/components/sheets/AddPartySheet';
import type { Entry, EntryType, PartySummary } from '@/lib/types';

export default function LoansView({
  openAdd,
  openEdit,
}: {
  openAdd: (type: EntryType, party?: string, subAccount?: string) => void;
  openEdit: (entry: Entry) => void;
}) {
  const { parties, subAccounts, deleteEntry, deleteParty, deleteSubAccount } = useKhata();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [armId, setArmId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [addMode, setAddMode] = useState<AccountCreateMode>('main');
  const [addParentParty, setAddParentParty] = useState('');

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

  function openCreateSheet(mode: AccountCreateMode, parentParty = '') {
    setAddMode(mode);
    setAddParentParty(parentParty);
    setAddSheetOpen(true);
  }

  const q = search.trim().toLowerCase();
  const filtered = parties.filter(
    p =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.phone && p.phone.includes(q)) ||
      p.subAccounts.some(
        sub => sub.name.toLowerCase().includes(q) || (sub.phone && sub.phone.includes(q))
      )
  );

  return (
    <div style={{ padding: '16px 16px 20px' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          margin: '4px 0 14px',
        }}
      >
        <div>
          <h2 style={{ fontWeight: 800, fontSize: '1.4rem', margin: 0 }}>Parties</h2>
          <div style={{ fontSize: '.76rem', color: 'var(--mute)', marginTop: 2 }}>
            {parties.length} Main {parties.length === 1 ? 'Account' : 'Accounts'} ·{' '}
            {subAccounts.length} {subAccounts.length === 1 ? 'Sub-Account' : 'Sub-Accounts'}
          </div>
        </div>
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

      {/* Clear 2-Button Creation Bar: Main Account vs Sub-Account */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button
          type="button"
          onClick={() => openCreateSheet('main')}
          style={{
            flex: 1,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            background: 'var(--accent)',
            color: '#ffffff',
            border: 0,
            padding: '11px 10px',
            borderRadius: 12,
            fontWeight: 700,
            fontSize: '.84rem',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(30,58,138,0.22)',
          }}
        >
          <Building2 size={15} />
          <span>+ Main Account</span>
        </button>

        <button
          type="button"
          onClick={() => openCreateSheet('sub')}
          style={{
            flex: 1,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            background: 'rgba(30, 58, 138, 0.08)',
            color: 'var(--accent)',
            border: '1.5px solid rgba(30, 58, 138, 0.25)',
            padding: '11px 10px',
            borderRadius: 12,
            fontWeight: 700,
            fontSize: '.84rem',
            cursor: 'pointer',
          }}
        >
          <FolderTree size={15} />
          <span>+ Sub-Account</span>
        </button>
      </div>

      {/* Search Input */}
      {parties.length > 2 && (
        <div style={{ position: 'relative', marginBottom: 10 }}>
          <Search
            size={15}
            style={{ position: 'absolute', left: 12, top: 12, color: 'var(--mute)' }}
          />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search Main Account or Sub-Account..."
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

      {parties.length === 0 ? (
        <div style={{ textAlign: 'center', color: 'var(--mute)', padding: '48px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <Users size={48} strokeWidth={1.5} color="var(--mute)" />
          </div>
          <div style={{ fontWeight: 600 }}>No Main Accounts yet.</div>
          <div style={{ fontSize: '.85rem', marginTop: 4 }}>
            Tap <b>+ Main Account</b> above to add your first party.
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', color: 'var(--mute)', padding: '32px 16px', fontSize: '.88rem' }}>
          No matching Main Accounts or Sub-Accounts.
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
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span>{p.name}</span>
                      <span
                        style={{
                          fontSize: '.64rem',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: 10,
                          background: isOwner
                            ? 'rgba(59, 130, 246, 0.15)'
                            : 'rgba(15, 23, 42, 0.06)',
                          color: isOwner ? 'var(--accent)' : 'var(--mute)',
                        }}
                      >
                        {isOwner ? 'Owner · Main' : 'Main'}
                      </span>
                      {p.subAccounts.length > 0 && (
                        <span
                          style={{
                            fontSize: '.64rem',
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: 10,
                            background: 'rgba(30, 58, 138, 0.08)',
                            color: 'var(--accent)',
                          }}
                        >
                          {p.subAccounts.length} sub
                        </span>
                      )}
                    </span>
                  }
                  sub={
                    settled ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Check size={13} strokeWidth={2.5} color="var(--green)" /> Settled
                        {p.phone ? ` · ${p.phone}` : ''}
                      </span>
                    ) : (
                      <span>
                        {statusSubtitle}
                        {p.phone ? ` · ${p.phone}` : ''}
                      </span>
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
                    onDeleteMainAccount={() => {
                      deleteParty(p.name);
                      setOpenKey(null);
                    }}
                    onDeleteSubAccount={subName => deleteSubAccount(p.name, subName)}
                    openAdd={openAdd}
                    openEdit={openEdit}
                    onAddSubAccount={() => openCreateSheet('sub', p.name)}
                  />
                )}
              </div>
            );
          })}
        </Card>
      )}

      {/* Create Main Account / Sub-Account Sheet */}
      <AddPartySheet
        open={addSheetOpen}
        initialMode={addMode}
        initialParentParty={addParentParty}
        onClose={() => {
          setAddSheetOpen(false);
          setAddParentParty('');
        }}
      />
    </div>
  );
}

function PartyDetails({
  p,
  isOwner,
  armId,
  onDelEntry,
  onDeleteMainAccount,
  onDeleteSubAccount,
  openAdd,
  openEdit,
  onAddSubAccount,
}: {
  p: PartySummary;
  isOwner: boolean;
  armId: number | null;
  onDelEntry: (id: number) => void;
  onDeleteMainAccount: () => void;
  onDeleteSubAccount: (subName: string) => void;
  openAdd: (type: EntryType, party?: string, subAccount?: string) => void;
  openEdit: (entry: Entry) => void;
  onAddSubAccount: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [subFilter, setSubFilter] = useState<'all' | 'direct' | string>('all');
  const [confirmDeleteMain, setConfirmDeleteMain] = useState(false);
  const [armSubKey, setArmSubKey] = useState<string | null>(null);
  const settled = Math.abs(p.net) < 0.005;

  const activeSub =
    subFilter !== 'all' && subFilter !== 'direct'
      ? p.subAccounts.find(s => s.key === subFilter)
      : undefined;

  const visibleItems =
    subFilter === 'all'
      ? p.items
      : subFilter === 'direct'
      ? p.directItems
      : activeSub?.items || p.items;

  function formatNetLabel(netVal: number): string {
    if (Math.abs(netVal) < 0.005) return 'Settled ✓';
    if (isOwner) {
      return netVal < 0 ? `Biz owes ${inr(-netVal)}` : `You owe ${inr(netVal)}`;
    }
    return netVal > 0 ? `+${inr(netVal)}` : `-${inr(Math.abs(netVal))}`;
  }

  function netColor(netVal: number): string {
    if (Math.abs(netVal) < 0.005) return 'var(--green)';
    if (isOwner) return netVal < 0 ? 'var(--green)' : 'var(--red)';
    return netVal > 0 ? 'var(--green)' : 'var(--red)';
  }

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

    const subLines =
      p.subAccounts.length > 0
        ? `\nBreakdown:\n` +
          (p.directItems.length > 0
            ? `  • Main Account (Direct): ${formatNetLabel(p.directNet)}\n`
            : '') +
          p.subAccounts
            .map(sub => `  • Sub-Account (${sub.name}): ${formatNetLabel(sub.net)}`)
            .join('\n')
        : '';

    const text =
      `Passbook Statement: ${p.name} (Main Account)\n` +
      `---------------------------\n` +
      `${isOwner ? 'Paid into Business' : 'Total Given / Paid'}: ${inr(p.totalOut)}\n` +
      `${isOwner ? 'Taken from Business' : 'Total Received / Got'}: ${inr(p.totalIn)}\n` +
      `Net Status: ${statusText}\n` +
      `Total Entries: ${p.items.length}` +
      subLines;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  const targetSubForQuickAdd = activeSub ? activeSub.name : '';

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
          gap: 8,
          marginBottom: 10,
        }}
      >
        <span style={{ fontSize: '.78rem', color: 'var(--mute)', fontWeight: 600 }}>
          {isOwner ? 'Owner Capital & Drawings' : 'Main Account · Combined Total'}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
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
            <span>{copied ? 'Copied' : 'Share'}</span>
          </button>

          {!isOwner && (
            <button
              type="button"
              onClick={() => {
                if (!confirmDeleteMain) {
                  setConfirmDeleteMain(true);
                  return;
                }
                onDeleteMainAccount();
              }}
              title="Delete Main Account"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: '.74rem',
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: 8,
                background: confirmDeleteMain ? 'rgba(239,68,68,0.12)' : 'var(--bg)',
                border: `1px solid ${confirmDeleteMain ? 'var(--red)' : 'var(--line)'}`,
                color: confirmDeleteMain ? 'var(--red)' : 'var(--mute)',
                cursor: 'pointer',
              }}
            >
              <Trash2 size={12} />
              {confirmDeleteMain && (
                <span>
                  {p.items.length > 0 ? `Delete + ${p.items.length} entries?` : 'Confirm?'}
                </span>
              )}
            </button>
          )}
        </div>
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

      {/* Sub-Accounts Section */}
      <div style={{ marginBottom: 12 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 6,
          }}
        >
          <span
            style={{
              fontSize: '.72rem',
              fontWeight: 700,
              color: 'var(--mute)',
              textTransform: 'uppercase',
              letterSpacing: '.4px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <FolderTree size={12} />
            <span>Sub-Accounts ({p.subAccounts.length})</span>
          </span>
          <button
            type="button"
            onClick={onAddSubAccount}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              fontSize: '.74rem',
              fontWeight: 700,
              padding: '3px 8px',
              borderRadius: 8,
              background: 'rgba(30, 58, 138, 0.08)',
              border: '1px solid rgba(30, 58, 138, 0.2)',
              color: 'var(--accent)',
              cursor: 'pointer',
            }}
          >
            <Plus size={12} />
            <span>Add Sub-Account</span>
          </button>
        </div>

        {p.subAccounts.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {/* Filter All pill when a sub-filter is active */}
            {subFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSubFilter('all')}
                style={{
                  alignSelf: 'flex-start',
                  fontSize: '.72rem',
                  fontWeight: 600,
                  color: 'var(--accent)',
                  background: 'none',
                  border: 0,
                  padding: '2px 0',
                  cursor: 'pointer',
                }}
              >
                ← Show all {p.items.length} entries (Combined)
              </button>
            )}

            {/* Direct (Main Account) bucket if direct entries exist */}
            {p.directItems.length > 0 && (
              <div
                onClick={() => setSubFilter(subFilter === 'direct' ? 'all' : 'direct')}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: subFilter === 'direct' ? 'rgba(30,58,138,0.08)' : 'var(--card)',
                  border: `1px solid ${subFilter === 'direct' ? 'var(--accent)' : 'var(--line)'}`,
                  cursor: 'pointer',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: '.83rem' }}>
                      Main Account (Direct)
                    </span>
                  </div>
                  <div style={{ fontSize: '.7rem', color: 'var(--mute)' }}>
                    {p.directItems.length} {p.directItems.length === 1 ? 'entry' : 'entries'}
                  </div>
                </div>
                <span
                  className="num"
                  style={{
                    fontWeight: 700,
                    fontSize: '.85rem',
                    color: netColor(p.directNet),
                  }}
                >
                  {formatNetLabel(p.directNet)}
                </span>
              </div>
            )}

            {/* Sub-account rows */}
            {p.subAccounts.map(sub => {
              const isSubSelected = subFilter === sub.key;
              const isArmed = armSubKey === sub.key;
              return (
                <div
                  key={sub.key}
                  onClick={() => setSubFilter(isSubSelected ? 'all' : sub.key)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 10px',
                    marginLeft: 8,
                    borderRadius: 10,
                    background: isSubSelected ? 'rgba(30,58,138,0.08)' : 'var(--card)',
                    border: `1px solid ${isSubSelected ? 'var(--accent)' : 'var(--line)'}`,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                        fontWeight: 700,
                        fontSize: '.85rem',
                      }}
                    >
                      <span style={{ color: 'var(--mute)', fontWeight: 600 }}>↳</span>
                      <span
                        style={{
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {sub.name}
                      </span>
                      <span
                        style={{
                          fontSize: '.6rem',
                          fontWeight: 700,
                          padding: '1px 5px',
                          borderRadius: 6,
                          background: 'rgba(30, 58, 138, 0.08)',
                          color: 'var(--accent)',
                          flexShrink: 0,
                        }}
                      >
                        Sub
                      </span>
                    </div>
                    <div style={{ fontSize: '.7rem', color: 'var(--mute)', paddingLeft: 14 }}>
                      {sub.count} {sub.count === 1 ? 'entry' : 'entries'}
                      {sub.phone ? ` · ${sub.phone}` : ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span
                      className="num"
                      style={{
                        fontWeight: 700,
                        fontSize: '.84rem',
                        color: netColor(sub.net),
                      }}
                    >
                      {formatNetLabel(sub.net)}
                    </span>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        openAdd('out', p.name, sub.name);
                      }}
                      title={`Pay to ${sub.name}`}
                      style={{
                        padding: '3px 7px',
                        borderRadius: 7,
                        fontSize: '.7rem',
                        fontWeight: 700,
                        background: 'rgba(239, 68, 68, 0.08)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        color: 'var(--red)',
                        cursor: 'pointer',
                      }}
                    >
                      -
                    </button>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        openAdd('in', p.name, sub.name);
                      }}
                      title={`Receive from ${sub.name}`}
                      style={{
                        padding: '3px 7px',
                        borderRadius: 7,
                        fontSize: '.7rem',
                        fontWeight: 700,
                        background: 'rgba(34, 197, 94, 0.08)',
                        border: '1px solid rgba(34, 197, 94, 0.25)',
                        color: 'var(--green)',
                        cursor: 'pointer',
                      }}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        if (!isArmed) {
                          setArmSubKey(sub.key);
                          return;
                        }
                        if (isSubSelected) setSubFilter('all');
                        setArmSubKey(null);
                        onDeleteSubAccount(sub.name);
                      }}
                      title={`Delete Sub-Account ${sub.name}`}
                      style={{
                        padding: '3px 5px',
                        borderRadius: 7,
                        fontSize: '.68rem',
                        fontWeight: 700,
                        background: isArmed ? 'rgba(239,68,68,0.12)' : 'none',
                        border: isArmed ? '1px solid var(--red)' : 0,
                        color: isArmed ? 'var(--red)' : 'var(--mute)',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 2,
                      }}
                    >
                      {isArmed ? (
                        <span>{sub.count > 0 ? `Del + ${sub.count}?` : 'Del?'}</span>
                      ) : (
                        <Trash2 size={12} />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dual action buttons */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button
          type="button"
          onClick={() => openAdd('out', p.name, targetSubForQuickAdd)}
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
          {isOwner
            ? '- Take Money from Biz'
            : activeSub
            ? `Pay · ${activeSub.name}`
            : 'Pay (Main Account)'}
        </button>
        <button
          type="button"
          onClick={() => openAdd('in', p.name, targetSubForQuickAdd)}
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
          {isOwner
            ? '+ Put Money into Biz'
            : activeSub
            ? `Receive · ${activeSub.name}`
            : 'Receive (Main Account)'}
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
        Transactions · {p.name}
        {subFilter === 'direct'
          ? ' · Main Account (Direct)'
          : activeSub
          ? ` → ${activeSub.name}`
          : ''}
      </div>

      {visibleItems.length === 0 ? (
        <div style={{ fontSize: '.8rem', color: 'var(--mute)', padding: '10px 0' }}>
          No entries recorded yet.
        </div>
      ) : (
        [...visibleItems].reverse().map(e => {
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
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
                  {e.subAccount && (
                    <span
                      style={{
                        fontSize: '.68rem',
                        fontWeight: 600,
                        padding: '1px 6px',
                        borderRadius: 8,
                        background: 'rgba(30, 58, 138, 0.08)',
                        color: 'var(--accent)',
                      }}
                    >
                      ↳ {e.subAccount}
                    </span>
                  )}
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
        })
      )}
    </div>
  );
}
