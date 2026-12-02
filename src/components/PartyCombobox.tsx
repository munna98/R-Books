'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { User, ChevronDown, Check, Plus, X } from 'lucide-react';
import type { PartySummary } from '@/lib/types';
import { inr } from '@/lib/store';

interface PartyComboboxProps {
  value: string;
  onChange: (value: string) => void;
  parties?: PartySummary[];
  allPartyNames?: string[];
  placeholder?: string;
  autoFocus?: boolean;
}

export default function PartyCombobox({
  value,
  onChange,
  parties = [],
  allPartyNames = [],
  placeholder = 'Select or search Main Account...',
  autoFocus = false,
}: PartyComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const [highlightIndex, setHighlightIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync internal query when value prop changes externally
  useEffect(() => {
    setQuery(value);
  }, [value]);

  // Merge party data: build lookup from parties summary
  const partyMap = useMemo(() => {
    const map = new Map<string, PartySummary>();
    parties.forEach(p => {
      map.set(p.name.trim().toLowerCase(), p);
    });
    return map;
  }, [parties]);

  // Unique list of all available party names
  const partyList = useMemo(() => {
    const set = new Set<string>();
    // Priority order: parties with summary first
    parties.forEach(p => set.add(p.name.trim()));
    allPartyNames.forEach(name => set.add(name.trim()));
    return Array.from(set).filter(Boolean);
  }, [parties, allPartyNames]);

  // Filtered list based on search query
  const filteredParties = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return partyList;
    return partyList.filter(name => {
      if (name.toLowerCase().includes(q)) return true;
      const p = partyMap.get(name.toLowerCase());
      if (p?.phone && p.phone.includes(q)) return true;
      return false;
    });
  }, [partyList, query, partyMap]);

  // Check if current typed query is already an exact match
  const exactMatchExists = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return partyList.some(name => name.toLowerCase() === q);
  }, [partyList, query]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        // If query was modified without selecting, propagate it
        if (query.trim() !== value) {
          onChange(query.trim());
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [query, value, onChange]);

  function handleSelect(name: string) {
    const clean = name.trim();
    setQuery(clean);
    onChange(clean);
    setIsOpen(false);
    setHighlightIndex(-1);
  }

  function handleClear(e: React.MouseEvent) {
    e.stopPropagation();
    setQuery('');
    onChange('');
    setIsOpen(true);
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setHighlightIndex(prev => {
        const max = filteredParties.length + (!exactMatchExists && query.trim() ? 0 : -1);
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
          handleSelect(filteredParties[highlightIndex]);
        } else if (query.trim()) {
          handleSelect(query.trim());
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
            setQuery(e.target.value);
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
          {!exactMatchExists && query.trim().length > 0 && (
            <div
              onClick={() => handleSelect(query.trim())}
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
              <span>Create &quot;{query.trim()}&quot; (New Main Account)</span>
            </div>
          )}

          {/* List of existing Main Accounts */}
          {filteredParties.length === 0 && exactMatchExists ? (
            <div
              style={{
                padding: '14px 12px',
                textAlign: 'center',
                fontSize: '.85rem',
                color: 'var(--mute)',
              }}
            >
              No Main Accounts found
            </div>
          ) : (
            filteredParties.map((name, idx) => {
              const p = partyMap.get(name.toLowerCase());
              const isSelected = value.trim().toLowerCase() === name.toLowerCase();
              const isHighlighted = highlightIndex === idx;

              return (
                <div
                  key={name}
                  onClick={() => handleSelect(name)}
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          fontWeight: isSelected ? 700 : 500,
                          fontSize: '.9rem',
                        }}
                      >
                        {name}
                      </span>
                      {name.toLowerCase().includes('owner') && (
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
                      {p && p.subAccounts.length > 0 && (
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
                          {p.subAccounts.length} sub
                        </span>
                      )}
                    </div>
                    {p?.phone && (
                      <span style={{ fontSize: '.75rem', color: 'var(--mute)' }}>
                        {p.phone}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {p && Math.abs(p.net) > 0.005 && (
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
