'use client';

import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCheck,
  ChevronDown,
  Copy,
  FileText,
  FolderKanban,
  Paperclip,
  Pencil,
  Phone,
  Plus,
  Search,
  Share2,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { hasEntryReceipt } from '@/lib/receipts';
import { formatDDMMYYYY, inr } from '@/lib/store';
import { sharePartyPdfToWhatsApp } from '@/lib/partyPdf';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Seg } from '@/components/ui';
import AddPartySheet, { type LedgerCreateMode } from '@/components/sheets/AddPartySheet';
import type { CategorySummary, Entry, EntryType, PartySummary } from '@/lib/types';

function isOwnerParty(partyKey: string): boolean {
  return partyKey.includes('owner') || partyKey.includes('myself');
}

function formatNetLabel(netVal: number, isOwner: boolean): string {
  if (Math.abs(netVal) < 0.005) return 'Settled';
  if (isOwner) {
    return netVal < 0 ? `Biz owes ${inr(-netVal)}` : `You owe ${inr(netVal)}`;
  }
  return netVal > 0 ? `Owes you ${inr(netVal)}` : `You owe ${inr(Math.abs(netVal))}`;
}

function netColor(netVal: number, isOwner: boolean): string {
  if (Math.abs(netVal) < 0.005) return 'var(--emerald)';
  if (isOwner) return netVal < 0 ? 'var(--emerald)' : 'var(--rose)';
  return netVal > 0 ? 'var(--emerald)' : 'var(--rose)';
}

export default function LoansView({
  openAdd,
  openEdit,
  onViewReceipt,
  onOpenStatement,
}: {
  openAdd: (type: EntryType, category?: string, party?: string) => void;
  openEdit: (entry: Entry) => void;
  onViewReceipt?: (entry: Entry) => void;
  onOpenStatement?: (category?: string, party?: string) => void;
}) {
  const { categories, parties, deleteEntry, deleteCategory, deleteParty } = useKhata();
  const [subView, setSubView] = useState<'accounts' | 'groups'>('accounts');
  const [groupSearch, setGroupSearch] = useState('');
  const [selectedCatKey, setSelectedCatKey] = useState<string>('all');
  const [openPartyKey, setOpenPartyKey] = useState<string | null>(null);
  const [armEntryId, setArmEntryId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [addMode, setAddMode] = useState<LedgerCreateMode>('party');
  const [addInitialCategory, setAddInitialCategory] = useState('');
  const [editPartyTarget, setEditPartyTarget] = useState<PartySummary | null>(null);
  const [partyToDelete, setPartyToDelete] = useState<PartySummary | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<CategorySummary | null>(null);
  const [copiedCatKey, setCopiedCatKey] = useState<string | null>(null);

  const activeCategory = useMemo(
    () =>
      selectedCatKey === 'all'
        ? null
        : categories.find(c => c.key === selectedCatKey) || null,
    [categories, selectedCatKey]
  );

  // Scope parties to selected category (or all parties)
  const scopedParties = useMemo(() => {
    const base = activeCategory ? activeCategory.parties : parties;
    return [...base].sort((a, b) => {
      const aOwner = isOwnerParty(a.key);
      const bOwner = isOwnerParty(b.key);
      if (aOwner !== bOwner) return aOwner ? -1 : 1;
      return (
        b.count - a.count ||
        Math.abs(b.net) - Math.abs(a.net) ||
        a.name.localeCompare(b.name)
      );
    });
  }, [activeCategory, parties]);

  // Exclude Owner/Myself parties from receivables/payables totals
  const nonOwnerParties = scopedParties.filter(p => !isOwnerParty(p.key));

  const rec = nonOwnerParties
    .filter(p => p.net > 0.004)
    .reduce((n, p) => n + p.net, 0);

  const pay = nonOwnerParties
    .filter(p => p.net < -0.004)
    .reduce((n, p) => n - p.net, 0);

  const q = search.trim().toLowerCase();
  const filteredParties = useMemo(() => {
    if (!q) return scopedParties;
    return scopedParties.filter(
      p =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.phone && p.phone.includes(q))
    );
  }, [scopedParties, q]);

  const gq = groupSearch.trim().toLowerCase();
  const filteredGroups = useMemo(() => {
    if (!gq) return categories;
    return categories.filter(
      c =>
        c.name.toLowerCase().includes(gq) ||
        c.parties.some(p => p.name.toLowerCase().includes(gq))
    );
  }, [categories, gq]);

  function handleDelEntry(id: number) {
    if (armEntryId !== id) {
      setArmEntryId(id);
      return;
    }
    deleteEntry(id);
    setArmEntryId(null);
  }

  function openCreateSheet(mode: LedgerCreateMode, initialCategory = '') {
    setEditPartyTarget(null);
    setAddMode(mode);
    setAddInitialCategory(initialCategory);
    setAddSheetOpen(true);
  }

  function openEditAccountSheet(party: PartySummary) {
    setEditPartyTarget(party);
    setAddMode('party');
    setAddInitialCategory(party.category);
    setAddSheetOpen(true);
  }

  function copyCategorySummary(cat: CategorySummary) {
    const settled = Math.abs(cat.net) < 0.005;
    const partyLines =
      cat.parties.length > 0
        ? '\nAccounts:\n' +
          cat.parties
            .map(
              p =>
                `  • ${p.name}: ${formatNetLabel(p.net, isOwnerParty(p.key))} (${p.count} entries)`
            )
            .join('\n')
        : '';

    const text =
      `Group Statement: ${cat.name}\n` +
      `---------------------------\n` +
      `Total Paid: ${inr(cat.totalOut)}\n` +
      `Total Got: ${inr(cat.totalIn)}\n` +
      `Net Balance: ${
        settled ? 'Settled' : cat.net > 0 ? `+${inr(cat.net)}` : `-${inr(Math.abs(cat.net))}`
      }\n` +
      `Accounts: ${cat.parties.length} · Entries: ${cat.count}` +
      partyLines;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedCatKey(cat.key);
      setTimeout(() => setCopiedCatKey(prev => (prev === cat.key ? null : prev)), 2000);
    }
  }

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--foreground)] m-0">
            {subView === 'groups' ? 'Groups' : 'Accounts'}
          </h1>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5 mb-0">
            {subView === 'groups'
              ? `${categories.length} ${categories.length === 1 ? 'group' : 'groups'} organizing ${parties.length} ${parties.length === 1 ? 'account' : 'accounts'}`
              : `${parties.length} ${parties.length === 1 ? 'account' : 'accounts'} across ${categories.length} ${categories.length === 1 ? 'group' : 'groups'} · Tap any account to view ledger`}
          </p>
        </div>
      </div>

      {/* View Switcher: Accounts vs Groups */}
      <div className="sticky top-0 z-10 -mx-4 px-4 pt-1 pb-2 bg-[var(--background)]">
        <Seg
          value={subView}
          onChange={setSubView}
          options={[
            { v: 'accounts', label: `Accounts (${parties.length})` },
            { v: 'groups', label: `Groups (${categories.length})` },
          ]}
        />
      </div>

      {subView === 'groups' ? (
        <div className="space-y-4">
          {/* Primary Action: Create New Group */}
          <Button
            variant="default"
            size="lg"
            className="w-full"
            onClick={() => openCreateSheet('category')}
          >
            <Plus size={16} />
            <span>Create New Group</span>
          </Button>

          {/* Group Search Bar */}
          {categories.length > 0 && (
            <div className="relative flex items-center">
              <Search
                size={15}
                className="absolute left-3 text-[var(--muted-foreground)] pointer-events-none"
              />
              <input
                value={groupSearch}
                onChange={e => setGroupSearch(e.target.value)}
                placeholder="Search groups or accounts inside..."
                className="w-full h-10 pl-9 pr-9 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)] focus:ring-2 focus:ring-[var(--ring)]/10 transition-all"
              />
              {groupSearch && (
                <button
                  type="button"
                  onClick={() => setGroupSearch('')}
                  aria-label="Clear group search"
                  className="absolute right-2.5 p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}

          {/* Groups List */}
          {categories.length === 0 ? (
            <EmptyState
              icon={<FolderKanban size={22} />}
              title="No groups created yet"
              description="Create groups like Customers, Suppliers, Staff, or Expenses to organize your accounts."
              action={
                <Button
                  variant="default"
                  size="md"
                  onClick={() => openCreateSheet('category')}
                >
                  <Plus size={15} />
                  Create first group
                </Button>
              }
            />
          ) : filteredGroups.length === 0 ? (
            <EmptyState
              icon={<Search size={20} />}
              title="No matching groups"
              description="Try a different group name or account name."
              action={
                <Button variant="outline" size="sm" onClick={() => setGroupSearch('')}>
                  Clear search
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredGroups.map(group => {
                const isCopied = copiedCatKey === group.key;
                const settled = Math.abs(group.net) < 0.005;
                return (
                  <Card key={group.key} className="p-3.5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[var(--accent-surface)] text-[var(--accent-foreground)] grid place-items-center shrink-0">
                          <FolderKanban size={16} />
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[var(--foreground)] truncate">
                            {group.name}
                          </div>
                          <div className="text-[11px] text-[var(--muted-foreground)]">
                            {group.parties.length}{' '}
                            {group.parties.length === 1 ? 'account' : 'accounts'} ·{' '}
                            {group.count} {group.count === 1 ? 'entry' : 'entries'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {onOpenStatement && (
                          <button
                            type="button"
                            onClick={() => onOpenStatement(group.name)}
                            title={`View statement for ${group.name}`}
                            className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
                          >
                            <FileText size={12} />
                            <span>Statement</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => copyCategorySummary(group)}
                          title={`Copy ${group.name} summary`}
                          className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
                        >
                          {isCopied ? (
                            <CheckCheck size={12} className="text-[var(--emerald)]" />
                          ) : (
                            <Copy size={12} />
                          )}
                          <span>{isCopied ? 'Copied' : 'Copy'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCategoryToDelete(group)}
                          title={`Delete Group ${group.name}`}
                          aria-label={`Delete Group ${group.name}`}
                          className="h-7 w-7 rounded-lg inline-flex items-center justify-center bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--rose)] hover:border-[var(--rose-border)] transition-colors"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-[var(--background)] border border-[var(--border)] rounded-xl p-2.5 text-center">
                      <div>
                        <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
                          Paid Out
                        </div>
                        <div className="num font-bold text-sm mt-0.5" style={{ color: 'var(--rose)' }}>
                          {inr(group.totalOut)}
                        </div>
                      </div>
                      <div className="border-x border-[var(--border)]">
                        <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
                          Got In
                        </div>
                        <div className="num font-bold text-sm mt-0.5" style={{ color: 'var(--emerald)' }}>
                          {inr(group.totalIn)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
                          Net
                        </div>
                        <div
                          className="num font-bold text-sm mt-0.5"
                          style={{
                            color: settled
                              ? 'var(--emerald)'
                              : group.net > 0
                              ? 'var(--emerald)'
                              : 'var(--rose)',
                          }}
                        >
                          {settled
                            ? 'Settled'
                            : group.net > 0
                            ? `+${inr(group.net)}`
                            : `-${inr(Math.abs(group.net))}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => openCreateSheet('party', group.name)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-foreground)] hover:underline"
                      >
                        <UserPlus size={13} />
                        <span>Add Account</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCatKey(group.key);
                          setCopiedCatKey(null);
                          setSubView('accounts');
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-[var(--muted)] text-[var(--foreground)] hover:opacity-90 transition-opacity"
                      >
                        <Users size={12} />
                        <span>View Accounts ({group.parties.length})</span>
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>

      {/* Summary Cards: You'll Get vs You Owe */}
      <div className="grid grid-cols-2 gap-2.5">
        <Card className="p-3.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-[var(--muted-foreground)]">
              You&apos;ll Get
            </span>
            <span className="w-6 h-6 rounded-lg bg-[var(--emerald-soft)] text-[var(--emerald)] grid place-items-center">
              <ArrowDownLeft size={14} />
            </span>
          </div>
          <div className="num text-lg font-bold" style={{ color: 'var(--emerald)' }}>
            {inr(rec)}
          </div>
          <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate">
            {activeCategory ? `In ${activeCategory.name}` : 'Owed to you'}
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-[var(--muted-foreground)]">
              You Owe
            </span>
            <span className="w-6 h-6 rounded-lg bg-[var(--rose-soft)] text-[var(--rose)] grid place-items-center">
              <ArrowUpRight size={14} />
            </span>
          </div>
          <div className="num text-lg font-bold" style={{ color: 'var(--rose)' }}>
            {inr(pay)}
          </div>
          <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate">
            {activeCategory ? `In ${activeCategory.name}` : 'Pending to pay back'}
          </div>
        </Card>
      </div>

      {/* Primary Action: Add New Account (Categories are secondary tags/filters) */}
      <Button
        variant="default"
        size="lg"
        className="w-full"
        onClick={() => openCreateSheet('party', activeCategory?.name || '')}
      >
        <UserPlus size={16} />
        <span>
          {activeCategory ? `Add Account to ${activeCategory.name}` : 'Add New Account'}
        </span>
      </Button>

      {/* Group Filter Chips — How you classify & treat different parties */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
            Filter by Group
          </span>
          <Button
            variant="outline"
            size="xs"
            onClick={() => openCreateSheet('category')}
          >
            <Plus size={12} />
            <span>New Group</span>
          </Button>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          <button
            type="button"
            onClick={() => {
              setSelectedCatKey('all');
              setCopiedCatKey(null);
            }}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              !activeCategory
                ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
            }`}
          >
            <span>All Accounts</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                !activeCategory
                  ? 'bg-white/20 text-[var(--primary-foreground)]'
                  : 'bg-[var(--muted)] text-[var(--muted-foreground)]'
              }`}
            >
              {parties.length}
            </span>
          </button>

          {categories.map(cat => {
            const isSelected = activeCategory?.key === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => {
                  setSelectedCatKey(cat.key);
                  setCopiedCatKey(null);
                }}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  isSelected
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                }`}
              >
                <span>{cat.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isSelected
                      ? 'bg-white/20 text-[var(--primary-foreground)]'
                      : 'bg-[var(--muted)] text-[var(--muted-foreground)]'
                  }`}
                >
                  {cat.parties.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Category Summary & Management Bar */}
      {activeCategory && (
        <Card className="p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <FolderKanban size={14} className="text-[var(--accent-foreground)] shrink-0" />
                <span className="font-semibold text-sm text-[var(--foreground)] truncate">
                  {activeCategory.name}
                </span>
              </div>
              <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                {activeCategory.parties.length}{' '}
                {activeCategory.parties.length === 1 ? 'account' : 'accounts'} ·{' '}
                {activeCategory.count} {activeCategory.count === 1 ? 'entry' : 'entries'}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenStatement && (
                <button
                  type="button"
                  onClick={() => onOpenStatement(activeCategory.name)}
                  title={`View statement for ${activeCategory.name}`}
                  className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
                >
                  <FileText size={12} />
                  <span>Statement</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => copyCategorySummary(activeCategory)}
                className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
              >
                {copiedCatKey === activeCategory.key ? (
                  <CheckCheck size={12} className="text-[var(--emerald)]" />
                ) : (
                  <Copy size={12} />
                )}
                <span>{copiedCatKey === activeCategory.key ? 'Copied' : 'Copy'}</span>
              </button>

              <button
                type="button"
                onClick={() => setCategoryToDelete(activeCategory)}
                title={`Delete Group ${activeCategory.name}`}
                aria-label={`Delete Group ${activeCategory.name}`}
                className="h-7 w-7 rounded-lg inline-flex items-center justify-center bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--rose)] hover:border-[var(--rose-border)] transition-colors"
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 bg-[var(--background)] border border-[var(--border)] rounded-xl p-2.5 text-center">
            <div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
                Paid Out
              </div>
              <div className="num font-bold text-sm mt-0.5" style={{ color: 'var(--rose)' }}>
                {inr(activeCategory.totalOut)}
              </div>
            </div>
            <div className="border-x border-[var(--border)]">
              <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
                Got In
              </div>
              <div className="num font-bold text-sm mt-0.5" style={{ color: 'var(--emerald)' }}>
                {inr(activeCategory.totalIn)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
                Net
              </div>
              <div
                className="num font-bold text-sm mt-0.5"
                style={{
                  color:
                    Math.abs(activeCategory.net) < 0.005
                      ? 'var(--emerald)'
                      : activeCategory.net > 0
                      ? 'var(--emerald)'
                      : 'var(--rose)',
                }}
              >
                {Math.abs(activeCategory.net) < 0.005
                  ? 'Settled'
                  : activeCategory.net > 0
                  ? `+${inr(activeCategory.net)}`
                  : `-${inr(Math.abs(activeCategory.net))}`}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Search Bar */}
      {scopedParties.length > 0 && (
        <div className="relative flex items-center">
          <Search
            size={15}
            className="absolute left-3 text-[var(--muted-foreground)] pointer-events-none"
          />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={
              activeCategory
                ? `Search accounts in ${activeCategory.name}...`
                : 'Search account, group, or phone...'
            }
            className="w-full h-10 pl-9 pr-9 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)] focus:ring-2 focus:ring-[var(--ring)]/10 transition-all"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {/* Accounts List */}
      {scopedParties.length === 0 ? (
        <EmptyState
          icon={<Users size={22} />}
          title={
            activeCategory
              ? `No accounts in "${activeCategory.name}" yet`
              : 'No accounts added yet'
          }
          description={
            activeCategory
              ? `Add customers, suppliers, expenses, or contacts under "${activeCategory.name}" to track their balance.`
              : 'Add an account (like a customer, supplier, expense, or staff member) to start tracking balances.'
          }
          action={
            <Button
              variant="default"
              size="md"
              onClick={() => openCreateSheet('party', activeCategory?.name || '')}
            >
              <Plus size={15} />
              Add first account
            </Button>
          }
        />
      ) : filteredParties.length === 0 ? (
        <EmptyState
          icon={<Search size={20} />}
          title="No matching accounts"
          description="Try a different account name, group, or phone number."
          action={
            <Button variant="outline" size="sm" onClick={() => setSearch('')}>
              Clear search
            </Button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filteredParties.map(party => {
            const owner = isOwnerParty(party.key);
            const isPartyOpen = openPartyKey === party.compositeKey;
            const hue = [...party.name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

            return (
              <Card
                key={party.compositeKey}
                className={isPartyOpen ? 'border-[var(--ring)]' : ''}
              >
                {/* Clean Uncluttered Account Card Header */}
                <div
                  onClick={() =>
                    setOpenPartyKey(isPartyOpen ? null : party.compositeKey)
                  }
                  className="flex items-center justify-between gap-3 p-3.5 cursor-pointer hover:bg-[var(--muted)]/35 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className="w-10 h-10 rounded-xl grid place-items-center font-bold text-sm shrink-0"
                      style={{
                        background: `hsl(${hue} 58% 50% / 0.14)`,
                        color: `hsl(${hue} 58% 40%)`,
                      }}
                    >
                      {party.name[0]?.toUpperCase() || 'A'}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-sm text-[var(--foreground)] truncate">
                          {party.name}
                        </span>
                        {owner && <Badge variant="accent">Owner</Badge>}
                        {!activeCategory && <Badge variant="secondary">{party.category}</Badge>}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)] mt-0.5 flex-wrap">
                        <span>
                          {party.count} {party.count === 1 ? 'entry' : 'entries'}
                        </span>
                        {party.phone && (
                          <a
                            href={`tel:${party.phone}`}
                            onClick={e => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[var(--accent-foreground)] hover:underline"
                          >
                            <Phone size={10} />
                            {party.phone}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className="num text-xs font-bold text-right"
                      style={{ color: netColor(party.net, owner) }}
                    >
                      {formatNetLabel(party.net, owner)}
                    </span>

                    <ChevronDown
                      size={15}
                      className={`text-[var(--muted-foreground)] transition-transform duration-150 ${
                        isPartyOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </div>

                {/* Expanded Account Ledger & Actions */}
                {isPartyOpen && (
                  <PartyLedger
                    party={party}
                    isOwner={owner}
                    armEntryId={armEntryId}
                    onDelEntry={handleDelEntry}
                    openAdd={openAdd}
                    openEdit={openEdit}
                    onViewReceipt={onViewReceipt}
                    onEditAccount={() => openEditAccountSheet(party)}
                    onOpenStatement={
                      onOpenStatement
                        ? () => onOpenStatement(party.category, party.name)
                        : undefined
                    }
                    onRequestDeleteAccount={() => setPartyToDelete(party)}
                  />
                )}
              </Card>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Create / Edit Group or Account Sheet */}
      <AddPartySheet
        open={addSheetOpen}
        initialMode={addMode}
        initialCategory={addInitialCategory}
        editParty={editPartyTarget}
        onEdited={(nextCat, nextName) => {
          setOpenPartyKey(`${nextCat.trim().toLowerCase()}::${nextName.trim().toLowerCase()}`);
          if (selectedCatKey !== 'all') {
            setSelectedCatKey(nextCat.trim().toLowerCase());
          }
        }}
        onClose={() => {
          setAddSheetOpen(false);
          setAddInitialCategory('');
          setEditPartyTarget(null);
        }}
      />

      {/* Delete Account Confirmation / Blocked Notice Dialog */}
      <ConfirmDialog
        open={Boolean(partyToDelete)}
        title={
          partyToDelete && partyToDelete.count > 0
            ? `Cannot delete "${partyToDelete.name}"`
            : partyToDelete
            ? `Delete "${partyToDelete.name}"?`
            : 'Delete Account?'
        }
        description={
          partyToDelete && partyToDelete.count > 0
            ? `"${partyToDelete.name}" has ${partyToDelete.count} recorded ${
                partyToDelete.count === 1 ? 'transaction' : 'transactions'
              }. Delete all transactions for this account first before removing it.`
            : `This will remove "${partyToDelete?.name ?? ''}" from "${
                partyToDelete?.category ?? ''
              }". This action cannot be undone.`
        }
        hideConfirm={Boolean(partyToDelete && partyToDelete.count > 0)}
        cancelLabel={partyToDelete && partyToDelete.count > 0 ? 'Got it' : 'Cancel'}
        confirmLabel="Delete Account"
        onCancel={() => setPartyToDelete(null)}
        onConfirm={() => {
          if (!partyToDelete || partyToDelete.count > 0) return;
          if (openPartyKey === partyToDelete.compositeKey) {
            setOpenPartyKey(null);
          }
          deleteParty(partyToDelete.category, partyToDelete.name);
          setPartyToDelete(null);
        }}
      />

      {/* Delete Group Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(categoryToDelete)}
        title={categoryToDelete ? `Delete "${categoryToDelete.name}"?` : 'Delete Group?'}
        description={
          categoryToDelete && categoryToDelete.parties.length > 0
            ? `This will permanently delete the "${categoryToDelete.name}" group along with its ${
                categoryToDelete.parties.length
              } ${categoryToDelete.parties.length === 1 ? 'account' : 'accounts'} and ${
                categoryToDelete.count
              } ${categoryToDelete.count === 1 ? 'entry' : 'entries'}. This action cannot be undone.`
            : `This will remove the "${categoryToDelete?.name ?? ''}" group. This action cannot be undone.`
        }
        confirmLabel="Delete Group"
        onCancel={() => setCategoryToDelete(null)}
        onConfirm={() => {
          if (!categoryToDelete) return;
          deleteCategory(categoryToDelete.name);
          setCategoryToDelete(null);
          setSelectedCatKey('all');
        }}
      />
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
  onViewReceipt,
  onEditAccount,
  onOpenStatement,
  onRequestDeleteAccount,
}: {
  party: PartySummary;
  isOwner: boolean;
  armEntryId: number | null;
  onDelEntry: (id: number) => void;
  openAdd: (type: EntryType, category?: string, party?: string) => void;
  openEdit: (entry: Entry) => void;
  onViewReceipt?: (entry: Entry) => void;
  onEditAccount: () => void;
  onOpenStatement?: () => void;
  onRequestDeleteAccount: () => void;
}) {
  const [sharingPdf, setSharingPdf] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  async function handleSharePdf() {
    if (sharingPdf) return;
    setSharingPdf(true);
    try {
      const res = await sharePartyPdfToWhatsApp(party, isOwner);
      if (res.success) {
        setShareNote(res.method === 'share' ? 'Shared PDF' : 'PDF Saved · WhatsApp');
        setTimeout(() => setShareNote(null), 2800);
      }
    } catch (err) {
      console.error('Failed to share party PDF:', err);
    } finally {
      setSharingPdf(false);
    }
  }

  return (
    <div className="p-3.5 border-t border-[var(--border)] bg-[var(--background)]/45 space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
          Group: <strong className="text-[var(--foreground)]">{party.category}</strong>
        </span>

        <div className="flex items-center gap-1.5">
          {onOpenStatement && (
            <button
              type="button"
              onClick={onOpenStatement}
              title={`View statement for ${party.name}`}
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
            >
              <FileText size={11} />
              <span>Statement</span>
            </button>
          )}

          <button
            type="button"
            onClick={onEditAccount}
            title={`Edit ${party.name}`}
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
          >
            <Pencil size={11} />
            <span>Edit</span>
          </button>

          <button
            type="button"
            onClick={handleSharePdf}
            disabled={sharingPdf}
            title="Share statement as PDF in WhatsApp"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[var(--emerald-soft)] border border-[var(--emerald-border)] text-[var(--emerald)] hover:opacity-90 disabled:opacity-60 transition-opacity"
          >
            {shareNote ? (
              <>
                <CheckCheck size={12} />
                <span>{shareNote}</span>
              </>
            ) : (
              <>
                <Share2 size={12} />
                <span>{sharingPdf ? 'Creating PDF...' : 'Share'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onRequestDeleteAccount}
            title={
              party.count > 0
                ? `Cannot delete ${party.name} (has ${party.count} transactions)`
                : `Delete Account ${party.name}`
            }
            aria-label={`Delete Account ${party.name}`}
            className={`h-7 w-7 rounded-lg inline-flex items-center justify-center border transition-colors ${
              party.count > 0
                ? 'bg-[var(--card)] border-[var(--border)] text-[var(--muted-foreground)]/45 hover:bg-[var(--muted)]'
                : 'bg-[var(--card)] border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--rose)] hover:border-[var(--rose-border)] hover:bg-[var(--rose-soft)]'
            }`}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => openAdd('out', party.category, party.name)}
          className="py-2 px-2.5 rounded-lg bg-[var(--rose-soft)] border border-[var(--rose-border)] text-[var(--rose)] font-semibold text-xs flex items-center justify-center gap-1.5 hover:opacity-90"
        >
          <ArrowUpRight size={13} />
          <span>{isOwner ? 'Take from Biz' : `Pay ${party.name}`}</span>
        </button>
        <button
          type="button"
          onClick={() => openAdd('in', party.category, party.name)}
          className="py-2 px-2.5 rounded-lg bg-[var(--emerald-soft)] border border-[var(--emerald-border)] text-[var(--emerald)] font-semibold text-xs flex items-center justify-center gap-1.5 hover:opacity-90"
        >
          <ArrowDownLeft size={13} />
          <span>{isOwner ? 'Put into Biz' : `Receive from ${party.name}`}</span>
        </button>
      </div>

      {/* Transactions */}
      {party.items.length === 0 ? (
        <div className="text-xs text-[var(--muted-foreground)] py-2 text-center">
          No entries recorded for {party.name} yet.
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)]">
          {[...party.items].reverse().map(e => {
            const isIn = e.type === 'in';
            return (
              <div
                key={e.id}
                className="flex items-center justify-between gap-2 py-2 text-xs"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="font-semibold"
                      style={{ color: isIn ? 'var(--emerald)' : 'var(--rose)' }}
                    >
                      {isIn ? 'Cash IN' : 'Cash OUT'}
                    </span>
                    <Badge variant="outline">{e.account}</Badge>
                  </div>
                  <div className="text-[var(--muted-foreground)] text-[11px] mt-0.5 truncate">
                    {formatDDMMYYYY(e.date)}
                    {e.note ? ` · ${e.note}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className="num font-bold text-sm mr-1"
                    style={{ color: isIn ? 'var(--emerald)' : 'var(--rose)' }}
                  >
                    {isIn ? '+' : '-'}
                    {inr(e.amount)}
                  </span>

                  {hasEntryReceipt(e) && onViewReceipt && (
                    <button
                      type="button"
                      onClick={() => onViewReceipt(e)}
                      title="View attached receipt"
                      aria-label="View attached receipt"
                      className="p-1.5 rounded-md text-[var(--accent-foreground)] hover:bg-[var(--muted)]"
                    >
                      <Paperclip size={13} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEdit(e)}
                    title="Edit entry"
                    className="p-1.5 rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]"
                  >
                    <Pencil size={13} />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelEntry(e.id)}
                    title="Delete entry"
                    className={`p-1.5 rounded-md font-semibold text-[11px] ${
                      armEntryId === e.id
                        ? 'bg-[var(--rose-soft)] text-[var(--rose)]'
                        : 'text-[var(--muted-foreground)] hover:text-[var(--rose)] hover:bg-[var(--muted)]'
                    }`}
                  >
                    {armEntryId === e.id ? <span>Confirm?</span> : <Trash2 size={13} />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
