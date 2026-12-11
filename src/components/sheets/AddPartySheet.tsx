'use client';

import { useRef, useState } from 'react';
import { ContactRound, FolderKanban, Phone, Plus, User } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { PrimaryBtn, Sheet } from '@/components/ui';
import {
  DEFAULT_CATEGORY,
  formatIndianAmountInput,
  isoDate,
  sanitizeAmountInput,
} from '@/lib/store';

import {
  pickNativePhoneContact,
  readVCardContact,
  supportsNativeContactPicker,
} from '@/lib/contactPicker';

import type { PartySummary } from '@/lib/types';

export type LedgerCreateMode = 'category' | 'party';

export default function AddPartySheet({
  open,
  initialMode = 'party',
  initialCategory = '',
  editParty = null,
  onEdited,
  onClose,
}: {
  open: boolean;
  initialMode?: LedgerCreateMode;
  initialCategory?: string;
  editParty?: PartySummary | null;
  onEdited?: (nextCategory: string, nextName: string) => void;
  onClose: () => void;
}) {
  const effectiveMode: LedgerCreateMode =
    editParty || initialCategory.trim() ? 'party' : initialMode;
  const formKey = open
    ? editParty
      ? `edit-${editParty.compositeKey}`
      : `open-${effectiveMode}-${initialCategory}`
    : 'closed';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        editParty
          ? 'Edit Account'
          : effectiveMode === 'party'
          ? 'New Account'
          : 'New Category'
      }
      description={
        editParty
          ? 'Update account name, category, or phone number'
          : effectiveMode === 'party'
          ? 'Add a person, customer, supplier, or ledger account to track'
          : 'Categories classify how you group and treat different accounts'
      }
    >
      <AddPartySheetForm
        key={formKey}
        mode={effectiveMode}
        initialCategory={initialCategory}
        editParty={editParty}
        onEdited={onEdited}
        onClose={onClose}
      />
    </Sheet>
  );
}

function AddPartySheetForm({
  mode,
  initialCategory,
  editParty,
  onEdited,
  onClose,
}: {
  mode: LedgerCreateMode;
  initialCategory: string;
  editParty: PartySummary | null;
  onEdited?: (nextCategory: string, nextName: string) => void;
  onClose: () => void;
}) {
  const { addCategory, addParty, updateParty, addEntry, categories } = useKhata();

  const defaultCat =
    editParty?.category ||
    initialCategory.trim() ||
    categories[0]?.name ||
    DEFAULT_CATEGORY;

  const [selectedCategory, setSelectedCategory] = useState(defaultCat);
  const [creatingInlineCat, setCreatingInlineCat] = useState(false);
  const [inlineCatName, setInlineCatName] = useState('');

  const [name, setName] = useState(editParty?.name || '');
  const [phone, setPhone] = useState(editParty?.phone || '');
  const [openingBalance, setOpeningBalance] = useState('');
  const [balanceType, setBalanceType] = useState<'owe_you' | 'you_owe'>('owe_you');
  const [errorMsg, setErrorMsg] = useState('');
  const [contactError, setContactError] = useState('');
  const [saving, setSaving] = useState(false);
  const contactFileRef = useRef<HTMLInputElement>(null);

  const isPartyMode = mode === 'party';
  const isEditing = Boolean(editParty);
  const resolvedCategoryName = creatingInlineCat
    ? inlineCatName.trim()
    : selectedCategory.trim();

  function applyPickedContact(contact: { name: string; phone: string }) {
    // Preserve an existing ledger account's name; only fill its phone number.
    if (!isEditing && contact.name) setName(contact.name);
    if (contact.phone) setPhone(contact.phone);
    setContactError(
      contact.phone ? '' : 'No phone number was found. You can enter it manually.'
    );
  }

  async function handlePickContact() {
    setContactError('');
    if (!supportsNativeContactPicker()) {
      contactFileRef.current?.click();
      return;
    }

    try {
      const contact = await pickNativePhoneContact();
      if (contact) applyPickedContact(contact);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      // Fall back to selecting a single exported vCard if native picking fails.
      contactFileRef.current?.click();
    }
  }

  async function handleVCardChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      applyPickedContact(await readVCardContact(file));
    } catch (error) {
      setContactError(
        error instanceof Error ? error.message : 'Could not read this contact file.'
      );
    }
  }

  async function handleSave() {
    if (saving) return;
    const trimmed = name.trim();

    if (isPartyMode) {
      if (!trimmed) {
        setErrorMsg('Account name is required.');
        return;
      }
      if (!resolvedCategoryName) {
        setErrorMsg('Please select or enter a Category.');
        return;
      }

      const existingCat = categories.find(
        c => c.key === resolvedCategoryName.toLowerCase()
      );
      const duplicate = existingCat?.parties.some(p => {
        if (editParty && p.compositeKey === editParty.compositeKey) return false;
        return p.key === trimmed.toLowerCase();
      });
      if (duplicate) {
        setErrorMsg(
          `Account "${trimmed}" already exists under ${existingCat?.name || resolvedCategoryName}.`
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
      if (isPartyMode) {
        const finalCat = resolvedCategoryName || DEFAULT_CATEGORY;
        if (editParty) {
          await updateParty(editParty.category, editParty.name, {
            category: finalCat,
            name: trimmed,
            phone: phone.trim(),
          });
          onEdited?.(finalCat, trimmed);
        } else {
          await addParty(finalCat, trimmed, phone.trim());

          const openAmt = parseFloat(openingBalance);
          if (openAmt > 0) {
            await addEntry({
              type: balanceType === 'owe_you' ? 'out' : 'in',
              amount: openAmt,
              category: finalCat,
              party: trimmed,
              account: 'Cash',
              date: isoDate(),
              note: 'Opening Balance',
            });
          }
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
    (!isPartyMode || resolvedCategoryName.length > 0);

  return (
    <div className="space-y-4">
      {/* Name Input (Primary) */}
      <div>
        <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
          {isPartyMode ? 'Account Name *' : 'Category Name *'}
        </label>
        <div
          className={`flex items-center bg-[var(--background)] rounded-xl px-3 border transition-colors ${
            errorMsg
              ? 'border-[var(--rose)]'
              : 'border-[var(--input)] focus-within:border-[var(--ring)]'
          }`}
        >
          {isPartyMode ? (
            <User size={16} className="text-[var(--muted-foreground)] mr-2 shrink-0" />
          ) : (
            <FolderKanban
              size={16}
              className="text-[var(--muted-foreground)] mr-2 shrink-0"
            />
          )}
          <input
            value={name}
            autoFocus
            onChange={e => {
              setName(e.target.value);
              setErrorMsg('');
            }}
            placeholder={
              isPartyMode
                ? 'e.g. Rahul, ABC Suppliers, Office Rent'
                : 'e.g. Customers, Suppliers, Staff, Expenses'
            }
            className="flex-1 py-2.5 border-0 bg-transparent outline-none text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]"
          />
        </div>
        {errorMsg && (
          <div className="text-xs text-[var(--rose)] mt-1 font-semibold">{errorMsg}</div>
        )}
      </div>

      {/* Category Classification (Party mode only — secondary attribute of the party) */}
      {isPartyMode && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-[var(--foreground)]">
              Account Category
            </label>
            <span className="text-[11px] text-[var(--muted-foreground)]">
              How you classify this account
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map(c => {
              const isSelected =
                !creatingInlineCat &&
                selectedCategory.trim().toLowerCase() === c.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => {
                    setCreatingInlineCat(false);
                    setSelectedCategory(c.name);
                    setErrorMsg('');
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                    isSelected
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                      : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setCreatingInlineCat(true);
                setErrorMsg('');
              }}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border border-dashed transition-colors ${
                creatingInlineCat
                  ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]'
                  : 'bg-transparent text-[var(--accent-foreground)] border-[var(--border)] hover:border-[var(--accent)]'
              }`}
            >
              <Plus size={12} />
              <span>New</span>
            </button>
          </div>

          {creatingInlineCat && (
            <input
              value={inlineCatName}
              onChange={e => {
                setInlineCatName(e.target.value);
                setErrorMsg('');
              }}
              placeholder="New category name (e.g. Customers, Staff)"
              autoFocus
              className="w-full mt-2 bg-[var(--background)] border border-[var(--ring)] rounded-xl px-3 py-2 text-sm text-[var(--foreground)] outline-none"
            />
          )}
        </div>
      )}

      {/* Phone & Opening Balance (Party mode only) */}
      {isPartyMode && (
        <>
          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
              Phone Number (Optional)
            </label>
            <div className="flex items-center bg-[var(--background)] border border-[var(--input)] rounded-xl px-3 focus-within:border-[var(--ring)]">
              <Phone size={16} className="text-[var(--muted-foreground)] mr-2 shrink-0" />
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="flex-1 py-2.5 border-0 bg-transparent outline-none text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]"
              />
              <button
                type="button"
                onClick={handlePickContact}
                aria-label="Choose a contact from your phone"
                title="Choose from phone contacts"
                className="ml-2 shrink-0 h-9 w-9 rounded-lg grid place-items-center text-[var(--primary)] hover:bg-[var(--muted)] focus-ring"
              >
                <ContactRound size={18} />
              </button>
              <input
                ref={contactFileRef}
                type="file"
                accept=".vcf,text/vcard,text/x-vcard"
                onChange={handleVCardChange}
                className="hidden"
                aria-label="Choose a vCard contact file"
              />
            </div>
            {contactError && (
              <div className="text-xs text-[var(--rose)] mt-1">{contactError}</div>
            )}
            {!supportsNativeContactPicker() && (
              <div className="text-[11px] text-[var(--muted-foreground)] mt-1">
                iPhone: share one contact as a vCard (.vcf), save it to Files, then select it here.
              </div>
            )}
          </div>

          {!isEditing && (
            <div className="bg-[var(--background)] rounded-xl p-3.5 border border-[var(--border)] space-y-2">
              <div>
                <div className="text-xs font-semibold text-[var(--foreground)]">
                  Opening Balance (Optional)
                </div>
                <div className="text-[11px] text-[var(--muted-foreground)]">
                  Already have an existing balance for this account? Enter it here.
                </div>
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={formatIndianAmountInput(openingBalance)}
                onChange={e => setOpeningBalance(sanitizeAmountInput(e.target.value))}
                placeholder="₹ 0 (Leave blank if starting fresh)"
                className="num w-full bg-[var(--card)] border border-[var(--border)] rounded-xl px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--ring)]"
              />

              {parseFloat(openingBalance) > 0 && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setBalanceType('owe_you')}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                      balanceType === 'owe_you'
                        ? 'bg-[var(--emerald)] text-white border-[var(--emerald)]'
                        : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
                    }`}
                  >
                    They owe you
                  </button>
                  <button
                    type="button"
                    onClick={() => setBalanceType('you_owe')}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                      balanceType === 'you_owe'
                        ? 'bg-[var(--rose)] text-white border-[var(--rose)]'
                        : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
                    }`}
                  >
                    You owe them
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <PrimaryBtn onClick={handleSave} disabled={!canSubmit}>
        {saving
          ? 'Saving...'
          : isEditing
          ? 'Save Changes'
          : isPartyMode
          ? 'Create Account'
          : 'Create Category'}
      </PrimaryBtn>
    </div>
  );
}
