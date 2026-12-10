'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { User, ChevronDown, Check, Plus, X } from 'lucide-react';
import type { PartySummary } from '@/lib/types';
import { inr } from '@/lib/store';

interface PartyComboboxProps {
  value: string;
  selectedCategory?: string;
  onChange: (partyName: string, resolvedCategory?: string) => void;
  parties?: PartySummary[];
  placeholder?: string;
  autoFocus?: boolean;
  allowCreate?: boolean;
}

export default function PartyCombobox({
  value,
  selectedCategory = '',
  onChange,
  parties = [],
  placeholder = 'Select or search Account...',
  autoFocus = false,
  allowCreate = true,
}: PartyComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [highlightIndex, setHighlightIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const query = draft !== null ? draft : value;
  const cleanCat = selectedCategory.trim().toLowerCase();

  const scopedParties = useMemo(() => {
    if (!cleanCat) return parties;
    return parties.filter(p => p.categoryKey === cleanCat);
  }, [parties, cleanCat]);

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

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        if (draft !== null) {
          const trimmed = draft.trim();
          setDraft(null);
          if (trimmed !== value) {
            if (!trimmed) {
              onChange('', undefined);
            } else {
              const match = scopedParties.find(p => p.key === trimmed.toLowerCase());
              if (match) {
                onChange(match.name, match.category);
              } else if (allowCreate) {
                onChange(trimmed, selectedCategory || undefined);
              }
            }
          }
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [draft, value, onChange, allowCreate, scopedParties, selectedCategory]);

  function handleSelect(name: string, resolvedCategory?: string) {
    const clean = name.trim();
    setDraft(null);
    onChange(clean, resolvedCategory);
    setIsOpen(false);
    setHighlightIndex(-1);
  }

  function handleClear(e: React.MouseEvent) {
    e.stopPropagation();
    setDraft('');
    onChange('', undefined);
    setIsOpen(true);
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const canCreateOption = allowCreate && !exactMatchExists && query.trim().length > 0;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setHighlightIndex(prev => {
        const max = filteredParties.length + (canCreateOption ? 0 : -1);
        return prev < max ? prev + 1 : 0;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setHighlightIndex(prev => (prev > 0 ? prev - 1 : filteredParties.length));
    } else if (e.key === 'Enter') {
      if (isOpen) {
        e.preventDefault();
        if (highlightIndex >= 0 && highlightIndex < filteredParties.length) {
          const picked = filteredParties[highlightIndex];
          handleSelect(picked.name, picked.category);
        } else if (query.trim() && allowCreate) {
          handleSelect(query.trim(), selectedCategory || undefined);
        } else if (filteredParties.length === 1) {
          const picked = filteredParties[0];
          handleSelect(picked.name, picked.category);
        }
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  }

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Combobox Input */}
      <div
        onClick={() => {
          setIsOpen(true);
          inputRef.current?.focus();
        }}
        className={`flex items-center bg-[var(--background)] rounded-xl px-3 border transition-all cursor-text ${
          isOpen
            ? 'border-[var(--ring)] ring-2 ring-[var(--ring)]/15'
            : 'border-[var(--input)] hover:border-[var(--muted-foreground)]/50'
        }`}
      >
        <User
          size={16}
          className={`mr-2 shrink-0 ${
            isOpen ? 'text-[var(--foreground)]' : 'text-[var(--muted-foreground)]'
          }`}
        />

        <input
          ref={inputRef}
          type="text"
          value={query}
          autoFocus={autoFocus}
          placeholder={placeholder}
          onFocus={() => setIsOpen(true)}
          onChange={e => {
            setDraft(e.target.value);
            setIsOpen(true);
            setHighlightIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          className="flex-1 py-2.5 border-0 bg-transparent outline-none text-sm text-[var(--foreground)] w-full placeholder:text-[var(--muted-foreground)]"
        />

        {query && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear account"
            className="p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)] flex items-center justify-center mr-1 rounded-md"
          >
            <X size={14} />
          </button>
        )}

        <button
          type="button"
          onClick={e => {
            e.stopPropagation();
            setIsOpen(prev => !prev);
            inputRef.current?.focus();
          }}
          aria-label="Toggle options"
          className={`p-1 text-[var(--muted-foreground)] flex items-center justify-center transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        >
          <ChevronDown size={16} />
        </button>
      </div>

      {/* Popover Menu */}
      {isOpen && (
        <div className="absolute top-[calc(100%+6px)] left-0 right-0 bg-[var(--popover)] text-[var(--popover-foreground)] border border-[var(--border)] rounded-xl shadow-[var(--shadow-lg)] z-[100] max-h-60 overflow-y-auto p-1.5">
          {allowCreate && !exactMatchExists && query.trim().length > 0 && (
            <button
              type="button"
              onClick={() => handleSelect(query.trim(), selectedCategory || undefined)}
              className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-xs font-semibold transition-colors mb-1 ${
                highlightIndex === filteredParties.length
                  ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)]'
                  : 'bg-[var(--muted)] text-[var(--foreground)] hover:bg-[var(--accent-surface)] hover:text-[var(--accent-foreground)]'
              }`}
            >
              <Plus size={14} className="shrink-0" />
              <span>
                Create &quot;{query.trim()}&quot;
                {selectedCategory.trim() ? ` in ${selectedCategory.trim()}` : ' (New Account)'}
              </span>
            </button>
          )}

          {filteredParties.length === 0 ? (
            <div className="py-4 px-3 text-center text-xs text-[var(--muted-foreground)]">
              {selectedCategory.trim()
                ? `No accounts in "${selectedCategory.trim()}" yet. Type a name to create one.`
                : 'No matching accounts found.'}
            </div>
          ) : (
            filteredParties.map((p, idx) => {
              const isSelected =
                value.trim().toLowerCase() === p.key &&
                (!cleanCat || p.categoryKey === cleanCat);
              const isHighlighted = highlightIndex === idx;

              return (
                <div
                  key={p.compositeKey}
                  onClick={() => handleSelect(p.name, p.category)}
                  onMouseEnter={() => setHighlightIndex(idx)}
                  className={`flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[var(--muted)] text-[var(--foreground)]'
                      : isHighlighted
                      ? 'bg-[var(--muted)]/70'
                      : 'hover:bg-[var(--muted)]/50'
                  }`}
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-sm truncate ${isSelected ? 'font-semibold' : 'font-medium'}`}>
                        {p.name}
                      </span>
                      {p.key.includes('owner') && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--accent-surface)] text-[var(--accent-foreground)]">
                          Owner
                        </span>
                      )}
                      {!cleanCat && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)]">
                          {p.category}
                        </span>
                      )}
                    </div>
                    {p.phone && (
                      <span className="text-[11px] text-[var(--muted-foreground)]">{p.phone}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    {Math.abs(p.net) > 0.005 && (
                      <span
                        className="num text-xs font-semibold"
                        style={{ color: p.net > 0 ? 'var(--emerald)' : 'var(--rose)' }}
                      >
                        {p.net > 0 ? `+${inr(p.net)}` : `-${inr(Math.abs(p.net))}`}
                      </span>
                    )}
                    {isSelected && <Check size={14} className="text-[var(--foreground)]" strokeWidth={2.5} />}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
