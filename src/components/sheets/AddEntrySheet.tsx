'use client';

import { useState } from 'react';
import { Banknote, Landmark, Plus } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { DEFAULT_CATEGORY, isoDate } from '@/lib/store';
import { GrabHandle, PrimaryBtn, DangerBtn, Sheet } from '@/components/ui';
import PartyCombobox from '@/components/PartyCombobox';
import type { Entry, EntryType } from '@/lib/types';

export default function AddEntrySheet({
  open,
  initialType = 'in',
  initialCategory = '',
  initialParty = '',
  editEntry,
  onClose,
}: {
  open: boolean;
  initialType?: EntryType;
  initialCategory?: string;
  initialParty?: string;
  editEntry?: Entry | null;
  onClose: () => void;
}) {
  const formKey = open
    ? `open-${editEntry?.id ?? 'new'}-${initialType}-${initialCategory}-${initialParty}`
    : 'closed';

  return (
    <Sheet open={open} onClose={onClose}>
      <GrabHandle />
      <AddEntrySheetForm
        key={formKey}
        initialType={initialType}
        initialCategory={initialCategory}
        initialParty={initialParty}
        editEntry={editEntry}
        onClose={onClose}
      />
    </Sheet>
  );
}

function AddEntrySheetForm({
  initialType,
  initialCategory,
  initialParty,
  editEntry,
  onClose,
}: {
  initialType: EntryType;
  initialCategory: string;
  initialParty: string;
  editEntry?: Entry | null;
  onClose: () => void;
}) {
  const {
    addEntry,
    updateEntry,
    deleteEntry,
    allCategoryNames,
    parties,
  } = useKhata();

  const [type, setType] = useState<EntryType>(editEntry ? editEntry.type : initialType);
  const [amount, setAmount] = useState(editEntry ? String(editEntry.amount) : '');
  const [category, setCategory] = useState(
    editEntry ? editEntry.category || DEFAULT_CATEGORY : initialCategory
  );
  const [creatingNewCategory, setCreatingNewCategory] = useState(false);
  const [party, setParty] = useState(editEntry ? editEntry.party : initialParty);
  const [account, setAccount] = useState<'Cash' | 'Bank'>(
    editEntry?.account === 'Bank' ? 'Bank' : 'Cash'
  );
  const [date, setDate] = useState(editEntry ? editEntry.date : isoDate());
  const [note, setNote] = useState(editEntry ? editEntry.note || '' : '');
  const [confirmDel, setConfirmDel] = useState(false);

  function handleCategorySelect(nextCategory: string) {
    setCreatingNewCategory(false);
    if (nextCategory.trim().toLowerCase() !== category.trim().toLowerCase()) {
      const currentPartyObj = parties.find(
        p => p.key === party.trim().toLowerCase() && p.categoryKey === category.trim().toLowerCase()
      );
      const existsInNext = parties.some(
        p => p.key === party.trim().toLowerCase() && p.categoryKey === nextCategory.trim().toLowerCase()
      );
      if (currentPartyObj && !existsInNext) {
        setParty('');
      }
    }
    setCategory(nextCategory);
  }

  function handlePartyChange(nextParty: string, resolvedCategory?: string) {
    setParty(nextParty);
    if (resolvedCategory && resolvedCategory.trim()) {
      setCategory(resolvedCategory.trim());
      setCreatingNewCategory(false);
    } else if (nextParty.trim() && !category.trim()) {
      setCategory(allCategoryNames[0] || DEFAULT_CATEGORY);
    }
  }

  const resolvedCategory = category.trim() || (party.trim() ? allCategoryNames[0] || DEFAULT_CATEGORY : '');
  const numAmount = parseFloat(amount);
  const isValid = numAmount > 0 && party.trim().length > 0 && resolvedCategory.length > 0;

  function handleSave() {
    if (!isValid) return;
    const cleanCategory = resolvedCategory;
    const cleanParty = party.trim();

    if (editEntry) {
      updateEntry(editEntry.id, {
        type,
        amount: numAmount,
        category: cleanCategory,
        party: cleanParty,
        account,
        date,
        note: note.trim(),
      });
    } else {
      addEntry({
        type,
        amount: numAmount,
        category: cleanCategory,
        party: cleanParty,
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
    <>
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

      {/* Category Picker */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--mute)', marginBottom: 6 }}>
          Category
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button
            type="button"
            onClick={() => {
              setCategory('');
              setCreatingNewCategory(false);
            }}
            style={{
              padding: '5px 10px',
              borderRadius: 16,
              fontSize: '.76rem',
              fontWeight: 600,
              background: !category.trim() && !creatingNewCategory ? 'var(--accent)' : 'var(--bg)',
              color: !category.trim() && !creatingNewCategory ? '#ffffff' : 'var(--ink)',
              border: `1px solid ${!category.trim() && !creatingNewCategory ? 'var(--accent)' : 'var(--line)'}`,
              cursor: 'pointer',
            }}
          >
            All Categories
          </button>

          {allCategoryNames.map(catName => {
            const isActive =
              !creatingNewCategory &&
              category.trim().toLowerCase() === catName.trim().toLowerCase();
            return (
              <button
                key={catName}
                type="button"
                onClick={() => handleCategorySelect(catName)}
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
                {catName}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setCreatingNewCategory(true);
              if (
                allCategoryNames.some(
                  c => c.trim().toLowerCase() === category.trim().toLowerCase()
                )
              ) {
                setCategory('');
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
              background: creatingNewCategory ? 'rgba(30,58,138,0.1)' : 'transparent',
              color: 'var(--accent)',
              border: '1px dashed var(--accent)',
              cursor: 'pointer',
            }}
          >
            <Plus size={12} />
            <span>New Category</span>
          </button>
        </div>

        {(creatingNewCategory ||
          (category.trim().length > 0 &&
            !allCategoryNames.some(
              c => c.trim().toLowerCase() === category.trim().toLowerCase()
            ))) && (
          <input
            value={category}
            onChange={e => setCategory(e.target.value)}
            placeholder="Type category name (e.g. Suppliers, Customers, Expenses)"
            autoFocus={creatingNewCategory}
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

      {/* Party Combobox Select Input (Entries on Parties Only) */}
      <div style={{ marginBottom: 14 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 6,
          }}
        >
          <span style={{ fontSize: '.82rem', fontWeight: 600, color: 'var(--mute)' }}>
            Party *
          </span>
          {resolvedCategory && (
            <span style={{ fontSize: '.72rem', fontWeight: 600, color: 'var(--accent)' }}>
              Under: {resolvedCategory}
            </span>
          )}
        </div>
        <PartyCombobox
          value={party}
          selectedCategory={category}
          onChange={handlePartyChange}
          parties={parties}
          placeholder={
            category.trim()
              ? `Select or create Party under ${category.trim()}...`
              : 'Search Party across all categories...'
          }
        />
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
    </>
  );
}
