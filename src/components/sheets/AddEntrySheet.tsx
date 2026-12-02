'use client';

import { useEffect, useMemo, useState } from 'react';
import { Banknote, Landmark, Plus } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { formatDDMMYYYY, isoDate } from '@/lib/store';
import { GrabHandle, PrimaryBtn, DangerBtn, Sheet } from '@/components/ui';
import PartyCombobox from '@/components/PartyCombobox';
import type { Entry, EntryType } from '@/lib/types';

export default function AddEntrySheet({
  open,
  initialType = 'in',
  initialParty = '',
  initialSubAccount = '',
  editEntry,
  onClose,
}: {
  open: boolean;
  initialType?: EntryType;
  initialParty?: string;
  initialSubAccount?: string;
  editEntry?: Entry | null;
  onClose: () => void;
}) {
  const { addEntry, updateEntry, deleteEntry, allPartyNames, parties } = useKhata();

  const [type, setType] = useState<EntryType>(initialType);
  const [amount, setAmount] = useState('');
  const [party, setParty] = useState(initialParty);
  const [subAccount, setSubAccount] = useState(initialSubAccount);
  const [creatingNewSub, setCreatingNewSub] = useState(false);
  const [account, setAccount] = useState<'Cash' | 'Bank'>('Cash');
  const [date, setDate] = useState(isoDate());
  const [note, setNote] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    if (open) {
      setConfirmDel(false);
      setCreatingNewSub(false);
      if (editEntry) {
        setType(editEntry.type);
        setAmount(String(editEntry.amount));
        setParty(editEntry.party);
        setSubAccount(editEntry.subAccount || '');
        setAccount(editEntry.account === 'Bank' ? 'Bank' : 'Cash');
        setDate(editEntry.date);
        setNote(editEntry.note || '');
      } else {
        setType(initialType);
        setAmount('');
        setParty(initialParty);
        setSubAccount(initialSubAccount);
        setAccount('Cash');
        setDate(isoDate());
        setNote('');
      }
    }
  }, [open, initialType, initialParty, initialSubAccount, editEntry]);

  const selectedPartySubs = useMemo(() => {
    const clean = party.trim().toLowerCase();
    if (!clean) return [];
    const match = parties.find(p => p.key === clean);
    return match ? match.subAccounts : [];
  }, [parties, party]);

  function handlePartyChange(nextParty: string) {
    if (nextParty.trim().toLowerCase() !== party.trim().toLowerCase()) {
      setSubAccount('');
      setCreatingNewSub(false);
    }
    setParty(nextParty);
  }

  const numAmount = parseFloat(amount);
  const isValid = numAmount > 0 && party.trim().length > 0;

  function handleSave() {
    if (!isValid) return;
    const cleanParty = party.trim();
    const cleanSub = subAccount.trim();

    if (editEntry) {
      updateEntry(editEntry.id, {
        type,
        amount: numAmount,
        party: cleanParty,
        subAccount: cleanSub,
        account,
        date,
        note: note.trim(),
      });
    } else {
      addEntry({
        type,
        amount: numAmount,
        party: cleanParty,
        subAccount: cleanSub,
        account,
        date,
        note: note.trim(),
      });
    }
    onClose();
  }

  function handleDelete() {
    if (!confirmDel) {
      setConfirmDel(true);
      return;
    }
    if (editEntry) {
      deleteEntry(editEntry.id);
    }
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose}>
      <GrabHandle />

      {/* Two Big Action Tabs: Cash IN vs Cash OUT */}
      <div
        style={{
          display: 'flex',
          background: 'var(--bg)',
          borderRadius: 16,
          padding: 4,
          marginBottom: 16,
        }}
      >
        <button
          type="button"
          onClick={() => setType('in')}
          style={{
            flex: 1,
            padding: '12px 0',
            borderRadius: 12,
            fontWeight: 700,
            fontSize: '.95rem',
            background: type === 'in' ? 'var(--green)' : 'transparent',
            color: type === 'in' ? '#fff' : 'var(--mute)',
            boxShadow: type === 'in' ? '0 2px 8px rgba(34,197,94,.3)' : 'none',
            border: 0,
            cursor: 'pointer',
            transition: 'all .15s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: type === 'in' ? '#fff' : 'var(--green)',
              display: 'inline-block',
            }}
          />
          <span>Cash IN (+)</span>
        </button>

        <button
          type="button"
          onClick={() => setType('out')}
          style={{
            flex: 1,
            padding: '12px 0',
            borderRadius: 12,
            fontWeight: 700,
            fontSize: '.95rem',
            background: type === 'out' ? 'var(--red)' : 'transparent',
            color: type === 'out' ? '#fff' : 'var(--mute)',
            boxShadow: type === 'out' ? '0 2px 8px rgba(239,68,68,.3)' : 'none',
            border: 0,
            cursor: 'pointer',
            transition: 'all .15s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: type === 'out' ? '#fff' : 'var(--red)',
              display: 'inline-block',
            }}
          />
          <span>Cash OUT (-)</span>
        </button>
      </div>

      {/* Amount Input */}
      <div style={{ textAlign: 'center', margin: '4px 0 16px' }}>
        <div style={{ fontSize: '.8rem', color: 'var(--mute)', marginBottom: 4 }}>
          {type === 'in' ? 'Amount Received' : 'Amount Spent / Given'}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
          }}
        >
          <span
            style={{
              fontSize: '2rem',
              fontWeight: 700,
              color: type === 'in' ? 'var(--green)' : 'var(--red)',
            }}
          >
            ₹
          </span>
          <input
            type="number"
            inputMode="decimal"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0"
            className="num"
            style={{
              width: '200px',
              fontSize: '2.4rem',
              fontWeight: 800,
              border: 0,
              outline: 0,
              background: 'none',
              textAlign: 'center',
              color: type === 'in' ? 'var(--green)' : 'var(--red)',
            }}
          />
        </div>
      </div>

      {/* Main Account Combobox Select Input */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: '.82rem', fontWeight: 600, color: 'var(--mute)', marginBottom: 6 }}>
          Main Account
        </div>
        <PartyCombobox
          value={party}
          onChange={handlePartyChange}
          parties={parties}
          allPartyNames={allPartyNames}
          placeholder="Select or search Main Account..."
        />

        {/* Optional Sub-Account Picker (shown once a Main Account is chosen) */}
        {party.trim().length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div
              style={{
                fontSize: '.76rem',
                fontWeight: 600,
                color: 'var(--mute)',
                marginBottom: 6,
              }}
            >
              Sub-Account (Optional)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button
                type="button"
                onClick={() => {
                  setSubAccount('');
                  setCreatingNewSub(false);
                }}
                style={{
                  padding: '5px 10px',
                  borderRadius: 16,
                  fontSize: '.76rem',
                  fontWeight: 600,
                  background: !subAccount.trim() && !creatingNewSub ? 'var(--accent)' : 'var(--bg)',
                  color: !subAccount.trim() && !creatingNewSub ? '#ffffff' : 'var(--ink)',
                  border: `1px solid ${!subAccount.trim() && !creatingNewSub ? 'var(--accent)' : 'var(--line)'}`,
                  cursor: 'pointer',
                }}
              >
                Main Account (Direct)
              </button>

              {selectedPartySubs.map(sub => {
                const isActive =
                  !creatingNewSub &&
                  subAccount.trim().toLowerCase() === sub.key;
                return (
                  <button
                    key={sub.key}
                    type="button"
                    onClick={() => {
                      setSubAccount(sub.name);
                      setCreatingNewSub(false);
                    }}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 16,
                      fontSize: '.76rem',
                      fontWeight: 600,
                      background: isActive ? 'var(--accent)' : 'var(--bg)',
                      color: isActive ? '#ffffff' : 'var(--ink)',
                      border: `1px solid ${isActive ? 'var(--accent)' : 'var(--line)'}`,
                      cursor: 'pointer',
                    }}
                  >
                    {sub.name}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setCreatingNewSub(true);
                  if (selectedPartySubs.some(s => s.key === subAccount.trim().toLowerCase())) {
                    setSubAccount('');
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  padding: '5px 10px',
                  borderRadius: 16,
                  fontSize: '.76rem',
                  fontWeight: 600,
                  background: creatingNewSub ? 'rgba(30,58,138,0.1)' : 'transparent',
                  color: 'var(--accent)',
                  border: '1px dashed var(--accent)',
                  cursor: 'pointer',
                }}
              >
                <Plus size={12} />
                <span>New Sub-Account</span>
              </button>
            </div>

            {(creatingNewSub ||
              (subAccount.trim().length > 0 &&
                !selectedPartySubs.some(s => s.key === subAccount.trim().toLowerCase()))) && (
              <input
                value={subAccount}
                onChange={e => setSubAccount(e.target.value)}
                placeholder="Type sub-account name (e.g. Site A, Branch 1)"
                autoFocus={creatingNewSub}
                style={{
                  width: '100%',
                  marginTop: 8,
                  background: 'var(--bg)',
                  border: '1.5px solid var(--accent)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '9px 12px',
                  fontSize: '.86rem',
                  color: 'var(--ink)',
                  outline: 0,
                }}
              />
            )}
          </div>
        )}
      </div>

      {/* Payment Account: Cash vs Bank */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--mute)', marginBottom: 6 }}>
          Payment Account
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            onClick={() => setAccount('Cash')}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '11px',
              borderRadius: 12,
              background: account === 'Cash' ? 'var(--card)' : 'var(--bg)',
              border: `1.5px solid ${account === 'Cash' ? 'var(--accent)' : 'transparent'}`,
              color: account === 'Cash' ? 'var(--accent)' : 'var(--ink)',
              fontWeight: 600,
              fontSize: '.9rem',
              cursor: 'pointer',
              boxShadow: account === 'Cash' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <Banknote size={18} />
            <span>Cash</span>
          </button>
          <button
            type="button"
            onClick={() => setAccount('Bank')}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '11px',
              borderRadius: 12,
              background: account === 'Bank' ? 'var(--card)' : 'var(--bg)',
              border: `1.5px solid ${account === 'Bank' ? 'var(--accent)' : 'transparent'}`,
              color: account === 'Bank' ? 'var(--accent)' : 'var(--ink)',
              fontWeight: 600,
              fontSize: '.9rem',
              cursor: 'pointer',
              boxShadow: account === 'Bank' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <Landmark size={18} />
            <span>Bank</span>
          </button>
        </div>
      </div>

      {/* Date & Optional Note */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          style={{
            width: '135px',
            background: 'var(--bg)',
            border: '1.5px solid var(--line)',
            borderRadius: 'var(--radius-sm)',
            padding: '10px 12px',
            color: 'var(--ink)',
            outline: 0,
            fontSize: '.85rem',
            fontWeight: 600,
          }}
        />
        <input
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Note or bill no. (optional)"
          style={{
            flex: 1,
            background: 'var(--bg)',
            border: '1.5px solid var(--line)',
            borderRadius: 'var(--radius-sm)',
            padding: '10px 12px',
            color: 'var(--ink)',
            outline: 0,
            fontSize: '.85rem',
          }}
        />
      </div>

      {/* Save Button */}
      <PrimaryBtn onClick={handleSave} disabled={!isValid}>
        {editEntry ? 'Save Changes' : type === 'in' ? 'Record Cash IN' : 'Record Cash OUT'}
      </PrimaryBtn>

      {/* Delete in edit mode */}
      {editEntry && (
        <div style={{ marginTop: 8 }}>
          <DangerBtn onClick={handleDelete}>
            {confirmDel ? 'Confirm Delete? Click to proceed' : 'Delete Entry'}
          </DangerBtn>
        </div>
      )}
    </Sheet>
  );
}
