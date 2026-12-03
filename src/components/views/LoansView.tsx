'use client';

import { useState } from 'react';
import {
  FolderKanban,
  User,
  Check,
  Trash2,
  Pencil,
  Search,
  Copy,
  CheckCheck,
  Plus,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { formatDDMMYYYY, inr } from '@/lib/store';
import { Card, ListRow } from '@/components/ui';
import AddPartySheet, { type LedgerCreateMode } from '@/components/sheets/AddPartySheet';
import type { CategorySummary, Entry, EntryType, PartySummary } from '@/lib/types';

function isOwnerParty(partyKey: string): boolean {
  return partyKey.includes('owner') || partyKey.includes('myself');
}

function formatNetLabel(netVal: number, isOwner: boolean): string {
  if (Math.abs(netVal) < 0.005) return 'Settled ✓';
  if (isOwner) {
    return netVal < 0 ? `Biz owes ${inr(-netVal)}` : `You owe ${inr(netVal)}`;
  }
  return netVal > 0 ? `+${inr(netVal)}` : `-${inr(Math.abs(netVal))}`;
}

function netColor(netVal: number, isOwner: boolean): string {
  if (Math.abs(netVal) < 0.005) return 'var(--green)';
  if (isOwner) return netVal < 0 ? 'var(--green)' : 'var(--red)';
  return netVal > 0 ? 'var(--green)' : 'var(--red)';
}

export default function LoansView({
  openAdd,
  openEdit,
}: {
  openAdd: (type: EntryType, category?: string, party?: string) => void;
  openEdit: (entry: Entry) => void;
}) {
  const { categories, parties, deleteEntry, deleteCategory, deleteParty } = useKhata();
  const [openCatKey, setOpenCatKey] = useState<string | null>(null);
  const [openPartyKey, setOpenPartyKey] = useState<string | null>(null);
  const [armEntryId, setArmEntryId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [addMode, setAddMode] = useState<LedgerCreateMode>('category');
  const [addInitialCategory, setAddInitialCategory] = useState('');

  // Exclude Owner/Myself parties from receivables/payables totals
  const nonOwnerParties = parties.filter(p => !isOwnerParty(p.key));

  const rec = nonOwnerParties
    .filter(p => p.net > 0.004)
    .reduce((n, p) => n + p.net, 0);

  const pay = nonOwnerParties
    .filter(p => p.net < -0.004)
    .reduce((n, p) => n - p.net, 0);

  function handleDelEntry(id: number) {
    if (armEntryId !== id) {
      setArmEntryId(id);
      return;
    }
    deleteEntry(id);
    setArmEntryId(null);
  }

  function openCreateSheet(mode: LedgerCreateMode, initialCategory = '') {
    setAddMode(mode);
    setAddInitialCategory(initialCategory);
    setAddSheetOpen(true);
  }

  const q = search.trim().toLowerCase();
  const filteredCategories = categories.filter(
    cat =>
      !q ||
      cat.name.toLowerCase().includes(q) ||
      cat.parties.some(
        p => p.name.toLowerCase().includes(q) || (p.phone && p.phone.includes(q))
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
          <h2 style={{ fontWeight: 800, fontSize: '1.4rem', margin: 0 }}>
            Categories &amp; Parties
          </h2>
          <div style={{ fontSize: '.76rem', color: 'var(--mute)', marginTop: 2 }}>
            {categories.length} {categories.length === 1 ? 'Category' : 'Categories'} ·{' '}
            {parties.length} {parties.length === 1 ? 'Party' : 'Parties'}
          </div>
        </div>
      </div>

      {/* Summary card for receivables / payables across parties */}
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

      {/* 2-Button Creation Bar: Category vs Party */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button
          type="button"
          onClick={() => openCreateSheet('category')}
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
          <FolderKanban size={15} />
          <span>+ Category</span>
        </button>

        <button
          type="button"
          onClick={() => openCreateSheet('party')}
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
          <User size={15} />
          <span>+ Party</span>
        </button>
      </div>

      {/* Search Input */}
      {(categories.length > 1 || parties.length > 2) && (
        <div style={{ position: 'relative', marginBottom: 10 }}>
          <Search
            size={15}
            style={{ position: 'absolute', left: 12, top: 12, color: 'var(--mute)' }}
          />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search Category, Party, or phone..."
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

      {categories.length === 0 ? (
        <div style={{ textAlign: 'center', color: 'var(--mute)', padding: '48px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <FolderKanban size={48} strokeWidth={1.5} color="var(--mute)" />
          </div>
          <div style={{ fontWeight: 600 }}>No Categories yet.</div>
          <div style={{ fontSize: '.85rem', marginTop: 4 }}>
            Tap <b>+ Category</b> above to create your first category, then add parties inside it.
          </div>
        </div>
      ) : filteredCategories.length === 0 ? (
        <div style={{ textAlign: 'center', color: 'var(--mute)', padding: '32px 16px', fontSize: '.88rem' }}>
          No matching Categories or Parties.
        </div>
      ) : (
        <Card>
          {filteredCategories.map((cat, i) => {
            const settled = Math.abs(cat.net) < 0.005;
            const hasMatchingPartySearch =
              Boolean(q) &&
              cat.parties.some(
                p => p.name.toLowerCase().includes(q) || (p.phone && p.phone.includes(q))
              );
            const isOpen = openCatKey === cat.key || hasMatchingPartySearch;
            const hue = [...cat.name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

            return (
              <div key={cat.key}>
                <ListRow
                  icon={
                    <span
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 12,
                        background: `hsl(${hue} 55% 50% / .16)`,
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 800,
                        color: `hsl(${hue} 55% 36%)`,
                        fontSize: '1rem',
                      }}
                    >
                      {cat.name[0].toUpperCase()}
                    </span>
                  }
                  title={
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span>{cat.name}</span>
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
                        {cat.parties.length} {cat.parties.length === 1 ? 'party' : 'parties'}
                      </span>
                    </span>
                  }
                  sub={
                    cat.count === 0 ? (
                      <span>
                        {cat.parties.length === 0
                          ? 'No parties yet'
                          : 'No entries recorded yet'}
                      </span>
                    ) : settled ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Check size={13} strokeWidth={2.5} color="var(--green)" /> Settled · {cat.count}{' '}
                        {cat.count === 1 ? 'entry' : 'entries'}
                      </span>
                    ) : (
                      <span>
                        {cat.net > 0 ? 'Net receivable' : 'Net payable'} · {cat.count}{' '}
                        {cat.count === 1 ? 'entry' : 'entries'}
                      </span>
                    )
                  }
                  style={{
                    borderBottom:
                      i < filteredCategories.length - 1 || isOpen ? '1px solid var(--line)' : 'none',
                  }}
                  onClick={() => setOpenCatKey(openCatKey === cat.key ? null : cat.key)}
                  right={
                    <span
                      className="num"
                      style={{
                        fontWeight: 700,
                        fontSize: '.95rem',
                        color:
                          cat.count === 0
                            ? 'var(--mute)'
                            : settled
                            ? 'var(--green)'
                            : cat.net > 0
                            ? 'var(--green)'
                            : 'var(--red)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                      }}
                    >
                      {cat.count === 0 ? (
                        '—'
                      ) : settled ? (
                        <Check size={18} strokeWidth={2.5} color="var(--green)" />
                      ) : (
                        inr(Math.abs(cat.net))
                      )}
                    </span>
                  }
                />
                {isOpen && (
                  <CategoryDetails
                    cat={cat}
                    searchQuery={q}
                    openPartyKey={openPartyKey}
                    setOpenPartyKey={setOpenPartyKey}
                    armEntryId={armEntryId}
                    onDelEntry={handleDelEntry}
                    onDeleteCategory={() => {
                      deleteCategory(cat.name);
                      setOpenCatKey(null);
                    }}
                    onDeleteParty={partyName => deleteParty(cat.name, partyName)}
                    openAdd={openAdd}
                    openEdit={openEdit}
                    onAddParty={() => openCreateSheet('party', cat.name)}
                  />
                )}
              </div>
            );
          })}
        </Card>
      )}

      {/* Create Category / Party Sheet */}
      <AddPartySheet
        open={addSheetOpen}
        initialMode={addMode}
        initialCategory={addInitialCategory}
        onClose={() => {
          setAddSheetOpen(false);
          setAddInitialCategory('');
        }}
      />
    </div>
  );
}

function CategoryDetails({
  cat,
  searchQuery,
  openPartyKey,
  setOpenPartyKey,
  armEntryId,
  onDelEntry,
  onDeleteCategory,
  onDeleteParty,
  openAdd,
  openEdit,
  onAddParty,
}: {
  cat: CategorySummary;
  searchQuery: string;
  openPartyKey: string | null;
  setOpenPartyKey: (k: string | null) => void;
  armEntryId: number | null;
  onDelEntry: (id: number) => void;
  onDeleteCategory: () => void;
  onDeleteParty: (partyName: string) => void;
  openAdd: (type: EntryType, category?: string, party?: string) => void;
  openEdit: (entry: Entry) => void;
  onAddParty: () => void;
}) {
  const [copiedCat, setCopiedCat] = useState(false);
  const [confirmDeleteCat, setConfirmDeleteCat] = useState(false);
  const [armPartyKey, setArmPartyKey] = useState<string | null>(null);
  const settled = Math.abs(cat.net) < 0.005;

  const visibleParties = searchQuery
    ? cat.parties.filter(
        p =>
          cat.name.toLowerCase().includes(searchQuery) ||
          p.name.toLowerCase().includes(searchQuery) ||
          (p.phone && p.phone.includes(searchQuery))
      )
    : cat.parties;

  function copyCategorySummary() {
    const partyLines =
      cat.parties.length > 0
        ? '\nParties:\n' +
          cat.parties
            .map(
              p =>
                `  • ${p.name}: ${formatNetLabel(p.net, isOwnerParty(p.key))} (${p.count} entries)`
            )
            .join('\n')
        : '';

    const text =
      `Category Statement: ${cat.name}\n` +
      `---------------------------\n` +
      `Total Paid: ${inr(cat.totalOut)}\n` +
      `Total Got: ${inr(cat.totalIn)}\n` +
      `Net Balance: ${
        settled ? 'Settled' : cat.net > 0 ? `+${inr(cat.net)}` : `-${inr(Math.abs(cat.net))}`
      }\n` +
      `Parties: ${cat.parties.length} · Entries: ${cat.count}` +
      partyLines;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedCat(true);
      setTimeout(() => setCopiedCat(false), 2000);
    }
  }

  return (
    <div
      style={{
        padding: '10px 14px 14px',
        borderBottom: '1px solid var(--line)',
        background: 'rgba(0,0,0,0.015)',
      }}
    >
      {/* Category Header Row */}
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
          Category Summary · {cat.count} {cat.count === 1 ? 'entry' : 'entries'}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={copyCategorySummary}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '.75rem',
              padding: '3px 8px',
              borderRadius: 8,
              background: 'var(--bg)',
              border: '1px solid var(--line)',
              color: copiedCat ? 'var(--green)' : 'var(--mute)',
              cursor: 'pointer',
            }}
          >
            {copiedCat ? <CheckCheck size={12} /> : <Copy size={12} />}
            <span>{copiedCat ? 'Copied' : 'Share'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!confirmDeleteCat) {
                setConfirmDeleteCat(true);
                return;
              }
              onDeleteCategory();
            }}
            title="Delete Category"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '.74rem',
              fontWeight: 700,
              padding: '3px 8px',
              borderRadius: 8,
              background: confirmDeleteCat ? 'rgba(239,68,68,0.12)' : 'var(--bg)',
              border: `1px solid ${confirmDeleteCat ? 'var(--red)' : 'var(--line)'}`,
              color: confirmDeleteCat ? 'var(--red)' : 'var(--mute)',
              cursor: 'pointer',
            }}
          >
            <Trash2 size={12} />
            {confirmDeleteCat && (
              <span>
                {cat.parties.length > 0
                  ? `Delete + ${cat.parties.length} parties?`
                  : 'Confirm?'}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Category 3-Column Summary */}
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
          <div style={{ fontSize: '.68rem', color: 'var(--mute)', textTransform: 'uppercase', letterSpacing: '.4px' }}>
            Total Paid
          </div>
          <div className="num" style={{ fontWeight: 700, fontSize: '.9rem', color: 'var(--red)', marginTop: 1 }}>
            {inr(cat.totalOut)}
          </div>
        </div>
        <div style={{ borderLeft: '1px solid var(--line)', borderRight: '1px solid var(--line)' }}>
          <div style={{ fontSize: '.68rem', color: 'var(--mute)', textTransform: 'uppercase', letterSpacing: '.4px' }}>
            Total Got
          </div>
          <div className="num" style={{ fontWeight: 700, fontSize: '.9rem', color: 'var(--green)', marginTop: 1 }}>
            {inr(cat.totalIn)}
          </div>
        </div>
        <div>
          <div style={{ fontSize: '.68rem', color: 'var(--mute)', textTransform: 'uppercase', letterSpacing: '.4px' }}>
            Net
          </div>
          <div
            className="num"
            style={{
              fontWeight: 700,
              fontSize: '.9rem',
              color: settled ? 'var(--green)' : cat.net > 0 ? 'var(--green)' : 'var(--red)',
              marginTop: 1,
            }}
          >
            {settled ? 'Settled ✓' : cat.net > 0 ? `+${inr(cat.net)}` : `-${inr(Math.abs(cat.net))}`}
          </div>
        </div>
      </div>

      {/* Parties under Category */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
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
          <User size={12} />
          <span>Parties ({cat.parties.length})</span>
        </span>
        <button
          type="button"
          onClick={onAddParty}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 3,
            fontSize: '.74rem',
            fontWeight: 700,
            padding: '4px 9px',
            borderRadius: 8,
            background: 'rgba(30, 58, 138, 0.08)',
            border: '1px solid rgba(30, 58, 138, 0.2)',
            color: 'var(--accent)',
            cursor: 'pointer',
          }}
        >
          <Plus size={12} />
          <span>Add Party</span>
        </button>
      </div>

      {visibleParties.length === 0 ? (
        <div
          style={{
            fontSize: '.82rem',
            color: 'var(--mute)',
            padding: '14px 12px',
            textAlign: 'center',
            background: 'var(--card)',
            borderRadius: 10,
            border: '1px dashed var(--line)',
          }}
        >
          No parties in this category yet. Tap <b>+ Add Party</b> to record entries.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {visibleParties.map(party => {
            const owner = isOwnerParty(party.key);
            const isPartyOpen = openPartyKey === party.compositeKey;
            const isArmed = armPartyKey === party.compositeKey;

            return (
              <div
                key={party.compositeKey}
                style={{
                  borderRadius: 12,
                  background: 'var(--card)',
                  border: `1px solid ${isPartyOpen ? 'var(--accent)' : 'var(--line)'}`,
                  overflow: 'hidden',
                }}
              >
                {/* Party Summary Row */}
                <div
                  onClick={() =>
                    setOpenPartyKey(isPartyOpen ? null : party.compositeKey)
                  }
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 12px',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontWeight: 700,
                        fontSize: '.9rem',
                      }}
                    >
                      <span
                        style={{
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {party.name}
                      </span>
                      {owner && (
                        <span
                          style={{
                            fontSize: '.62rem',
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: 8,
                            background: 'rgba(59, 130, 246, 0.14)',
                            color: 'var(--accent)',
                            flexShrink: 0,
                          }}
                        >
                          Owner
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '.72rem', color: 'var(--mute)', marginTop: 1 }}>
                      {party.count} {party.count === 1 ? 'entry' : 'entries'}
                      {party.phone ? ` · ${party.phone}` : ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span
                      className="num"
                      style={{
                        fontWeight: 700,
                        fontSize: '.84rem',
                        color: netColor(party.net, owner),
                      }}
                    >
                      {formatNetLabel(party.net, owner)}
                    </span>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        openAdd('out', cat.name, party.name);
                      }}
                      title={`Cash OUT to ${party.name}`}
                      style={{
                        padding: '3px 8px',
                        borderRadius: 7,
                        fontSize: '.74rem',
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
                        openAdd('in', cat.name, party.name);
                      }}
                      title={`Cash IN from ${party.name}`}
                      style={{
                        padding: '3px 8px',
                        borderRadius: 7,
                        fontSize: '.74rem',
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
                          setArmPartyKey(party.compositeKey);
                          return;
                        }
                        if (isPartyOpen) setOpenPartyKey(null);
                        setArmPartyKey(null);
                        onDeleteParty(party.name);
                      }}
                      title={`Delete Party ${party.name}`}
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
                        <span>{party.count > 0 ? `Del + ${party.count}?` : 'Del?'}</span>
                      ) : (
                        <Trash2 size={12} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Party Ledger */}
                {isPartyOpen && (
                  <PartyLedger
                    party={party}
                    isOwner={owner}
                    armEntryId={armEntryId}
                    onDelEntry={onDelEntry}
                    openAdd={openAdd}
                    openEdit={openEdit}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PartyLedger({
  party,
  isOwner,
  armEntryId,
  onDelEntry,
  openAdd,
  openEdit,
}: {
  party: PartySummary;
  isOwner: boolean;
  armEntryId: number | null;
  onDelEntry: (id: number) => void;
  openAdd: (type: EntryType, category?: string, party?: string) => void;
  openEdit: (entry: Entry) => void;
}) {
  const [copied, setCopied] = useState(false);
  const settled = Math.abs(party.net) < 0.005;

  function copyPartySummary() {
    let statusText = 'Fully Settled';
    if (!settled) {
      if (isOwner) {
        statusText =
          party.net < 0
            ? `Business owes you ${inr(-party.net)}`
            : `You owe business ${inr(party.net)}`;
      } else {
        statusText =
          party.net > 0
            ? `They owe you ${inr(party.net)}`
            : `You owe them ${inr(Math.abs(party.net))}`;
      }
    }

    const text =
      `Passbook Statement: ${party.name} (${party.category})\n` +
      `---------------------------\n` +
      `${isOwner ? 'Paid into Business' : 'Total Given / Paid'}: ${inr(party.totalOut)}\n` +
      `${isOwner ? 'Taken from Business' : 'Total Received / Got'}: ${inr(party.totalIn)}\n` +
      `Net Status: ${statusText}\n` +
      `Total Entries: ${party.items.length}`;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div
      style={{
        padding: '10px 12px 12px',
        borderTop: '1px solid var(--line)',
        background: 'rgba(30, 58, 138, 0.02)',
      }}
    >
      {/* Share + Quick Action Row */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
        }}
      >
        <span style={{ fontSize: '.72rem', fontWeight: 700, color: 'var(--mute)', textTransform: 'uppercase' }}>
          {party.category} → {party.name}
        </span>
        <button
          type="button"
          onClick={copyPartySummary}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: '.72rem',
            padding: '2px 7px',
            borderRadius: 7,
            background: 'var(--bg)',
            border: '1px solid var(--line)',
            color: copied ? 'var(--green)' : 'var(--mute)',
            cursor: 'pointer',
          }}
        >
          {copied ? <CheckCheck size={11} /> : <Copy size={11} />}
          <span>{copied ? 'Copied' : 'Share'}</span>
        </button>
      </div>

      {/* Dual action buttons for this Party */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <button
          type="button"
          onClick={() => openAdd('out', party.category, party.name)}
          style={{
            flex: 1,
            padding: '8px 6px',
            borderRadius: 10,
            background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            color: 'var(--red)',
            fontWeight: 700,
            fontSize: '.8rem',
            cursor: 'pointer',
          }}
        >
          {isOwner ? '- Take from Biz' : `Pay · ${party.name}`}
        </button>
        <button
          type="button"
          onClick={() => openAdd('in', party.category, party.name)}
          style={{
            flex: 1,
            padding: '8px 6px',
            borderRadius: 10,
            background: 'rgba(34, 197, 94, 0.08)',
            border: '1px solid rgba(34, 197, 94, 0.25)',
            color: 'var(--green)',
            fontWeight: 700,
            fontSize: '.8rem',
            cursor: 'pointer',
          }}
        >
          {isOwner ? '+ Put into Biz' : `Receive · ${party.name}`}
        </button>
      </div>

      {/* Transactions */}
      {party.items.length === 0 ? (
        <div style={{ fontSize: '.78rem', color: 'var(--mute)', padding: '6px 0' }}>
          No entries recorded for {party.name} yet.
        </div>
      ) : (
        [...party.items].reverse().map(e => {
          const isIn = e.type === 'in';
          return (
            <div
              key={e.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                padding: '7px 0',
                fontSize: '.84rem',
                borderTop: '1px solid var(--line)',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontWeight: 600,
                      color: isIn ? 'var(--green)' : 'var(--red)',
                      fontSize: '.8rem',
                    }}
                  >
                    {isIn ? 'Cash IN' : 'Cash OUT'}
                  </span>
                  <span
                    style={{
                      fontSize: '.66rem',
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
                <div style={{ color: 'var(--mute)', fontSize: '.74rem', marginTop: 2 }}>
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
                    fontSize: '.9rem',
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
                    color: armEntryId === e.id ? 'var(--red)' : 'var(--mute)',
                    padding: '4px 6px',
                    fontSize: '.76rem',
                    fontWeight: 600,
                    background: 'none',
                    border: 0,
                    cursor: 'pointer',
                  }}
                >
                  {armEntryId === e.id ? <span>Sure?</span> : <Trash2 size={13} />}
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
