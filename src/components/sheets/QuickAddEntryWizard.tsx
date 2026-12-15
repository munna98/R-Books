'use client';

import { useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  Banknote,
  CalendarDays,
  Check,
  ImagePlus,
  Landmark,
  UserRound,
  X,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import PartyCombobox from '@/components/PartyCombobox';
import { Button, PrimaryBtn } from '@/components/ui';
import { DEFAULT_CATEGORY, formatIndianAmountInput, isoDate, sanitizeAmountInput, inr } from '@/lib/store';
import { validateReceiptImage } from '@/lib/receipts';
import type { EntryType } from '@/lib/types';

type PaymentAccount = 'Cash' | 'Bank';

export default function QuickAddEntryWizard({
  initialType,
  initialCategory,
  initialParty,
  onClose,
}: {
  initialType: EntryType;
  initialCategory: string;
  initialParty: string;
  onClose: () => void;
}) {
  const { addEntry, allCategoryNames, parties } = useKhata();
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState(initialCategory || '');
  const [newCategory, setNewCategory] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [party, setParty] = useState(initialParty);
  const [account, setAccount] = useState<PaymentAccount>('Cash');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(isoDate());
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cleanCategory = (isCreatingCategory ? newCategory : category).trim();
  const resolvedCategory = cleanCategory || allCategoryNames[0] || DEFAULT_CATEGORY;
  const numericAmount = Number(amount);
  const formattedAmount = formatIndianAmountInput(amount);
  const steps = ['Account', 'Amount', 'Note', 'Review'];
  const progress = ((step + 1) / steps.length) * 100;

  const selectedParty = useMemo(
    () => parties.find(p => p.key === party.trim().toLowerCase() &&
      (!cleanCategory || p.categoryKey === cleanCategory.toLowerCase())),
    [parties, party, cleanCategory]
  );

  function handlePartyChange(nextParty: string, resolvedPartyCategory?: string) {
    setParty(nextParty);
    if (resolvedPartyCategory?.trim()) {
      setCategory(resolvedPartyCategory.trim());
      setNewCategory('');
      setIsCreatingCategory(false);
    }
  }

  function handleCategoryChange(nextCategory: string) {
    setIsCreatingCategory(false);
    setNewCategory('');
    const currentParty = parties.find(
      p => p.key === party.trim().toLowerCase() &&
        p.categoryKey === cleanCategory.toLowerCase()
    );
    const existsInNext = parties.some(
      p => p.key === party.trim().toLowerCase() &&
        p.categoryKey === nextCategory.trim().toLowerCase()
    );
    if (currentParty && !existsInNext) setParty('');
    setCategory(nextCategory);
  }

  function goNext() {
    setError('');
    if (step === 0 && !party.trim()) {
      setError('Select or enter an account to continue.');
      return;
    }
    if (step === 1 && !(numericAmount > 0)) {
      setError('Enter an amount greater than zero.');
      return;
    }
    setStep(current => Math.min(current + 1, 3));
  }

  function goBack() {
    setError('');
    setStep(current => Math.max(current - 1, 0));
  }

  async function handleSave() {
    if (isSaving || !party.trim() || !(numericAmount > 0)) return;
    setIsSaving(true);
    setError('');
    try {
      await addEntry({
        type: initialType,
        amount: numericAmount,
        category: resolvedCategory,
        party: party.trim(),
        account,
        date,
        note: note.trim(),
      }, receiptFile);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this transaction.');
    } finally {
      setIsSaving(false);
    }
  }

  function handleReceiptChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] || null;
    event.target.value = '';
    if (!file) return;
    const validationError = validateReceiptImage(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    setReceiptFile(file);
  }

  const isIncome = initialType === 'in';
  const accent = isIncome ? 'var(--emerald)' : 'var(--rose)';
  const typeLabel = isIncome ? 'Money received' : 'Money paid';

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-8 h-8 rounded-xl grid place-items-center shrink-0"
              style={{ color: accent, background: isIncome ? 'var(--emerald-soft)' : 'var(--rose-soft)' }}
            >
              {isIncome ? <ArrowDownLeft size={18} /> : <ArrowRight size={18} />}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[var(--foreground)]">
                {isIncome ? 'Cash IN' : 'Cash OUT'}
              </div>
              <div className="text-[11px] text-[var(--muted-foreground)]">{typeLabel}</div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[var(--muted-foreground)]">
            Step {step + 1} of 4
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-[var(--muted)] overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: progress + '%', background: accent }} />
        </div>
        <div className="text-xs font-medium text-[var(--muted-foreground)]">{steps[step]}</div>
      </div>

      {step === 0 && (
        <div className="space-y-4">
          <div>
            <h4 className="text-lg font-bold text-[var(--foreground)]">Select account</h4>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">Who is this transaction with?</p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--foreground)]">Group</label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCategoryChange('')}
                className={`px-3 py-1.5 rounded-full border text-xs font-semibold ${!cleanCategory && !isCreatingCategory ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]' : 'border-[var(--border)] text-[var(--foreground)]'}`}
              >
                All groups
              </button>
              {allCategoryNames.map(name => (
                <button
                  key={name}
                  type="button"
                  onClick={() => handleCategoryChange(name)}
                  className={`px-3 py-1.5 rounded-full border text-xs font-semibold ${!isCreatingCategory && cleanCategory.toLowerCase() === name.toLowerCase() ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]' : 'border-[var(--border)] text-[var(--foreground)]'}`}
                >
                  {name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => { setIsCreatingCategory(true); setCategory(''); setParty(''); }}
                className="px-3 py-1.5 rounded-full border border-dashed border-[var(--border)] text-xs font-semibold text-[var(--muted-foreground)]"
              >
                + New group
              </button>
            </div>
            {isCreatingCategory && (
              <input
                value={newCategory}
                onChange={event => setNewCategory(event.target.value)}
                placeholder="Enter group name"
                className="w-full mt-2 h-11 rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 text-sm outline-none focus:border-[var(--ring)]"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--foreground)]">Account *</label>
            <PartyCombobox
              value={party}
              selectedCategory={cleanCategory}
              onChange={handlePartyChange}
              parties={parties}
              placeholder="Search or create an account..."
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-[var(--foreground)]">Payment mode</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAccount('Cash')}
                className={`rounded-xl border p-3 flex items-center justify-center gap-2 text-sm font-semibold ${account === 'Cash' ? 'border-[var(--ring)] bg-[var(--muted)] text-[var(--foreground)]' : 'border-[var(--border)] text-[var(--muted-foreground)]'}`}
              >
                <Banknote size={17} /> Cash
              </button>
              <button
                type="button"
                onClick={() => setAccount('Bank')}
                className={`rounded-xl border p-3 flex items-center justify-center gap-2 text-sm font-semibold ${account === 'Bank' ? 'border-[var(--ring)] bg-[var(--muted)] text-[var(--foreground)]' : 'border-[var(--border)] text-[var(--muted-foreground)]'}`}
              >
                <Landmark size={17} /> Bank / UPI
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <div>
            <h4 className="text-lg font-bold text-[var(--foreground)]">Enter amount</h4>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">How much money {isIncome ? 'was received' : 'was paid'}?</p>
          </div>
          <div className="rounded-2xl border p-5 text-center" style={{ borderColor: isIncome ? 'var(--emerald-border)' : 'var(--rose-border)' }}>
            <div className="text-xs font-medium text-[var(--muted-foreground)] mb-2">Amount in INR</div>
            <div className="flex items-center justify-center gap-2">
              <span className="text-3xl font-bold" style={{ color: accent }}>₹</span>
              <input
                type="text"
                inputMode="decimal"
                autoFocus
                value={formattedAmount}
                onChange={event => setAmount(sanitizeAmountInput(event.target.value))}
                placeholder="0"
                aria-label="Transaction amount"
                className="w-full max-w-[230px] bg-transparent border-0 outline-none text-4xl font-bold num text-center"
                style={{ color: accent }}
              />
            </div>
          </div>
          <div className="rounded-xl bg-[var(--muted)]/60 p-3 flex items-center justify-between text-xs">
            <span className="text-[var(--muted-foreground)]">Account</span>
            <span className="font-semibold text-[var(--foreground)]">{party}</span>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h4 className="text-lg font-bold text-[var(--foreground)]">Add a note</h4>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">Add a short description if needed. This is optional.</p>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--foreground)]">Note (optional)</label>
            <textarea
              value={note}
              onChange={event => setNote(event.target.value)}
              rows={3}
              placeholder="What was this transaction for?"
              className="w-full rounded-xl border border-[var(--input)] bg-[var(--background)] p-3 text-sm outline-none resize-none focus:border-[var(--ring)]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--foreground)]">Date</label>
            <div className="relative">
              <CalendarDays size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] pointer-events-none" />
              <input
                type="date"
                value={date}
                onChange={event => setDate(event.target.value)}
                className="w-full h-11 rounded-xl border border-[var(--input)] bg-[var(--background)] pl-10 pr-3 text-sm outline-none focus:border-[var(--ring)]"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--foreground)]">Receipt image (optional)</label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
              onChange={handleReceiptChange}
              className="hidden"
            />
            {receiptFile ? (
              <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] p-3">
                <ImagePlus size={17} className="text-[var(--muted-foreground)]" />
                <span className="flex-1 min-w-0 text-xs truncate">{receiptFile.name}</span>
                <button type="button" onClick={() => setReceiptFile(null)} aria-label="Remove receipt" className="p-1 text-[var(--muted-foreground)]"><X size={16} /></button>
              </div>
            ) : (
              <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full rounded-xl border border-dashed border-[var(--border)] p-3 flex items-center gap-2 text-xs font-semibold text-[var(--muted-foreground)]">
                <ImagePlus size={17} /> Attach receipt photo
              </button>
            )}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div>
            <h4 className="text-lg font-bold text-[var(--foreground)]">Review transaction</h4>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">Check the details before saving.</p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-3">
            <div className="text-center pb-2">
              <div className="text-xs text-[var(--muted-foreground)]">{isIncome ? 'Money received' : 'Money paid'}</div>
              <div className="num text-3xl font-bold mt-1" style={{ color: accent }}>{inr(numericAmount)}</div>
            </div>
            <div className="border-t border-[var(--border)] pt-3 space-y-2.5 text-sm">
              <div className="flex justify-between gap-3"><span className="text-[var(--muted-foreground)]">Account</span><span className="font-semibold text-right">{party}</span></div>
              <div className="flex justify-between gap-3"><span className="text-[var(--muted-foreground)]">Group</span><span className="font-semibold text-right">{resolvedCategory}</span></div>
              <div className="flex justify-between gap-3"><span className="text-[var(--muted-foreground)]">Payment mode</span><span className="font-semibold">{account === 'Bank' ? 'Bank / UPI' : 'Cash'}</span></div>
              <div className="flex justify-between gap-3"><span className="text-[var(--muted-foreground)]">Date</span><span className="font-semibold">{date}</span></div>
              {note.trim() && <div className="flex justify-between gap-3"><span className="text-[var(--muted-foreground)]">Note</span><span className="font-semibold text-right max-w-[60%] break-words">{note.trim()}</span></div>}
              {receiptFile && <div className="flex justify-between gap-3"><span className="text-[var(--muted-foreground)]">Receipt</span><span className="font-semibold text-right max-w-[60%] truncate">{receiptFile.name}</span></div>}
            </div>
          </div>
        </div>
      )}

      {error && <p role="alert" className="text-xs font-medium text-[var(--rose)]">{error}</p>}

      <div className="flex gap-2 pt-1">
        {step > 0 && (
          <Button variant="outline" size="lg" onClick={goBack} disabled={isSaving} className="shrink-0">
            <ArrowLeft size={16} /> Back
          </Button>
        )}
        {step < 3 ? (
          <Button
            size="lg"
            onClick={goNext}
            className="flex-1"
            style={{ background: accent, color: '#fff' }}
          >
            Continue <ArrowRight size={16} />
          </Button>
        ) : (
          <div className="flex-1">
            <PrimaryBtn onClick={handleSave} disabled={isSaving}>
              {isSaving ? 'Saving...' : <><Check size={17} className="inline mr-1" /> Save {isIncome ? 'Income' : 'Expense'}</>}
            </PrimaryBtn>
          </div>
        )}
      </div>
    </div>
  );
}
