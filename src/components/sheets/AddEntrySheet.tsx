'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Delete, Plus, Banknote, Landmark } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { isoDate, DEFAULT_ACCOUNTS } from '@/lib/store';
import { ChipRow, GrabHandle, PrimaryBtn, Seg, Sheet } from '@/components/ui';
import CategoryIcon from '@/components/CategoryIcon';
import type { Transaction, TxKind } from '@/lib/types';

const NUMPAD = ['1','2','3','4','5','6','7','8','9','.','0','⌫'];

export default function AddEntrySheet({
  open,
  initialKind,
  editTx,
  onClose,
}: {
  open: boolean;
  initialKind: TxKind;
  editTx?: Transaction | null;
  onClose: () => void;
}) {
  const { state, addTx, updateTx, addCategory } = useKhata();

  const [kind, setKind] = useState<TxKind>(initialKind);
  const [amount, setAmount] = useState('');
  const [cat, setCat] = useState('');
  const [account, setAccount] = useState('Cash');
  const [date, setDate] = useState(isoDate());
  const [note, setNote] = useState('');
  const [catQ, setCatQ] = useState('');
  const [dropOpen, setDropOpen] = useState(false);
  const catRef = useRef<HTMLInputElement>(null);

  // Reset or fill when opened
  useEffect(() => {
    if (open) {
      if (editTx) {
        setKind(editTx.k);
        setAmount(String(editTx.a));
        setCat(editTx.c);
        setCatQ(editTx.c);
        setAccount(editTx.ac);
        setDate(editTx.d);
        setNote(editTx.note || '');
        setDropOpen(false);
      } else {
        setKind(initialKind);
        setAmount('');
        const firstCat = Object.keys(state.cats[initialKind])[0] || '';
        setCat(firstCat);
        setCatQ(firstCat);
        setAccount('Cash');
        setDate(isoDate());
        setNote('');
        setDropOpen(false);
      }
    }
  }, [open, initialKind, editTx, state.cats]);

  // Sync cat display when kind changes (only for new entries)
  useEffect(() => {
    if (!editTx) {
      const first = Object.keys(state.cats[kind])[0] || '';
      setCat(first); setCatQ(first);
    }
  }, [kind, state.cats, editTx]);

  function tap(k: string) {
    if (k === '⌫') { setAmount(a => a.slice(0, -1)); return; }
    if (k === '.') {
      if (!amount.includes('.')) setAmount(a => (a || '0') + '.');
      return;
    }
    if (/\.\d\d$/.test(amount) || amount.length >= 9) return;
    setAmount(a => a + k);
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8);
  }

  const trimmedQ = catQ.trim();
  const catCandidates = Object.keys(state.cats[kind]).filter(c =>
    c.toLowerCase().includes(trimmedQ.toLowerCase())
  );
  const isExistingExact = Object.keys(state.cats[kind]).some(
    c => c.toLowerCase() === trimmedQ.toLowerCase()
  );

  function pickCat(c: string) {
    setCat(c); setCatQ(c); setDropOpen(false);
  }

  function handleSave() {
    const a = parseFloat(amount);
    const finalCat = cat || trimmedQ;
    if (!a || !finalCat) return;

    if (!state.cats[kind][finalCat]) {
      addCategory(kind, finalCat, 'tag');
    }

    if (editTx) {
      updateTx(editTx.id, { k: kind, a, c: finalCat, ac: account, d: date, note });
    } else {
      addTx({ k: kind, a, c: finalCat, ac: account, d: date, note });
    }
    onClose();
  }

  const dispAmt = '₹' + (amount || '0');

  return (
    <Sheet open={open} onClose={onClose}>
      <GrabHandle />

      {/* Income / Expense toggle */}
      <Seg
        value={kind}
        onChange={k => setKind(k)}
        options={[
          { v: 'in' as TxKind, label: 'Income', color: 'var(--green)' },
          { v: 'out' as TxKind, label: 'Expense', color: 'var(--red)' },
        ]}
      />

      {/* Amount display */}
      <div
        className="num"
        style={{
          fontSize: '3rem',
          fontWeight: 800,
          textAlign: 'center',
          margin: '10px 0 14px',
          letterSpacing: '-1px',
          color: kind === 'in' ? 'var(--green)' : 'var(--red)',
        }}
      >
        {dispAmt}
      </div>

      {/* Category field */}
      <div style={{ position: 'relative' }}>
        <div
          style={{
            display: 'flex', alignItems: 'center', gap: 10,
            background: 'var(--bg)', border: '1.5px solid var(--line)',
            borderRadius: 'var(--radius-sm)', padding: '0 8px 0 14px', marginBottom: 8,
          }}
        >
          <CategoryIcon name={cat || trimmedQ} icon={state.cats[kind][cat]} size={20} />
          <input
            ref={catRef}
            value={catQ}
            onChange={e => { setCatQ(e.target.value); setDropOpen(true); }}
            onFocus={() => { setDropOpen(true); }}
            onBlur={() => { setTimeout(() => setDropOpen(false), 200); if (cat) setCatQ(cat); }}
            placeholder="Category (type or select)"
            style={{
              flex: 1, border: 0, background: 'none', padding: '12px 0',
              outline: 0, fontSize: '1rem', color: 'var(--ink)',
            }}
          />
          <button
            type="button"
            onClick={() => { catRef.current?.focus(); setDropOpen(d => !d); }}
            style={{ padding: '10px 6px', color: 'var(--mute)', display: 'flex', alignItems: 'center' }}
            aria-label="Show categories"
          >
            <ChevronDown size={18} />
          </button>
        </div>

        {/* Dropdown */}
        {dropOpen && (
          <div
            style={{
              position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 60,
              background: 'var(--card)', border: '1px solid var(--line)',
              borderRadius: 'var(--radius-sm)', boxShadow: 'var(--shadow-md)',
              maxHeight: 200, overflowY: 'auto',
            }}
          >
            {catCandidates.map(c => (
              <button
                key={c}
                type="button"
                onMouseDown={() => pickCat(c)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  width: '100%', textAlign: 'left',
                  padding: '11px 14px', borderBottom: '1px solid var(--line)',
                  color: c === cat ? 'var(--accent)' : 'var(--ink)',
                  fontWeight: c === cat ? 700 : 400,
                }}
              >
                <CategoryIcon name={c} icon={state.cats[kind][c]} size={18} />
                <span>{c}</span>
              </button>
            ))}

            {trimmedQ && !isExistingExact && (
              <button
                type="button"
                onMouseDown={() => {
                  addCategory(kind, trimmedQ, 'tag');
                  pickCat(trimmedQ);
                }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  width: '100%', textAlign: 'left',
                  padding: '11px 14px',
                  color: 'var(--accent)',
                  fontWeight: 600,
                }}
              >
                <Plus size={16} />
                <span>Add &quot;{trimmedQ}&quot; as new category</span>
              </button>
            )}

            {catCandidates.length === 0 && !trimmedQ && (
              <div style={{ padding: '12px 14px', color: 'var(--mute)', fontSize: '.88rem' }}>
                Type a category name to add one
              </div>
            )}
          </div>
        )}
      </div>

      {/* Account selector (Full width) */}
      <div style={{ margin: '4px 0 10px' }}>
        <Seg
          value={account as 'Cash' | 'Bank'}
          onChange={setAccount as (v: 'Cash' | 'Bank') => void}
          options={[
            { v: 'Cash', label: 'Cash', icon: <Banknote size={16} /> },
            { v: 'Bank', label: 'Bank', icon: <Landmark size={16} /> },
          ]}
        />
      </div>

      {/* Date + Note */}
      <div style={{ display: 'flex', gap: 8, margin: '4px 0 10px' }}>
        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          style={{
            flex: 1, background: 'var(--bg)', border: '1.5px solid var(--line)',
            borderRadius: 'var(--radius-sm)', padding: '10px 12px',
            color: 'var(--ink)', outline: 'none', minWidth: 0,
          }}
        />
        <input
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Note"
          style={{
            flex: 1, background: 'var(--bg)', border: '1.5px solid var(--line)',
            borderRadius: 'var(--radius-sm)', padding: '10px 12px',
            color: 'var(--ink)', outline: 'none', minWidth: 0,
          }}
        />
      </div>

      {/* Numpad */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 6, marginBottom: 10 }}>
        {NUMPAD.map(k => (
          <button
            key={k}
            onClick={() => tap(k)}
            style={{
              padding: '14px', fontSize: '1.35rem',
              background: 'var(--bg)', borderRadius: 'var(--radius-sm)',
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {k === '⌫' ? <Delete size={22} strokeWidth={2.2} /> : k}
          </button>
        ))}
      </div>

      <PrimaryBtn onClick={handleSave} disabled={!amount || (!cat && !trimmedQ)}>
        {editTx ? 'Save changes' : 'Save entry'}
      </PrimaryBtn>
    </Sheet>
  );
}
