'use client';

import { useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  ImagePlus,
  Landmark,
  Loader2,
  Paperclip,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import {
  formatReceiptSize,
  hasEntryReceipt,
  validateReceiptImage,
} from '@/lib/receipts';
import {
  DEFAULT_CATEGORY,
  formatIndianAmountInput,
  isoDate,
  sanitizeAmountInput,
} from '@/lib/store';
import { DangerBtn, PrimaryBtn, Sheet } from '@/components/ui';
import PartyCombobox from '@/components/PartyCombobox';
import QuickAddEntryWizard from '@/components/sheets/QuickAddEntryWizard';
import ReceiptViewerModal, { useEntryReceiptUrl } from '@/components/ReceiptViewerModal';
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
  const [previewState, setPreviewState] = useState<{
    entry: Entry | null;
    file: File | null;
  } | null>(null);

  function handleSheetClose() {
    setPreviewState(null);
    onClose();
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={handleSheetClose}
        title={editEntry ? 'Edit Transaction' : 'Record Transaction'}
        description={
          editEntry
            ? 'Update details or remove this entry'
            : 'Log money received or paid in seconds'
        }
      >
        {editEntry ? (
          <AddEntrySheetForm
            key={formKey}
            initialType={initialType}
            initialCategory={initialCategory}
            initialParty={initialParty}
            editEntry={editEntry}
            onPreviewReceipt={(file, entry) => setPreviewState({ file, entry })}
            onClose={handleSheetClose}
          />
        ) : (
          <QuickAddEntryWizard
            key={formKey}
            initialType={initialType}
            initialCategory={initialCategory}
            initialParty={initialParty}
            onClose={handleSheetClose}
          />
        )}
      </Sheet>

      <ReceiptViewerModal
        entry={open && previewState ? previewState.entry : null}
        previewFile={open && previewState ? previewState.file : null}
        onClose={() => setPreviewState(null)}
      />
    </>
  );
}

function AddEntrySheetForm({
  initialType,
  initialCategory,
  initialParty,
  editEntry,
  onPreviewReceipt,
  onClose,
}: {
  initialType: EntryType;
  initialCategory: string;
  initialParty: string;
  editEntry?: Entry | null;
  onPreviewReceipt: (file: File | null, entry: Entry | null) => void;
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
  const amountInputRef = useRef<HTMLInputElement>(null);
  const displayAmount = formatIndianAmountInput(amount);

  function handleAmountChange(e: React.ChangeEvent<HTMLInputElement>) {
    const rawVal = e.target.value;
    const caret = e.target.selectionStart ?? rawVal.length;
    const tokensBeforeCaret = rawVal.slice(0, caret).replace(/[^0-9.]/g, '').length;

    const nextRaw = sanitizeAmountInput(rawVal);
    const nextFormatted = formatIndianAmountInput(nextRaw);
    setAmount(nextRaw);

    let nextCaret = nextFormatted.length;
    if (tokensBeforeCaret === 0) {
      nextCaret = 0;
    } else {
      let seen = 0;
      for (let i = 0; i < nextFormatted.length; i++) {
        if (nextFormatted[i] !== ',') seen++;
        if (seen >= tokensBeforeCaret) {
          nextCaret = i + 1;
          break;
        }
      }
    }

    requestAnimationFrame(() => {
      const el = amountInputRef.current;
      if (el && document.activeElement === el) {
        el.setSelectionRange(nextCaret, nextCaret);
      }
    });
  }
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
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [removeExistingReceipt, setRemoveExistingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  const hasExistingReceipt = Boolean(
    editEntry && hasEntryReceipt(editEntry) && !removeExistingReceipt && !receiptFile
  );
  const hasAnyReceipt = Boolean(receiptFile || hasExistingReceipt);
  const { url: previewUrl, loading: previewLoading } = useEntryReceiptUrl(
    hasExistingReceipt ? editEntry : null,
    receiptFile
  );

  function handleReceiptSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validationError = validateReceiptImage(file);
    if (validationError) {
      setReceiptError(validationError);
      return;
    }

    setReceiptError(null);
    setReceiptFile(file);
    setRemoveExistingReceipt(false);
  }

  function handleRemoveReceipt() {
    setReceiptError(null);
    setReceiptFile(null);
    if (editEntry && hasEntryReceipt(editEntry)) {
      setRemoveExistingReceipt(true);
    }
  }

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

  const resolvedCategory =
    category.trim() || (party.trim() ? allCategoryNames[0] || DEFAULT_CATEGORY : '');
  const numAmount = parseFloat(amount);
  const isValid = numAmount > 0 && party.trim().length > 0 && resolvedCategory.length > 0;

  async function handleSave() {
    if (!isValid || isSaving) return;
    setIsSaving(true);
    setReceiptError(null);

    try {
      const cleanCategory = resolvedCategory;
      const cleanParty = party.trim();

      if (editEntry) {
        await updateEntry(
          editEntry.id,
          {
            type,
            amount: numAmount,
            category: cleanCategory,
            party: cleanParty,
            account,
            date,
            note: note.trim(),
          },
          {
            receiptFile,
            removeReceipt: removeExistingReceipt,
          }
        );
      } else {
        await addEntry(
          {
            type,
            amount: numAmount,
            category: cleanCategory,
            party: cleanParty,
            account,
            date,
            note: note.trim(),
          },
          receiptFile
        );
      }
      onClose();
    } catch (err) {
      setReceiptError(
        err instanceof Error ? err.message : 'Could not save receipt attachment.'
      );
    } finally {
      setIsSaving(false);
    }
  }

  function handleDelete() {
    if (isSaving) return;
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
    <div className="space-y-4">
      {/* Cash IN vs Cash OUT Toggle */}
      <div className="grid grid-cols-2 gap-1.5 bg-[var(--muted)] border border-[var(--border)] rounded-xl p-1">
        <button
          type="button"
          onClick={() => setType('in')}
          className={`py-2.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-1.5 transition-all ${
            type === 'in'
              ? 'bg-[var(--emerald)] text-white shadow-[var(--shadow-xs)]'
              : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
          }`}
        >
          <ArrowDownLeft size={16} />
          <span>Cash IN</span>
        </button>

        <button
          type="button"
          onClick={() => setType('out')}
          className={`py-2.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-1.5 transition-all ${
            type === 'out'
              ? 'bg-[var(--rose)] text-white shadow-[var(--shadow-xs)]'
              : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
          }`}
        >
          <ArrowUpRight size={16} />
          <span>Cash OUT</span>
        </button>
      </div>

      {/* Hero Amount Box */}
      <div
        onClick={() => amountInputRef.current?.focus()}
        className={`rounded-2xl bg-[var(--background)] border p-4 text-center transition-colors cursor-text ${
          type === 'in'
            ? 'border-[var(--emerald-border)] focus-within:border-[var(--emerald)]'
            : 'border-[var(--rose-border)] focus-within:border-[var(--rose)]'
        }`}
      >
        <div className="text-xs font-medium text-[var(--muted-foreground)] mb-1.5">
          {type === 'in' ? 'Amount Received (+)' : 'Amount Paid / Spent (-)'}
        </div>
        <div className="flex items-baseline justify-center gap-1 w-full">
          <span
            className="text-2xl font-bold select-none shrink-0"
            style={{ color: type === 'in' ? 'var(--emerald)' : 'var(--rose)' }}
          >
            ₹
          </span>
          <div className="inline-grid items-center justify-items-start max-w-[260px]">
            <span
              aria-hidden="true"
              className={`col-start-1 row-start-1 whitespace-pre num text-4xl font-bold px-0.5 pointer-events-none select-none ${
                displayAmount
                  ? 'invisible'
                  : 'text-[var(--muted-foreground)]/45'
              }`}
            >
              {displayAmount || '0'}
            </span>
            <input
              ref={amountInputRef}
              type="text"
              inputMode="decimal"
              size={1}
              value={displayAmount}
              onChange={handleAmountChange}
              autoFocus={!editEntry}
              aria-label="Amount"
              className="col-start-1 row-start-1 w-full min-w-0 num text-4xl font-bold border-0 outline-none bg-transparent appearance-none text-left p-0 m-0"
              style={{
                color: type === 'in' ? 'var(--emerald)' : 'var(--rose)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Category Group */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-[var(--foreground)]">
            Group
          </label>
          <span className="text-[11px] text-[var(--muted-foreground)]">
            Optional filter for account
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setCategory('');
              setCreatingNewCategory(false);
            }}
            className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
              !category.trim() && !creatingNewCategory
                ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
            }`}
          >
            Any Group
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
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                  isActive
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                }`}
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
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border border-dashed transition-colors ${
              creatingNewCategory
                ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]'
                : 'bg-transparent text-[var(--accent-foreground)] border-[var(--border)] hover:border-[var(--accent)]'
            }`}
          >
            <Plus size={12} />
            <span>New</span>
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
            placeholder="e.g. Customers, Suppliers, Expenses"
            autoFocus={creatingNewCategory}
            className="w-full mt-2 bg-[var(--background)] border border-[var(--ring)] rounded-xl px-3 py-2 text-sm text-[var(--foreground)] outline-none"
          />
        )}
      </div>

      {/* Account Combobox */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-[var(--foreground)]">
            Account *
          </label>
          {resolvedCategory && (
            <span className="text-[11px] font-medium text-[var(--accent-foreground)]">
              Group: {resolvedCategory}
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
              ? `Select or type account in ${category.trim()}...`
              : 'Search or type a new account name...'
          }
        />
      </div>

      {/* Payment Mode */}
      <div>
        <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
          Payment Mode
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setAccount('Cash')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-sm font-semibold transition-all ${
              account === 'Cash'
                ? 'bg-[var(--card)] border-[var(--ring)] text-[var(--foreground)] shadow-[var(--shadow-xs)]'
                : 'bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            <Banknote size={16} />
            <span>Cash</span>
          </button>
          <button
            type="button"
            onClick={() => setAccount('Bank')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-sm font-semibold transition-all ${
              account === 'Bank'
                ? 'bg-[var(--card)] border-[var(--ring)] text-[var(--foreground)] shadow-[var(--shadow-xs)]'
                : 'bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            <Landmark size={16} />
            <span>Bank / UPI</span>
          </button>
        </div>
      </div>

      {/* Date & Note */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
            Date
          </label>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="w-full min-w-0 h-10 bg-[var(--background)] border border-[var(--input)] rounded-xl px-3 text-xs font-semibold text-[var(--foreground)] outline-none focus:border-[var(--ring)] appearance-none"
          />
        </div>
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
            Note (Optional)
          </label>
          <input
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Bill no. or details..."
            className="w-full min-w-0 h-10 bg-[var(--background)] border border-[var(--input)] rounded-xl px-3 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)]"
          />
        </div>
      </div>

      {/* Receipt Attachment */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-[var(--foreground)]">
            Receipt (Optional)
          </label>
          <span className="text-[11px] text-[var(--muted-foreground)]">
            JPEG, PNG, WebP, HEIC · max 5 MB
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          onChange={handleReceiptSelect}
          className="hidden"
        />

        {!hasAnyReceipt ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSaving}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-dashed border-[var(--border)] bg-[var(--background)] hover:border-[var(--ring)] hover:bg-[var(--muted)]/40 transition-colors text-left disabled:opacity-50"
          >
            <div className="w-9 h-9 rounded-lg bg-[var(--muted)] grid place-items-center shrink-0 text-[var(--muted-foreground)]">
              <ImagePlus size={17} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[var(--foreground)]">
                Attach receipt image
              </div>
              <div className="text-[11px] text-[var(--muted-foreground)] truncate">
                Take a photo or choose an image from your device
              </div>
            </div>
          </button>
        ) : (
          <div className="flex items-center gap-3 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)]">
            <button
              type="button"
              onClick={() => onPreviewReceipt(receiptFile, editEntry || null)}
              title="Tap to preview receipt"
              className="w-12 h-12 rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--muted)] shrink-0 grid place-items-center hover:opacity-90 transition-opacity"
            >
              {previewLoading ? (
                <Loader2 size={16} className="animate-spin text-[var(--muted-foreground)]" />
              ) : previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Receipt preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Paperclip size={16} className="text-[var(--muted-foreground)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onPreviewReceipt(receiptFile, editEntry || null)}
              className="flex-1 min-w-0 text-left"
            >
              <div className="text-xs font-semibold text-[var(--foreground)] truncate">
                {receiptFile?.name || editEntry?.receiptName || 'Attached receipt'}
              </div>
              <div className="text-[11px] text-[var(--muted-foreground)] truncate">
                {formatReceiptSize(receiptFile?.size ?? editEntry?.receiptSize) ||
                  'Tap thumbnail to view'}
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSaving}
                title="Replace receipt"
                aria-label="Replace receipt"
                className="px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[11px] font-semibold text-[var(--foreground)] hover:bg-[var(--muted)] inline-flex items-center gap-1 transition-colors disabled:opacity-50"
              >
                <RefreshCw size={12} />
                <span>Replace</span>
              </button>
              <button
                type="button"
                onClick={handleRemoveReceipt}
                disabled={isSaving}
                title="Remove receipt"
                aria-label="Remove receipt"
                className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--rose)] hover:bg-[var(--rose-soft)] transition-colors disabled:opacity-50"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        )}

        {receiptError && (
          <div className="mt-1.5 text-xs font-medium text-[var(--rose)]">
            {receiptError}
          </div>
        )}
      </div>

      {/* Save & Delete */}
      <div className="pt-1 space-y-2">
        <PrimaryBtn onClick={handleSave} disabled={!isValid || isSaving}>
          {isSaving
            ? 'Saving...'
            : editEntry
            ? 'Save Changes'
            : type === 'in'
            ? 'Save Cash IN'
            : 'Save Cash OUT'}
        </PrimaryBtn>

        {editEntry && (
          <DangerBtn onClick={handleDelete}>
            {confirmDel ? 'Tap again to permanently delete' : 'Delete Entry'}
          </DangerBtn>
        )}
      </div>
    </div>
  );
}
