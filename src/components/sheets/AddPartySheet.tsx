'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  FolderTree,
  Phone,
  Plus,
  Search,
  User,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { GrabHandle, PrimaryBtn, Seg, Sheet } from '@/components/ui';
import { isoDate } from '@/lib/store';

export type AccountCreateMode = 'main' | 'sub';

export default function AddPartySheet({
  open,
  initialMode = 'main',
  initialParentParty = '',
  onClose,
}: {
  open: boolean;
  initialMode?: AccountCreateMode;
  initialParentParty?: string;
  onClose: () => void;
}) {
  const { addParty, addSubAccount, addEntry, parties } = useKhata();

  const resolvedInitMode: AccountCreateMode = initialParentParty.trim()
    ? 'sub'
    : initialMode;

  const [mode, setMode] = useState<AccountCreateMode>(resolvedInitMode);
  const [parentParty, setParentParty] = useState(initialParentParty);
  const [parentPickerOpen, setParentPickerOpen] = useState(false);
  const [parentSearch, setParentSearch] = useState('');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');
  const [balanceType, setBalanceType] = useState<'owe_you' | 'you_owe'>('owe_you');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      const nextMode: AccountCreateMode = initialParentParty.trim()
        ? 'sub'
        : initialMode;
      setMode(nextMode);
      setParentParty(initialParentParty);
      setParentPickerOpen(false);
      setParentSearch('');
      setName('');
      setPhone('');
      setOpeningBalance('');
      setBalanceType('owe_you');
      setErrorMsg('');
      setSaving(false);
    }
  }, [open, initialMode, initialParentParty]);

  const cleanParent = parentParty.trim();
  const isSubMode = mode === 'sub';

  const selectedParentObj = useMemo(
    () => parties.find(p => p.key === cleanParent.toLowerCase()),
    [parties, cleanParent]
  );

  const filteredMainAccounts = useMemo(() => {
    const q = parentSearch.trim().toLowerCase();
    if (!q) return parties;
    return parties.filter(
      p => p.name.toLowerCase().includes(q) || (p.phone && p.phone.includes(q))
    );
  }, [parties, parentSearch]);

  function handleModeChange(nextMode: AccountCreateMode) {
    setMode(nextMode);
    setErrorMsg('');
    setParentPickerOpen(false);
  }

  async function handleSave() {
    if (saving) return;
    const trimmed = name.trim();

    if (isSubMode) {
      if (!cleanParent || !selectedParentObj) {
        setErrorMsg('Please select an existing Main Account first.');
        setParentPickerOpen(true);
        return;
      }
      if (!trimmed) {
        setErrorMsg('Sub-Account name is required.');
        return;
      }
      const duplicateSub = selectedParentObj.subAccounts.some(
        s => s.key === trimmed.toLowerCase()
      );
      if (duplicateSub) {
        setErrorMsg(
          `Sub-Account "${trimmed}" already exists under ${selectedParentObj.name}.`
        );
        return;
      }
    } else {
      if (!trimmed) {
        setErrorMsg('Main Account name is required.');
        return;
      }
      const duplicateMain = parties.some(p => p.key === trimmed.toLowerCase());
      if (duplicateMain) {
        setErrorMsg(`Main Account "${trimmed}" already exists.`);
        return;
      }
    }

    setSaving(true);
    try {
      if (isSubMode && selectedParentObj) {
        await addSubAccount(selectedParentObj.name, trimmed, phone.trim());
      } else {
        await addParty(trimmed, phone.trim());
      }

      const openAmt = parseFloat(openingBalance);
      if (openAmt > 0) {
        await addEntry({
          type: balanceType === 'owe_you' ? 'out' : 'in',
          amount: openAmt,
          party: isSubMode && selectedParentObj ? selectedParentObj.name : trimmed,
          subAccount: isSubMode ? trimmed : '',
          account: 'Cash',
          date: isoDate(),
          note: 'Opening Balance',
        });
      }

      onClose();
    } finally {
      setSaving(false);
    }
  }

  const canSubmit =
    !saving &&
    name.trim().length > 0 &&
    (!isSubMode || Boolean(selectedParentObj));

  return (
    <Sheet open={open} onClose={onClose}>
      <GrabHandle />

      <h3 style={{ margin: '0 0 12px', fontWeight: 800, fontSize: '1.2rem' }}>
        {isSubMode ? 'Create Sub-Account' : 'Create Main Account'}
      </h3>

      {/* Explicit Mode Switcher: Main Account vs Sub-Account */}
      <div style={{ marginBottom: 10 }}>
        <Seg<AccountCreateMode>
          value={mode}
          onChange={handleModeChange}
          options={[
            {
              v: 'main',
              label: 'Main Account',
              color: 'var(--accent)',
              icon: <Building2 size={15} />,
            },
            {
              v: 'sub',
              label: 'Sub-Account',
              color: 'var(--accent)',
              icon: <FolderTree size={15} />,
            },
          ]}
        />
      </div>

      {/* 1-line Clarity Helper */}
      <div
        style={{
          fontSize: '.78rem',
          color: 'var(--mute)',
          background: 'var(--bg)',
          padding: '8px 12px',
          borderRadius: 10,
          marginBottom: 14,
          border: '1px solid var(--line)',
        }}
      >
        {isSubMode
          ? 'A Sub-Account belongs inside an existing Main Account (e.g. Site A, Branch 1, Advance).'
          : 'A Main Account is a top-level party, customer, supplier, or business entity.'}
      </div>

      {/* Step 1 (Sub-Account mode only): Strict Main Account Picker */}
      {isSubMode && (
        <div style={{ marginBottom: 12, position: 'relative' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 6,
            }}
          >
            <span style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--mute)' }}>
              1. Under Main Account *
            </span>
            <button
              type="button"
              onClick={() => handleModeChange('main')}
              style={{
                background: 'none',
                border: 0,
                padding: 0,
                fontSize: '.75rem',
                fontWeight: 700,
                color: 'var(--accent)',
                cursor: 'pointer',
              }}
            >
              + New Main Account
            </button>
          </div>

          <button
            type="button"
            onClick={() => setParentPickerOpen(prev => !prev)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              background: 'var(--bg)',
              border: `1.5px solid ${parentPickerOpen ? 'var(--accent)' : 'var(--line)'}`,
              borderRadius: 'var(--radius-sm)',
              padding: '12px',
              cursor: 'pointer',
              textAlign: 'left',
              color: selectedParentObj ? 'var(--ink)' : 'var(--mute)',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <Building2
                size={18}
                color={selectedParentObj ? 'var(--accent)' : 'var(--mute)'}
                style={{ flexShrink: 0 }}
              />
              <span
                style={{
                  fontWeight: selectedParentObj ? 700 : 500,
                  fontSize: '.94rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {selectedParentObj
                  ? selectedParentObj.name
                  : parties.length === 0
                  ? 'No Main Accounts yet — create one first'
                  : 'Select Main Account...'}
              </span>
            </span>
            <ChevronDown
              size={18}
              color="var(--mute)"
              style={{
                flexShrink: 0,
                transform: parentPickerOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform .15s',
              }}
            />
          </button>

          {parentPickerOpen && (
            <div
              style={{
                marginTop: 6,
                background: 'var(--card)',
                border: '1px solid var(--line)',
                borderRadius: 12,
                boxShadow: '0 10px 25px -5px rgba(0,0,0,0.15)',
                maxHeight: 210,
                overflowY: 'auto',
                padding: 6,
              }}
            >
              {parties.length > 5 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 8px',
                    marginBottom: 4,
                    background: 'var(--bg)',
                    borderRadius: 8,
                    border: '1px solid var(--line)',
                  }}
                >
                  <Search size={14} color="var(--mute)" />
                  <input
                    value={parentSearch}
                    onChange={e => setParentSearch(e.target.value)}
                    placeholder="Filter Main Accounts..."
                    style={{
                      flex: 1,
                      border: 0,
                      background: 'none',
                      outline: 0,
                      fontSize: '.85rem',
                      color: 'var(--ink)',
                    }}
                  />
                </div>
              )}

              {filteredMainAccounts.length === 0 ? (
                <div style={{ padding: '12px', textAlign: 'center', fontSize: '.83rem', color: 'var(--mute)' }}>
                  No matching Main Accounts.
                </div>
              ) : (
                filteredMainAccounts.map(p => {
                  const isSelected = selectedParentObj?.key === p.key;
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => {
                        setParentParty(p.name);
                        setParentPickerOpen(false);
                        setErrorMsg('');
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '9px 10px',
                        borderRadius: 8,
                        border: 0,
                        background: isSelected ? 'rgba(30, 58, 138, 0.08)' : 'transparent',
                        color: isSelected ? 'var(--accent)' : 'var(--ink)',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: isSelected ? 700 : 600, fontSize: '.88rem' }}>
                          {p.name}
                        </div>
                        <div style={{ fontSize: '.72rem', color: 'var(--mute)' }}>
                          {p.subAccounts.length}{' '}
                          {p.subAccounts.length === 1 ? 'sub-account' : 'sub-accounts'}
                        </div>
                      </div>
                      {isSelected && <Check size={16} color="var(--accent)" strokeWidth={2.5} />}
                    </button>
                  );
                })
              )}

              <button
                type="button"
                onClick={() => handleModeChange('main')}
                style={{
                  width: '100%',
                  marginTop: 4,
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px dashed var(--accent)',
                  background: 'rgba(30, 58, 138, 0.04)',
                  color: 'var(--accent)',
                  fontWeight: 700,
                  fontSize: '.82rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <Plus size={14} />
                <span>Create a New Main Account Instead</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Name Input */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--mute)', marginBottom: 6 }}>
          {isSubMode ? '2. Sub-Account Name *' : 'Main Account Name *'}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            background: 'var(--bg)',
            border: `1.5px solid ${errorMsg ? 'var(--red)' : 'var(--line)'}`,
            borderRadius: 'var(--radius-sm)',
            padding: '0 12px',
          }}
        >
          {isSubMode ? (
            <FolderTree size={18} color="var(--mute)" style={{ marginRight: 8 }} />
          ) : (
            <User size={18} color="var(--mute)" style={{ marginRight: 8 }} />
          )}
          <input
            value={name}
            onChange={e => {
              setName(e.target.value);
              setErrorMsg('');
            }}
            placeholder={
              isSubMode
                ? 'e.g. Branch 1, Site A, Advance'
                : 'e.g. ABC Enterprises, Sharmaji, Electric Dept'
            }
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
        {errorMsg && (
          <div style={{ fontSize: '.76rem', color: 'var(--red)', marginTop: 5, fontWeight: 600 }}>
            {errorMsg}
          </div>
        )}
      </div>

      {/* Live Hierarchy Preview for Sub-Account */}
      {isSubMode && selectedParentObj && name.trim() && (
        <div
          style={{
            marginBottom: 12,
            padding: '8px 12px',
            borderRadius: 10,
            background: 'rgba(30, 58, 138, 0.06)',
            border: '1px solid rgba(30, 58, 138, 0.18)',
            fontSize: '.78rem',
            color: 'var(--accent)',
            fontWeight: 600,
          }}
        >
          Main Account: <b>{selectedParentObj.name}</b> → Sub-Account: <b>{name.trim()}</b>
        </div>
      )}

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

      <PrimaryBtn onClick={handleSave} disabled={!canSubmit}>
        {saving
          ? 'Saving...'
          : isSubMode
          ? 'Create Sub-Account'
          : 'Create Main Account'}
      </PrimaryBtn>
    </Sheet>
  );
}
