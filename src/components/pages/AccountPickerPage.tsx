'use client';

import { useMemo, useState } from 'react';
import { Check, Plus, Search, User, X } from 'lucide-react';
import { inr, isOwnerParty } from '@/lib/store';
import { SubPage } from '@/components/ui';
import type { PartySummary } from '@/lib/types';

export default function AccountPickerPage({
  open,
  value,
  parties,
  onSelect,
  onClose,
}: {
  open: boolean;
  value: string;
  parties: PartySummary[];
  onSelect: (partyName: string) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <AccountPickerContent
      key={`picker-${value}`}
      value={value}
      parties={parties}
      onSelect={onSelect}
      onClose={onClose}
    />
  );
}

function AccountPickerContent({
  value,
  parties,
  onSelect,
  onClose,
}: {
  value: string;
  parties: PartySummary[];
  onSelect: (partyName: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');

  const filteredParties = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return parties;
    return parties.filter(p => {
      if (p.name.toLowerCase().includes(q)) return true;
      if (p.phone && p.phone.includes(q)) return true;
      if (p.groups.some(g => g.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [parties, query]);

  const exactMatchExists = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return parties.some(p => p.key === q);
  }, [parties, query]);

  function handlePick(name: string) {
    onSelect(name.trim());
    onClose();
  }

  return (
    <SubPage
      open
      onClose={onClose}
      title="Select Account"
      description="Choose a person, shop, or account — or type a new name"
      zIndex={50}
    >
      <div className="space-y-4">
        {/* Account Search / Create Input */}
        <div className="relative flex items-center">
          <Search
            size={15}
            className="absolute left-3.5 text-[var(--muted-foreground)] pointer-events-none"
          />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search or type new account name..."
            autoFocus
            className="w-full h-11 pl-10 pr-10 rounded-xl bg-[var(--card)] border border-[var(--input)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 p-1.5 text-[var(--muted-foreground)] hover:text-[var(--foreground)] rounded-lg"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Create new account option when typed name doesn't match */}
        {!exactMatchExists && query.trim().length > 0 && (
          <button
            type="button"
            onClick={() => handlePick(query.trim())}
            className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl border border-dashed border-[var(--accent)] bg-[var(--accent-surface)] text-[var(--accent-foreground)] text-left transition-colors hover:opacity-95"
          >
            <div className="w-9 h-9 rounded-xl bg-[var(--card)] grid place-items-center shrink-0">
              <Plus size={16} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold truncate">
                Create &quot;{query.trim()}&quot;
              </div>
              <div className="text-[11px] opacity-85">
                Add as a new account
              </div>
            </div>
          </button>
        )}

        {/* Accounts List */}
        {filteredParties.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] py-10 px-4 text-center">
            <div className="w-10 h-10 rounded-xl bg-[var(--muted)] grid place-items-center mx-auto mb-2.5 text-[var(--muted-foreground)]">
              <User size={18} />
            </div>
            <div className="text-xs font-semibold text-[var(--foreground)]">
              No matching accounts
            </div>
            <div className="text-[11px] text-[var(--muted-foreground)] mt-1">
              Type a name in the search box above to create one.
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden divide-y divide-[var(--border)]">
            {filteredParties.map(p => {
              const isSelected = value.trim().toLowerCase() === p.key;
              const owner = isOwnerParty(p.key);
              const hasDebt = Math.abs(p.debtNet) > 0.005;

              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handlePick(p.name)}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                    isSelected
                      ? 'bg-[var(--muted)]/80'
                      : 'hover:bg-[var(--muted)]/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-xl bg-[var(--muted)] text-[var(--foreground)] grid place-items-center shrink-0 text-xs font-bold">
                      {p.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-[var(--foreground)] truncate">
                          {p.name}
                        </span>
                        {owner && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--accent-surface)] text-[var(--accent-foreground)]">
                            Owner
                          </span>
                        )}
                      </div>
                      {(p.phone || p.groups.length > 0) && (
                        <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate">
                          {p.phone ? p.phone : ''}
                          {p.phone && p.groups.length > 0 ? ' · ' : ''}
                          {p.groups.length > 0 ? p.groups.join(', ') : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {hasDebt && (
                      <span
                        className="num text-xs font-semibold"
                        style={{
                          color: owner
                            ? p.debtNet < 0
                              ? 'var(--emerald)'
                              : 'var(--rose)'
                            : p.debtNet > 0
                            ? 'var(--emerald)'
                            : 'var(--rose)',
                        }}
                      >
                        {owner
                          ? p.debtNet < 0
                            ? `Biz owes ${inr(-p.debtNet)}`
                            : `You owe ${inr(p.debtNet)}`
                          : p.debtNet > 0
                          ? `Owes ${inr(p.debtNet)}`
                          : `Owe ${inr(Math.abs(p.debtNet))}`}
                      </span>
                    )}
                    {isSelected && (
                      <Check size={16} className="text-[var(--foreground)]" strokeWidth={2.5} />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </SubPage>
  );
}
