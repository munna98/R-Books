'use client';

import { useRef, useState } from 'react';
import { ContactRound, FolderKanban, Phone, User } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { PrimaryBtn, SubPage } from '@/components/ui';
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

export default function AddPartyPage({
  open,
  initialMode = 'party',
  editParty = null,
  onEdited,
  onClose,
}: {
  open: boolean;
  initialMode?: LedgerCreateMode;
  editParty?: PartySummary | null;
  onEdited?: (nextName: string) => void;
  onClose: () => void;
}) {
  const effectiveMode: LedgerCreateMode = editParty ? 'party' : initialMode;
  const formKey = open
    ? editParty
      ? `edit-${editParty.key}`
      : `open-${effectiveMode}`
    : 'closed';

  return (
    <SubPage
      open={open}
      onClose={onClose}
      title={
        editParty
          ? 'Edit Account'
          : effectiveMode === 'party'
          ? 'New Account'
          : 'New Group'
      }
      description={
        editParty
          ? 'Update account name or phone number'
          : effectiveMode === 'party'
          ? 'Add a person, staff member, shop, or customer'
          : 'Groups tag your spending & loans (e.g. Home, Business)'
      }
    >
      <AddPartyPageForm
        key={formKey}
        mode={effectiveMode}
        editParty={editParty}
        onEdited={onEdited}
        onClose={onClose}
      />
    </SubPage>
  );
}

function AddPartyPageForm({
  mode,
  editParty,
  onEdited,
  onClose,
}: {
  mode: LedgerCreateMode;
  editParty: PartySummary | null;
  onEdited?: (nextName: string) => void;
  onClose: () => void;
}) {
  const { addCategory, addParty, updateParty, addEntry, categories, parties } = useKhata();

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

  function applyPickedContact(contact: { name: string; phone: string }) {
    // Preserve an existing account's name; only fill its phone number.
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

      const duplicate = parties.some(p => {
        if (editParty && p.key === editParty.key) return false;
        return p.key === trimmed.toLowerCase();
      });
      if (duplicate) {
        setErrorMsg(`Account "${trimmed}" already exists.`);
        return;
      }
    } else {
      if (!trimmed) {
        setErrorMsg('Group name is required.');
        return;
      }
      const duplicateCat = categories.some(c => c.key === trimmed.toLowerCase());
      if (duplicateCat) {
        setErrorMsg(`Group "${trimmed}" already exists.`);
        return;
      }
    }

    setSaving(true);
    try {
      if (isPartyMode) {
        if (editParty) {
          await updateParty(editParty.name, {
            name: trimmed,
            phone: phone.trim(),
          });
          onEdited?.(trimmed);
        } else {
          await addParty(trimmed, phone.trim());

          const openAmt = parseFloat(openingBalance);
          if (openAmt > 0) {
            await addEntry({
              type: balanceType === 'owe_you' ? 'out' : 'in',
              kind: 'debt',
              amount: openAmt,
              category: DEFAULT_CATEGORY,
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

  const canSubmit = !saving && name.trim().length > 0;

  return (
    <div className="space-y-4 pb-2">
      {/* Name Input (Primary) */}
      <div>
        <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
          {isPartyMode ? 'Account Name *' : 'Group Name *'}
        </label>
        <div
          className={`flex items-center bg-[var(--card)] rounded-xl px-3 border transition-colors ${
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
            onChange={e => {
              setName(e.target.value);
              setErrorMsg('');
            }}
            placeholder={
              isPartyMode
                ? 'e.g. Driver, Rahul, Supermarket'
                : 'e.g. Home, Business, Personal, Travel'
            }
            className="flex-1 py-2.5 border-0 bg-transparent outline-none text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]"
          />
        </div>
        {errorMsg && (
          <div className="text-xs text-[var(--rose)] mt-1 font-semibold">{errorMsg}</div>
        )}
      </div>

      {/* Phone & Opening Balance (Party mode only) */}
      {isPartyMode && (
        <>
          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
              Phone Number (Optional)
            </label>
            <div className="flex items-center bg-[var(--card)] border border-[var(--input)] rounded-xl px-3 focus-within:border-[var(--ring)]">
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
          </div>

          {!isEditing && (
            <div className="bg-[var(--card)] rounded-xl p-3.5 border border-[var(--border)] space-y-2">
              <div>
                <div className="text-xs font-semibold text-[var(--foreground)]">
                  Previous Loan / Due Balance (Optional)
                </div>
                <div className="text-[11px] text-[var(--muted-foreground)]">
                  Already owe each other money before using this app? Enter it here.
                </div>
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={formatIndianAmountInput(openingBalance)}
                onChange={e => setOpeningBalance(sanitizeAmountInput(e.target.value))}
                placeholder="₹ 0 (Leave blank if starting fresh)"
                className="num w-full bg-[var(--background)] border border-[var(--border)] rounded-xl px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--ring)]"
              />

              {parseFloat(openingBalance) > 0 && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setBalanceType('owe_you')}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                      balanceType === 'owe_you'
                        ? 'bg-[var(--emerald)] text-white border-[var(--emerald)]'
                        : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)]'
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
                        : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)]'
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
          : 'Create Group'}
      </PrimaryBtn>
    </div>
  );
}
