'use client';

import { useMemo, useState } from 'react';
import { Check, Plus, Search, User, X } from 'lucide-react';
import { inr } from '@/lib/store';
import { SubPage } from '@/components/ui';
import type { PartySummary } from '@/lib/types';

export default function AccountPickerPage({
  open,
  value,
  selectedCategory,
  categories,
  parties,
  onSelect,
  onClose,
}: {
  open: boolean;
  value: string;
  selectedCategory: string;
  categories: string[];
  parties: PartySummary[];
  onSelect: (partyName: string, resolvedCategory?: string) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <AccountPickerContent
      key={`picker-${selectedCategory}-${value}`}
      value={value}
      selectedCategory={selectedCategory}
      categories={categories}
      parties={parties}
      onSelect={onSelect}
      onClose={onClose}
    />
  );
}

function AccountPickerContent({
  value,
  selectedCategory,
  categories,
  parties,
  onSelect,
  onClose,
}: {
  value: string;
  selectedCategory: string;
  categories: string[];
  parties: PartySummary[];
  onSelect: (partyName: string, resolvedCategory?: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState(selectedCategory);

  const cleanGroup = groupFilter.trim().toLowerCase();

  const scopedParties = useMemo(() => {
    if (!cleanGroup) return parties;
    return parties.filter(p => p.categoryKey === cleanGroup);
  }, [parties, cleanGroup]);

  const filteredParties = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return scopedParties;
    return scopedParties.filter(p => {
      if (p.name.toLowerCase().includes(q)) return true;
      if (p.category.toLowerCase().includes(q)) return true;
      if (p.phone && p.phone.includes(q)) return true;
      return false;
    });
  }, [scopedParties, query]);

  const exactMatchExists = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return scopedParties.some(p => p.key === q);
  }, [scopedParties, query]);

  function handlePick(name: string, resolvedCategory?: string) {
    onSelect(name.trim(), resolvedCategory);
    onClose();
  }

  return (
    <SubPage
      open
      onClose={onClose}
      title="Select Account"
      description={
        groupFilter.trim()
          ? `Showing accounts in ${groupFilter.trim()}`
          : 'Choose an existing account or create a new one'
      }
      zIndex={50}
    >
      <div className="space-y-4">
        {/* Account Search / Create Input at the top */}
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

        {/* Group Filter under Account search */}
        <div>
          <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
            <button
              type="button"
              onClick={() => setGroupFilter('')}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                !groupFilter.trim()
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                  : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
              }`}
            >
              All Groups
            </button>

            {categories.map(catName => {
              const active = groupFilter.trim().toLowerCase() === catName.trim().toLowerCase();
              return (
                <button
                  key={catName}
                  type="button"
                  onClick={() => setGroupFilter(catName)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                      : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                  }`}
                >
                  {catName}
                </button>
              );
            })}
          </div>
        </div>

        {/* Create new account option when typed name doesn't match */}
        {!exactMatchExists && query.trim().length > 0 && (
          <button
            type="button"
            onClick={() => handlePick(query.trim(), groupFilter.trim() || undefined)}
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
                {groupFilter.trim()
                  ? `Add new account under ${groupFilter.trim()}`
                  : 'Add as a new account'}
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
              {groupFilter.trim()
                ? `No accounts in "${groupFilter.trim()}"`
                : 'No matching accounts'}
            </div>
            <div className="text-[11px] text-[var(--muted-foreground)] mt-1">
              Type a name in the search box above to create one.
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden divide-y divide-[var(--border)]">
            {filteredParties.map(p => {
              const isSelected =
                value.trim().toLowerCase() === p.key &&
                (!cleanGroup || p.categoryKey === cleanGroup);

              return (
                <button
                  key={p.compositeKey}
                  type="button"
                  onClick={() => handlePick(p.name, p.category)}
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
                        {p.key.includes('owner') && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--accent-surface)] text-[var(--accent-foreground)]">
                            Owner
                          </span>
                        )}
                        {!cleanGroup && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)]">
                            {p.category}
                          </span>
                        )}
                      </div>
                      {p.phone && (
                        <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                          {p.phone}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {Math.abs(p.net) > 0.005 && (
                      <span
                        className="num text-xs font-semibold"
                        style={{ color: p.net > 0 ? 'var(--emerald)' : 'var(--rose)' }}
                      >
                        {p.net > 0 ? `+${inr(p.net)}` : `-${inr(Math.abs(p.net))}`}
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
