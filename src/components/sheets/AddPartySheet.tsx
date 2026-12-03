'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  FolderKanban,
  Phone,
  Plus,
  Search,
  User,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { GrabHandle, PrimaryBtn, Seg, Sheet } from '@/components/ui';
import { isoDate } from '@/lib/store';

export type LedgerCreateMode = 'category' | 'party';

export default function AddPartySheet({
  open,
  initialMode = 'category',
  initialCategory = '',
  onClose,
}: {
  open: boolean;
  initialMode?: LedgerCreateMode;
  initialCategory?: string;
  onClose: () => void;
}) {
  const formKey = open
    ? `open-${initialMode}-${initialCategory}`
    : 'closed';

  return (
    <Sheet open={open} onClose={onClose}>
      <GrabHandle />
      <AddPartySheetForm
        key={formKey}
        initialMode={initialMode}
        initialCategory={initialCategory}
        onClose={onClose}
      />
    </Sheet>
  );
}

function AddPartySheetForm({
  initialMode,
  initialCategory,
  onClose,
}: {
  initialMode: LedgerCreateMode;
  initialCategory: string;
  onClose: () => void;
}) {
  const { addCategory, addParty, addEntry, categories } = useKhata();

  const resolvedInitMode: LedgerCreateMode = initialCategory.trim()
    ? 'party'
    : initialMode;

  const [mode, setMode] = useState<LedgerCreateMode>(resolvedInitMode);
  const [selectedCategory, setSelectedCategory] = useState(
    initialCategory.trim() || (categories.length === 1 ? categories[0].name : '')
  );
  const [catPickerOpen, setCatPickerOpen] = useState(false);
  const [catSearch, setCatSearch] = useState('');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');
  const [balanceType, setBalanceType] = useState<'owe_you' | 'you_owe'>('owe_you');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const cleanCategory = selectedCategory.trim();
  const isPartyMode = mode === 'party';

  const selectedCategoryObj = useMemo(
    () => categories.find(c => c.key === cleanCategory.toLowerCase()),
    [categories, cleanCategory]
  );

  const filteredCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(c => c.name.toLowerCase().includes(q));
  }, [categories, catSearch]);

  function handleModeChange(nextMode: LedgerCreateMode) {
    setMode(nextMode);
    setErrorMsg('');
    setCatPickerOpen(false);
  }

  async function handleSave() {
    if (saving) return;
    const trimmed = name.trim();

    if (isPartyMode) {
      if (!cleanCategory || !selectedCategoryObj) {
        setErrorMsg('Please select an existing Category first.');
        setCatPickerOpen(true);
        return;
      }
      if (!trimmed) {
        setErrorMsg('Party name is required.');
        return;
      }
      const duplicateParty = selectedCategoryObj.parties.some(
        p => p.key === trimmed.toLowerCase()
      );
      if (duplicateParty) {
        setErrorMsg(
          `Party "${trimmed}" already exists under ${selectedCategoryObj.name}.`
        );
        return;
      }
    } else {
      if (!trimmed) {
        setErrorMsg('Category name is required.');
        return;
      }
      const duplicateCat = categories.some(c => c.key === trimmed.toLowerCase());
      if (duplicateCat) {
        setErrorMsg(`Category "${trimmed}" already exists.`);
        return;
      }
    }

    setSaving(true);
    try {
      if (isPartyMode && selectedCategoryObj) {
        await addParty(selectedCategoryObj.name, trimmed, phone.trim());

        const openAmt = parseFloat(openingBalance);
        if (openAmt > 0) {
          await addEntry({
            type: balanceType === 'owe_you' ? 'out' : 'in',
            amount: openAmt,
            category: selectedCategoryObj.name,
            party: trimmed,
            account: 'Cash',
            date: isoDate(),
            note: 'Opening Balance',
          });
        }
      } else {
        await addCategory(trimmed);
      }

      onClose();
    } finally {
      setSaving(false);
    }
  }

  const canSubmit =
    !saving &&
    name.trim().length > 0 &&
    (!isPartyMode || Boolean(selectedCategoryObj));

  return (
    <>
      <h3 style={{ margin: '0 0 12px', fontWeight: 800, fontSize: '1.2rem' }}>
        {isPartyMode ? 'Create Party' : 'Create Category'}
      </h3>

      {/* Mode Switcher: Category vs Party */}
      <div style={{ marginBottom: 14 }}>
        <Seg<LedgerCreateMode>
          value={mode}
          onChange={handleModeChange}
          options={[
            {
              v: 'category',
              label: 'Category',
              color: 'var(--accent)',
              icon: <FolderKanban size={15} />,
            },
            {
              v: 'party',
              label: 'Party',
              color: 'var(--accent)',
              icon: <User size={15} />,
            },
          ]}
        />
      </div>

      {/* Step 1 (Party mode only): Category Picker */}
      {isPartyMode && (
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
              1. Under Category *
            </span>
            <button
              type="button"
              onClick={() => handleModeChange('category')}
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
              + New Category
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCatPickerOpen(prev => !prev)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              background: 'var(--bg)',
              border: `1.5px solid ${catPickerOpen ? 'var(--accent)' : 'var(--line)'}`,
              borderRadius: 'var(--radius-sm)',
              padding: '12px',
              cursor: 'pointer',
              textAlign: 'left',
              color: selectedCategoryObj ? 'var(--ink)' : 'var(--mute)',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <FolderKanban
                size={18}
                color={selectedCategoryObj ? 'var(--accent)' : 'var(--mute)'}
                style={{ flexShrink: 0 }}
              />
              <span
                style={{
                  fontWeight: selectedCategoryObj ? 700 : 500,
                  fontSize: '.94rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {selectedCategoryObj
                  ? selectedCategoryObj.name
                  : categories.length === 0
                  ? 'No Categories yet — create one first'
                  : 'Select Category...'}
              </span>
            </span>
            <ChevronDown
              size={18}
              color="var(--mute)"
              style={{
                flexShrink: 0,
                transform: catPickerOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform .15s',
              }}
            />
          </button>

          {catPickerOpen && (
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
              {categories.length > 5 && (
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
                    value={catSearch}
                    onChange={e => setCatSearch(e.target.value)}
                    placeholder="Filter Categories..."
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

              {filteredCategories.length === 0 ? (
                <div style={{ padding: '12px', textAlign: 'center', fontSize: '.83rem', color: 'var(--mute)' }}>
                  No matching Categories.
                </div>
              ) : (
                filteredCategories.map(c => {
                  const isSelected = selectedCategoryObj?.key === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(c.name);
                        setCatPickerOpen(false);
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
                          {c.name}
                        </div>
                        <div style={{ fontSize: '.72rem', color: 'var(--mute)' }}>
                          {c.parties.length} {c.parties.length === 1 ? 'party' : 'parties'}
                        </div>
                      </div>
                      {isSelected && <Check size={16} color="var(--accent)" strokeWidth={2.5} />}
                    </button>
                  );
                })
              )}

              <button
                type="button"
                onClick={() => handleModeChange('category')}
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
                <span>Create a New Category Instead</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Name Input */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--mute)', marginBottom: 6 }}>
          {isPartyMode ? '2. Party Name *' : 'Category Name *'}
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
          {isPartyMode ? (
            <User size={18} color="var(--mute)" style={{ marginRight: 8 }} />
          ) : (
            <FolderKanban size={18} color="var(--mute)" style={{ marginRight: 8 }} />
          )}
          <input
            value={name}
            onChange={e => {
              setName(e.target.value);
              setErrorMsg('');
            }}
            placeholder={
              isPartyMode
                ? 'e.g. Shakeer, ABC Suppliers, Rent'
                : 'e.g. Customers, Suppliers, Staff, Expenses'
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

      {/* Note on Category Mode */}
      {!isPartyMode && (
        <div
          style={{
            marginBottom: 16,
            padding: '10px 12px',
            borderRadius: 10,
            background: 'rgba(30, 58, 138, 0.05)',
            border: '1px solid rgba(30, 58, 138, 0.14)',
            fontSize: '.78rem',
            color: 'var(--mute)',
            lineHeight: 1.4,
          }}
        >
          Categories group your parties (e.g. <b>Suppliers</b>, <b>Customers</b>, <b>Staff</b>). All cash entries are recorded on parties inside a category.
        </div>
      )}

      {/* Live Hierarchy Preview for Party */}
      {isPartyMode && selectedCategoryObj && name.trim() && (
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
          Category: <b>{selectedCategoryObj.name}</b> → Party: <b>{name.trim()}</b>
        </div>
      )}

      {/* Phone & Opening Balance (Party mode only — entries are on parties only) */}
      {isPartyMode && (
        <>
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
        </>
      )}

      <PrimaryBtn onClick={handleSave} disabled={!canSubmit}>
        {saving
          ? 'Saving...'
          : isPartyMode
          ? 'Create Party'
          : 'Create Category'}
      </PrimaryBtn>
    </>
  );
}
