'use client';

import { useState } from 'react';
import { User, Phone } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { GrabHandle, PrimaryBtn, Sheet } from '@/components/ui';
import { isoDate } from '@/lib/store';

export default function AddPartySheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { addParty, addEntry } = useKhata();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');
  const [balanceType, setBalanceType] = useState<'owe_you' | 'you_owe'>('owe_you');
  const [error, setError] = useState(false);

  function handleSave() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(true);
      return;
    }

    addParty(trimmed, phone.trim());

    const openAmt = parseFloat(openingBalance);
    if (openAmt > 0) {
      addEntry({
        type: balanceType === 'owe_you' ? 'out' : 'in',
        amount: openAmt,
        party: trimmed,
        account: 'Cash',
        date: isoDate(),
        note: 'Opening Balance',
      });
    }

    setName('');
    setPhone('');
    setOpeningBalance('');
    setError(false);
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose}>
      <GrabHandle />
      <h3 style={{ margin: '0 0 16px', fontWeight: 800, fontSize: '1.2rem' }}>
        Add New Party / Account
      </h3>

      {/* Name Input */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--mute)', marginBottom: 6 }}>
          Party or Business Name *
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            background: 'var(--bg)',
            border: `1.5px solid ${error ? 'var(--red)' : 'var(--line)'}`,
            borderRadius: 'var(--radius-sm)',
            padding: '0 12px',
          }}
        >
          <User size={18} color="var(--mute)" style={{ marginRight: 8 }} />
          <input
            autoFocus
            value={name}
            onChange={e => {
              setName(e.target.value);
              setError(false);
            }}
            placeholder="e.g. ABC Enterprises, Sharmaji, Electric Dept"
            style={{
              flex: 1,
              padding: '12px 0',
              border: 0,
              background: 'none',
              outline: 0,
              fontSize: '.95rem',
              color: 'var(--ink)',
            }}
          />
        </div>
        {error && (
          <div style={{ fontSize: '.75rem', color: 'var(--red)', marginTop: 4 }}>
            Party name is required
          </div>
        )}
      </div>

      {/* Phone Input */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--mute)', marginBottom: 6 }}>
          Phone Number (Optional)
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            background: 'var(--bg)',
            border: '1.5px solid var(--line)',
            borderRadius: 'var(--radius-sm)',
            padding: '0 12px',
          }}
        >
          <Phone size={18} color="var(--mute)" style={{ marginRight: 8 }} />
          <input
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            placeholder="e.g. +91 98765 43210"
            style={{
              flex: 1,
              padding: '12px 0',
              border: 0,
              background: 'none',
              outline: 0,
              fontSize: '.95rem',
              color: 'var(--ink)',
            }}
          />
        </div>
      </div>

      {/* Optional Opening Balance */}
      <div
        style={{
          background: 'var(--bg)',
          borderRadius: 14,
          padding: '12px',
          marginBottom: 18,
          border: '1px solid var(--line)',
        }}
      >
        <div style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--mute)', marginBottom: 8 }}>
          Opening Balance (Optional)
        </div>
        <input
          type="number"
          inputMode="decimal"
          value={openingBalance}
          onChange={e => setOpeningBalance(e.target.value)}
          placeholder="₹ 0 (Leave blank if none)"
          className="num"
          style={{
            width: '100%',
            background: 'var(--card)',
            border: '1px solid var(--line)',
            borderRadius: 10,
            padding: '10px 12px',
            fontSize: '.95rem',
            color: 'var(--ink)',
            outline: 0,
            marginBottom: 8,
          }}
        />

        {parseFloat(openingBalance) > 0 && (
          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            <button
              type="button"
              onClick={() => setBalanceType('owe_you')}
              style={{
                flex: 1,
                padding: '8px',
                borderRadius: 8,
                fontSize: '.78rem',
                fontWeight: 600,
                background: balanceType === 'owe_you' ? 'var(--green)' : 'var(--card)',
                color: balanceType === 'owe_you' ? '#ffffff' : 'var(--ink)',
                border: `1px solid ${balanceType === 'owe_you' ? 'var(--green)' : 'var(--line)'}`,
                cursor: 'pointer',
              }}
            >
              They owe you (Receivable)
            </button>
            <button
              type="button"
              onClick={() => setBalanceType('you_owe')}
              style={{
                flex: 1,
                padding: '8px',
                borderRadius: 8,
                fontSize: '.78rem',
                fontWeight: 600,
                background: balanceType === 'you_owe' ? 'var(--red)' : 'var(--card)',
                color: balanceType === 'you_owe' ? '#ffffff' : 'var(--ink)',
                border: `1px solid ${balanceType === 'you_owe' ? 'var(--red)' : 'var(--line)'}`,
                cursor: 'pointer',
              }}
            >
              You owe them (Payable)
            </button>
          </div>
        )}
      </div>

      <PrimaryBtn onClick={handleSave} disabled={!name.trim()}>
        Save Party
      </PrimaryBtn>
    </Sheet>
  );
}
