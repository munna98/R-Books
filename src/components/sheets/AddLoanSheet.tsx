'use client';

import { useEffect, useRef, useState } from 'react';
import { User, ChevronDown, UserPlus, Banknote, Landmark } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { isoDate, LOAN_LABELS, DEFAULT_ACCOUNTS } from '@/lib/store';
import { GrabHandle, PrimaryBtn, Seg, Sheet } from '@/components/ui';
import type { Loan, LoanKind } from '@/lib/types';

export default function AddLoanSheet({
  open,
  initialKind = 'gave',
  initialPerson = '',
  initialAmount,
  editLoan,
  onClose,
}: {
  open: boolean;
  initialKind?: LoanKind;
  initialPerson?: string;
  initialAmount?: number;
  editLoan?: Loan | null;
  onClose: () => void;
}) {
  const { peopleList, addLoan, updateLoan, ensurePerson } = useKhata();

  const [kind, setKind] = useState<LoanKind>(initialKind);
  const [person, setPerson] = useState(initialPerson);
  const [personQ, setPersonQ] = useState(initialPerson);
  const [amount, setAmount] = useState(initialAmount ? String(initialAmount) : '');
  const [account, setAccount] = useState('Cash');
  const [date, setDate] = useState(isoDate());
  const [note, setNote] = useState('');
  const [dropOpen, setDropOpen] = useState(false);
  const [personErr, setPersonErr] = useState(false);
  const pRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      if (editLoan) {
        setKind(editLoan.k);
        setPerson(editLoan.p);
        setPersonQ(editLoan.p);
        setAmount(String(editLoan.a));
        setAccount(editLoan.ac);
        setDate(editLoan.d);
        setNote(editLoan.note || '');
        setDropOpen(false);
        setPersonErr(false);
      } else {
        setKind(initialKind);
        setPerson(initialPerson);
        setPersonQ(initialPerson);
        setAmount(initialAmount ? String(initialAmount) : '');
        setAccount('Cash');
        setDate(isoDate());
        setNote('');
        setDropOpen(false);
        setPersonErr(false);
      }
    }
  }, [open, initialKind, initialPerson, initialAmount, editLoan]);

  const pCandidates = peopleList.filter(p =>
    p.name.toLowerCase().includes(personQ.toLowerCase())
  );

  function pickPerson(name: string) {
    setPerson(name); setPersonQ(name); setDropOpen(false); setPersonErr(false);
  }

  function handleSave() {
    const a = parseFloat(amount);
    if (!person) { setPersonErr(true); return; }
    if (!(a > 0)) return;
    ensurePerson(person);
    if (editLoan) {
      updateLoan(editLoan.id, { k: kind, p: person, a, ac: account, d: date, note });
    } else {
      addLoan({ k: kind, p: person, a, ac: account, d: date, note });
    }
    onClose();
  }

  const isGave = kind === 'gave' || kind === 'paid';

  return (
    <Sheet open={open} onClose={onClose}>
      <GrabHandle />
      <h3 style={{ margin: '0 0 12px', fontWeight: 700, fontSize: '1.15rem' }}>
        {editLoan ? (isGave ? 'Edit: You Gave' : 'Edit: You Got') : (isGave ? 'You Gave' : 'You Got')}
      </h3>

      {/* Kind selector (2 options: You Gave / You Got) */}
      <div style={{ display: 'flex', background: 'var(--bg)', borderRadius: 14, padding: 4, marginBottom: 14 }}>
        <button
          type="button"
          onClick={() => setKind('gave')}
          style={{
            flex: 1, padding: '10px 0', borderRadius: 11, fontWeight: 700, fontSize: '.9rem',
            background: isGave ? 'var(--card)' : 'transparent',
            color: isGave ? 'var(--red)' : 'var(--mute)',
            boxShadow: isGave ? '0 1px 4px rgba(0,0,0,.12)' : 'none',
            border: 0, cursor: 'pointer', transition: 'all .15s',
          }}
        >
          You Gave
        </button>
        <button
          type="button"
          onClick={() => setKind('got')}
          style={{
            flex: 1, padding: '10px 0', borderRadius: 11, fontWeight: 700, fontSize: '.9rem',
            background: !isGave ? 'var(--card)' : 'transparent',
            color: !isGave ? 'var(--green)' : 'var(--mute)',
            boxShadow: !isGave ? '0 1px 4px rgba(0,0,0,.12)' : 'none',
            border: 0, cursor: 'pointer', transition: 'all .15s',
          }}
        >
          You Got
        </button>
      </div>

      {/* Person field */}
      <div style={{ position: 'relative' }}>
        <div
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            background: 'var(--bg)',
            border: `1.5px solid ${personErr ? 'var(--red)' : 'var(--line)'}`,
            borderRadius: 'var(--radius-sm)', padding: '0 8px 0 14px', marginBottom: 8,
          }}
        >
          <User size={18} color="var(--mute)" />
          <input
            ref={pRef}
            value={personQ}
            onChange={e => { setPersonQ(e.target.value); setDropOpen(true); setPersonErr(false); }}
            onFocus={() => { setPersonQ(''); setDropOpen(true); }}
            onBlur={() => { setTimeout(() => setDropOpen(false), 150); setPersonQ(person); }}
            placeholder="Select person"
            style={{
              flex: 1, border: 0, background: 'none', padding: '12px 0',
              outline: 0, fontSize: '1rem', color: 'var(--ink)',
            }}
          />
          <button
            onClick={() => { pRef.current?.focus(); setDropOpen(d => !d); }}
            style={{ padding: '10px 6px', color: 'var(--mute)', display: 'flex', alignItems: 'center' }}
            type="button"
            aria-label="Show people"
          >
            <ChevronDown size={18} />
          </button>
        </div>

        {dropOpen && (
          <div
            style={{
              position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 60,
              background: 'var(--card)', border: '1px solid var(--line)',
              borderRadius: 'var(--radius-sm)', boxShadow: 'var(--shadow-md)',
              maxHeight: 200, overflowY: 'auto',
            }}
          >
            {pCandidates.length === 0 && personQ ? (
              <button
                onMouseDown={() => pickPerson(personQ)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  width: '100%',
                  textAlign: 'left',
                  padding: '11px 14px',
                  color: 'var(--accent)',
                  fontWeight: 600,
                }}
              >
                <UserPlus size={16} />
                <span>Add &quot;{personQ}&quot; as new person</span>
              </button>
            ) : (
              pCandidates.map(p => (
                <button
                  key={p.key}
                  onMouseDown={() => pickPerson(p.name)}
                  style={{
                    display: 'block', width: '100%', textAlign: 'left',
                    padding: '11px 14px', borderBottom: '1px solid var(--line)',
                  }}
                >
                  {p.name}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Amount */}
      <input
        type="number"
        inputMode="decimal"
        value={amount}
        onChange={e => setAmount(e.target.value)}
        placeholder="Amount ₹"
        style={{
          width: '100%', background: 'var(--bg)', border: '1.5px solid var(--line)',
          borderRadius: 'var(--radius-sm)', padding: '12px 14px',
          fontSize: '1.1rem', color: 'var(--ink)', outline: 'none', marginBottom: 8,
        }}
      />

      {/* Account selector (Full width) */}
      <div style={{ margin: '4px 0 8px' }}>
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
      <div style={{ display: 'flex', gap: 8, margin: '8px 0 12px' }}>
        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          style={{
            flex: 1, background: 'var(--bg)', border: '1.5px solid var(--line)',
            borderRadius: 'var(--radius-sm)', padding: '10px 12px',
            color: 'var(--ink)', outline: 'none',
          }}
        />
        <input
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Note"
          style={{
            flex: 1, background: 'var(--bg)', border: '1.5px solid var(--line)',
            borderRadius: 'var(--radius-sm)', padding: '10px 12px',
            color: 'var(--ink)', outline: 'none',
          }}
        />
      </div>

      <PrimaryBtn onClick={handleSave} disabled={!person || !amount}>
        {editLoan ? 'Save changes' : 'Save'}
      </PrimaryBtn>
    </Sheet>
  );
}
