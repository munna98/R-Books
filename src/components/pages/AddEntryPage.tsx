'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  ChevronRight,
  HandCoins,
  ImagePlus,
  Landmark,
  Loader2,
  Paperclip,
  Plus,
  Receipt,
  RefreshCw,
  Trash2,
  User,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import {
  formatReceiptSize,
  hasEntryReceipt,
  validateReceiptImage,
} from '@/lib/receipts';
import {
  DEFAULT_CATEGORY,
  formatDDMMYYYY,
  formatIndianAmountInput,
  getEntryKindLabel,
  isoDate,
  sanitizeAmountInput,
} from '@/lib/store';
import { Badge, DangerBtn, PrimaryBtn, SubPage } from '@/components/ui';
import AccountPickerPage from '@/components/pages/AccountPickerPage';
import ReceiptViewerPage, { useEntryReceiptUrl } from '@/components/ReceiptViewerPage';
import type { Entry, EntryKind, EntryType } from '@/lib/types';

export default function AddEntryPage({
  open,
  initialType = 'out',
  initialKind = 'regular',
  initialCategory = '',
  initialParty = '',
  editEntry,
  onClose,
}: {
  open: boolean;
  initialType?: EntryType;
  initialKind?: EntryKind;
  initialCategory?: string;
  initialParty?: string;
  editEntry?: Entry | null;
  onClose: () => void;
}) {
  const formKey = open
    ? `open-${editEntry?.id ?? 'new'}-${initialType}-${initialKind}-${initialCategory}-${initialParty}`
    : 'closed';
  const [previewState, setPreviewState] = useState<{
    entry: Entry | null;
    file: File | null;
  } | null>(null);

  function handlePageClose() {
    setPreviewState(null);
    onClose();
  }

  if (!open) return null;

  return (
    <>
      <AddEntryPageForm
        key={formKey}
        initialType={initialType}
        initialKind={initialKind}
        initialCategory={initialCategory}
        initialParty={initialParty}
        editEntry={editEntry}
        onPreviewReceipt={(file, entry) => setPreviewState({ file, entry })}
        onClose={handlePageClose}
      />

      <ReceiptViewerPage
        entry={previewState ? previewState.entry : null}
        previewFile={previewState ? previewState.file : null}
        onClose={() => setPreviewState(null)}
      />
    </>
  );
}

function AddEntryPageForm({
  initialType,
  initialKind,
  initialCategory,
  initialParty,
  editEntry,
  onPreviewReceipt,
  onClose,
}: {
  initialType: EntryType;
  initialKind: EntryKind;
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

  const [step, setStep] = useState<1 | 2>(1);
  const [accountPickerOpen, setAccountPickerOpen] = useState(false);
  const [type, setType] = useState<EntryType>(editEntry ? editEntry.type : initialType);
  const [kind, setKind] = useState<EntryKind>(
    editEntry ? (editEntry.kind === 'debt' ? 'debt' : 'regular') : initialKind
  );
  const [amount, setAmount] = useState(editEntry ? String(editEntry.amount) : '');
  const amountInputRef = useRef<HTMLInputElement>(null);
  const displayAmount = formatIndianAmountInput(amount);

  useEffect(() => {
    if (step !== 2) return;
    const id = requestAnimationFrame(() => {
      amountInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [step]);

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
    editEntry
      ? editEntry.category || DEFAULT_CATEGORY
      : initialCategory || allCategoryNames[0] || DEFAULT_CATEGORY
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
    setCategory(nextCategory);
  }

  function handlePartyChange(nextParty: string) {
    setParty(nextParty);
  }

  const resolvedCategory = category.trim() || DEFAULT_CATEGORY;
  const canContinue = party.trim().length > 0 && resolvedCategory.length > 0;
  const numAmount = parseFloat(amount);
  const isValid = numAmount > 0 && canContinue;
  const kindLabel = getEntryKindLabel(type, kind);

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
            kind,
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
            kind,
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

  const handleBack = () => {
    if (accountPickerOpen) {
      setAccountPickerOpen(false);
    } else if (step === 2) {
      setStep(1);
    } else {
      onClose();
    }
  };

  return (
    <>
    <SubPage
      open
      onClose={handleBack}
      title={
        step === 1
          ? editEntry
            ? 'Edit Transaction'
            : 'Record Transaction'
          : editEntry
          ? 'Edit Amount'
          : 'Enter Amount'
      }
      description={
        step === 1
          ? 'Choose type, purpose, account & group'
          : `${kindLabel} · ${party.trim() || 'Account'} · ${resolvedCategory} · ${formatDDMMYYYY(date)}`
      }
      headerRight={
        <span className="text-[11px] font-semibold text-[var(--muted-foreground)] bg-[var(--muted)] px-2.5 py-1 rounded-full">
          {step} / 2
        </span>
      }
    >
      {step === 1 ? (
        <div className="space-y-5">
          {/* 1. Money IN vs Money OUT */}
          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-2">
              Money Direction
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setType('in')}
                className={`flex flex-col items-start gap-2 p-3.5 rounded-2xl border text-left transition-all ${
                  type === 'in'
                    ? 'bg-[var(--emerald-soft)] border-[var(--emerald)] text-[var(--emerald)] shadow-[var(--shadow-xs)]'
                    : 'bg-[var(--card)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]/50'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl grid place-items-center ${
                    type === 'in'
                      ? 'bg-[var(--emerald)] text-white'
                      : 'bg-[var(--muted)] text-[var(--muted-foreground)]'
                  }`}
                >
                  <ArrowDownLeft size={18} />
                </div>
                <div>
                  <div className="font-bold text-sm leading-tight">Money IN</div>
                  <div className="text-[11px] opacity-80 mt-0.5">Money received</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setType('out')}
                className={`flex flex-col items-start gap-2 p-3.5 rounded-2xl border text-left transition-all ${
                  type === 'out'
                    ? 'bg-[var(--rose-soft)] border-[var(--rose)] text-[var(--rose)] shadow-[var(--shadow-xs)]'
                    : 'bg-[var(--card)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]/50'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl grid place-items-center ${
                    type === 'out'
                      ? 'bg-[var(--rose)] text-white'
                      : 'bg-[var(--muted)] text-[var(--muted-foreground)]'
                  }`}
                >
                  <ArrowUpRight size={18} />
                </div>
                <div>
                  <div className="font-bold text-sm leading-tight">Money OUT</div>
                  <div className="text-[11px] opacity-80 mt-0.5">Money paid / spent</div>
                </div>
              </button>
            </div>
          </div>

          {/* 2. Purpose: Normal Expense/Income vs Loan/Debt */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-[var(--foreground)]">
                What is this for?
              </label>
              <span className="text-[11px] text-[var(--muted-foreground)]">
                Keeps expenses &amp; loans separate
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setKind('regular')}
                className={`flex flex-col items-start gap-1.5 p-3 rounded-xl border text-left transition-all ${
                  kind === 'regular'
                    ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)] shadow-[var(--shadow-xs)]'
                    : 'bg-[var(--card)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]/50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs sm:text-sm">
                  <Receipt size={15} />
                  <span>{type === 'out' ? 'Expense' : 'Income'}</span>
                </div>
                <div className="text-[11px] opacity-80 leading-snug">
                  {type === 'out'
                    ? 'Batha, bills, shopping (no debt)'
                    : 'Salary, sales, earnings (no debt)'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setKind('debt')}
                className={`flex flex-col items-start gap-1.5 p-3 rounded-xl border text-left transition-all ${
                  kind === 'debt'
                    ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)] shadow-[var(--shadow-xs)]'
                    : 'bg-[var(--card)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]/50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs sm:text-sm">
                  <HandCoins size={15} />
                  <span>{type === 'out' ? 'Loan Given' : 'Loan / Repaid'}</span>
                </div>
                <div className="text-[11px] opacity-80 leading-snug">
                  {type === 'out'
                    ? 'Lent money or paid back debt'
                    : 'Borrowed or got loan repaid'}
                </div>
              </button>
            </div>
          </div>

          {/* 3. Payment Mode */}
          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-2">
              Payment Mode
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setAccount('Cash')}
                className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl border text-sm font-semibold transition-all ${
                  account === 'Cash'
                    ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)] shadow-[var(--shadow-xs)]'
                    : 'bg-[var(--card)] border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                <Banknote size={17} />
                <span>Cash</span>
              </button>
              <button
                type="button"
                onClick={() => setAccount('Bank')}
                className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl border text-sm font-semibold transition-all ${
                  account === 'Bank'
                    ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)] shadow-[var(--shadow-xs)]'
                    : 'bg-[var(--card)] border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                <Landmark size={17} />
                <span>Bank / UPI</span>
              </button>
            </div>
          </div>

          {/* 4. Date, Account & Transaction Group */}
          <div className="space-y-4 pt-1">
            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full min-w-0 h-10 bg-[var(--card)] border border-[var(--input)] rounded-xl px-3 text-xs font-semibold text-[var(--foreground)] outline-none focus:border-[var(--ring)] appearance-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
                Account / Person *
              </label>
              <button
                type="button"
                onClick={() => setAccountPickerOpen(true)}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl bg-[var(--card)] border border-[var(--input)] hover:border-[var(--ring)] text-left transition-colors focus-ring"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-lg bg-[var(--muted)] grid place-items-center shrink-0 text-[var(--muted-foreground)]">
                    <User size={16} />
                  </div>
                  {party.trim() ? (
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[var(--foreground)] truncate">
                        {party.trim()}
                      </div>
                    </div>
                  ) : (
                    <span className="text-sm text-[var(--muted-foreground)] truncate">
                      Select or add an account...
                    </span>
                  )}
                </div>
                <ChevronRight size={16} className="text-[var(--muted-foreground)] shrink-0" />
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--foreground)]">
                  Group
                </label>
                <span className="text-[11px] text-[var(--muted-foreground)]">
                  e.g. Home, Business
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {allCategoryNames.map(catName => {
                  const isActive =
                    !creatingNewCategory &&
                    resolvedCategory.toLowerCase() === catName.trim().toLowerCase();
                  return (
                    <button
                      key={catName}
                      type="button"
                      onClick={() => handleCategorySelect(catName)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                        isActive
                          ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                          : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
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
                  placeholder="e.g. Home, Business, Personal"
                  autoFocus={creatingNewCategory}
                  className="w-full mt-2 bg-[var(--card)] border border-[var(--ring)] rounded-xl px-3 py-2 text-sm text-[var(--foreground)] outline-none"
                />
              )}
            </div>
          </div>

          {/* Continue */}
          <div className="pt-2">
            <PrimaryBtn onClick={() => setStep(2)} disabled={!canContinue}>
              <span className="inline-flex items-center justify-center gap-1.5">
                <span>Continue</span>
                <ArrowRight size={16} />
              </span>
            </PrimaryBtn>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Context summary pill (tap to edit step 1) */}
          <button
            type="button"
            onClick={() => setStep(1)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--muted)]/70 text-xs text-[var(--muted-foreground)] hover:bg-[var(--muted)] transition-colors"
          >
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              <Badge variant={type === 'in' ? 'income' : 'expense'}>
                {kindLabel}
              </Badge>
              <span className="font-semibold text-[var(--foreground)] truncate">
                {party.trim()}
              </span>
              <span>·</span>
              <span className="shrink-0">{resolvedCategory}</span>
              <span>·</span>
              <span className="shrink-0">{account === 'Bank' ? 'Bank / UPI' : 'Cash'}</span>
            </div>
            <span className="text-[11px] font-semibold text-[var(--accent-foreground)] shrink-0">
              Change
            </span>
          </button>

          {/* Borderless Amount Input */}
          <div
            onClick={() => amountInputRef.current?.focus()}
            className="py-6 text-center cursor-text"
          >
            <div className="text-xs font-medium text-[var(--muted-foreground)] mb-2">
              {kind === 'debt'
                ? type === 'out'
                  ? 'Loan / Debt Amount Paid (-)'
                  : 'Loan / Debt Amount Received (+)'
                : type === 'in'
                ? 'Income Received (+)'
                : 'Expense Paid (-)'}
            </div>
            <div className="flex items-baseline justify-center gap-1.5 w-full">
              <span
                className="text-3xl font-bold select-none shrink-0"
                style={{ color: type === 'in' ? 'var(--emerald)' : 'var(--rose)' }}
              >
                ₹
              </span>
              <div className="inline-grid items-center justify-items-start max-w-[280px]">
                <span
                  aria-hidden="true"
                  className={`col-start-1 row-start-1 whitespace-pre num text-5xl font-bold px-0.5 pointer-events-none select-none ${
                    displayAmount
                      ? 'invisible'
                      : 'text-[var(--muted-foreground)]/40'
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
                  autoFocus
                  aria-label="Amount"
                  className="col-start-1 row-start-1 w-full min-w-0 num text-5xl font-bold border-0 outline-none bg-transparent appearance-none text-left p-0 m-0"
                  style={{
                    color: type === 'in' ? 'var(--emerald)' : 'var(--rose)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Note (Optional) */}
          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
              Note (Optional)
            </label>
            <input
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder={
                kind === 'debt'
                  ? 'e.g. Small advance, loan repayment...'
                  : 'e.g. Driver batha, bill no., groceries...'
              }
              className="w-full min-w-0 h-11 bg-[var(--card)] border border-[var(--input)] rounded-xl px-3.5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)]"
            />
          </div>

          {/* Attach Receipt Image */}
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
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl border border-dashed border-[var(--border)] bg-[var(--card)] hover:border-[var(--ring)] hover:bg-[var(--muted)]/40 transition-colors text-left disabled:opacity-50"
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
              <div className="flex items-center gap-3 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)]">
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
                    className="px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[11px] font-semibold text-[var(--foreground)] hover:bg-[var(--muted)] inline-flex items-center gap-1 transition-colors disabled:opacity-50"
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

          {/* Record & Delete */}
          <div className="pt-1 space-y-2">
            <PrimaryBtn onClick={handleSave} disabled={!isValid || isSaving}>
              {isSaving
                ? 'Saving...'
                : editEntry
                ? 'Save Changes'
                : `Save ${kindLabel}`}
            </PrimaryBtn>

            {editEntry && (
              <DangerBtn onClick={handleDelete}>
                {confirmDel ? 'Tap again to permanently delete' : 'Delete Entry'}
              </DangerBtn>
            )}
          </div>
        </div>
      )}
    </SubPage>

    <AccountPickerPage
      open={accountPickerOpen}
      value={party}
      parties={parties}
      onSelect={handlePartyChange}
      onClose={() => setAccountPickerOpen(false)}
    />
    </>
  );
}
