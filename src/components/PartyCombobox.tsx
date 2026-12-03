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
  placeholder = 'Select or search Party...',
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

  // Parties scoped to selectedCategory if provided, otherwise all parties
  const scopedParties = useMemo(() => {
    if (!cleanCat) return parties;
    return parties.filter(p => p.categoryKey === cleanCat);
  }, [parties, cleanCat]);

  // Filtered list based on search query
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
              } else {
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
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
      }}
    >
      {/* Combobox Input Container */}
      <div
        onClick={() => {
          setIsOpen(true);
          inputRef.current?.focus();
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          background: 'var(--bg)',
          border: `1.5px solid ${isOpen ? 'var(--accent)' : 'var(--line)'}`,
          borderRadius: 'var(--radius-sm)',
          padding: '0 12px',
          transition: 'border-color .15s, box-shadow .15s',
          boxShadow: isOpen ? '0 0 0 3px rgba(30, 58, 138, 0.12)' : 'none',
          cursor: 'text',
        }}
      >
        <User
          size={18}
          color={isOpen ? 'var(--accent)' : 'var(--mute)'}
          style={{ marginRight: 8, flexShrink: 0 }}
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
          style={{
            flex: 1,
            padding: '12px 0',
            border: 0,
            background: 'none',
            outline: 0,
            fontSize: '.95rem',
            color: 'var(--ink)',
            width: '100%',
          }}
        />

        {query && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear party"
            style={{
              background: 'none',
              border: 0,
              padding: 4,
              cursor: 'pointer',
              color: 'var(--mute)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: 4,
            }}
          >
            <X size={15} />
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
          style={{
            background: 'none',
            border: 0,
            padding: 4,
            cursor: 'pointer',
            color: 'var(--mute)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: isOpen ? 'rotate(180deg)' : 'none',
            transition: 'transform .15s',
          }}
        >
          <ChevronDown size={18} />
        </button>
      </div>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            background: 'var(--card)',
            border: '1px solid var(--line)',
            borderRadius: 12,
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            zIndex: 100,
            maxHeight: 240,
            overflowY: 'auto',
            padding: '4px',
          }}
        >
          {/* Option to add custom typed party if not exact match */}
          {allowCreate && !exactMatchExists && query.trim().length > 0 && (
            <div
              onClick={() => handleSelect(query.trim(), selectedCategory || undefined)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 8,
                background:
                  highlightIndex === filteredParties.length
                    ? 'rgba(30, 58, 138, 0.08)'
                    : 'var(--bg)',
                color: 'var(--accent)',
                fontWeight: 600,
                fontSize: '.88rem',
                cursor: 'pointer',
                marginBottom: 4,
              }}
            >
              <Plus size={16} />
              <span>
                Create &quot;{query.trim()}&quot;
                {selectedCategory.trim() ? ` under ${selectedCategory.trim()}` : ' (New Party)'}
              </span>
            </div>
          )}

          {/* List of existing Parties */}
          {filteredParties.length === 0 ? (
            <div
              style={{
                padding: '14px 12px',
                textAlign: 'center',
                fontSize: '.85rem',
                color: 'var(--mute)',
              }}
            >
              {selectedCategory.trim()
                ? `No parties in "${selectedCategory.trim()}" yet`
                : 'No parties found'}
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
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    borderRadius: 8,
                    cursor: 'pointer',
                    background: isSelected
                      ? 'rgba(30, 58, 138, 0.08)'
                      : isHighlighted
                      ? 'var(--bg)'
                      : 'transparent',
                    color: isSelected ? 'var(--accent)' : 'var(--ink)',
                    transition: 'background .1s',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontWeight: isSelected ? 700 : 500,
                          fontSize: '.9rem',
                        }}
                      >
                        {p.name}
                      </span>
                      {p.key.includes('owner') && (
                        <span
                          style={{
                            fontSize: '.68rem',
                            fontWeight: 600,
                            padding: '1px 6px',
                            borderRadius: 6,
                            background: 'rgba(30, 58, 138, 0.1)',
                            color: 'var(--accent)',
                          }}
                        >
                          Owner
                        </span>
                      )}
                      {!cleanCat && (
                        <span
                          style={{
                            fontSize: '.65rem',
                            fontWeight: 600,
                            padding: '1px 6px',
                            borderRadius: 6,
                            background: 'var(--bg)',
                            color: 'var(--mute)',
                            border: '1px solid var(--line)',
                          }}
                        >
                          {p.category}
                        </span>
                      )}
                    </div>
                    {p.phone && (
                      <span style={{ fontSize: '.75rem', color: 'var(--mute)' }}>
                        {p.phone}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {Math.abs(p.net) > 0.005 && (
                      <span
                        style={{
                          fontSize: '.75rem',
                          fontWeight: 600,
                          color: p.net > 0 ? 'var(--green)' : 'var(--red)',
                        }}
                      >
                        {p.net > 0 ? `+${inr(p.net)}` : inr(p.net)}
                      </span>
                    )}
                    {isSelected && <Check size={16} color="var(--accent)" strokeWidth={2.5} />}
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
