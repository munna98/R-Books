'use client';

import { ArrowDownLeft, Banknote, FolderKanban, Landmark, ReceiptText, Sparkles } from 'lucide-react';
import { GrabHandle, PrimaryBtn, Sheet } from '@/components/ui';

export default function QuickGuideSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const steps = [
    {
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[var(--emerald-soft)] text-[var(--emerald)] grid place-items-center shrink-0">
          <ArrowDownLeft size={18} />
        </div>
      ),
      title: '1. Record Cash IN & Cash OUT',
      desc: 'Tap the + button anytime to log money you received (Cash IN) or spent/paid (Cash OUT).',
    },
    {
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[var(--accent-surface)] text-[var(--accent-foreground)] grid place-items-center shrink-0">
          <FolderKanban size={18} />
        </div>
      ),
      title: '2. Track Accounts & Group by Category',
      desc: 'Open the Accounts tab to see who owes you or whom you owe. Use Categories (like Customers, Suppliers, Staff, Expenses) to filter and organize how you treat different accounts.',
    },
    {
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[var(--muted)] text-[var(--foreground)] grid place-items-center shrink-0">
          <div className="flex items-center gap-0.5">
            <Banknote size={14} />
            <Landmark size={14} />
          </div>
        </div>
      ),
      title: '3. Separate Cash & Bank Balances',
      desc: 'Choose Cash or Bank/UPI as the Payment Mode when saving an entry. Your Home dashboard automatically splits your available balances.',
    },
    {
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[var(--rose-soft)] text-[var(--rose)] grid place-items-center shrink-0">
          <ReceiptText size={18} />
        </div>
      ),
      title: '4. Share Statements & Check Reports',
      desc: 'In Statements, filter by date, category, account, or payment mode and export an Excel/CSV file or a clean image/PDF for WhatsApp.',
    },
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="How R Books works"
      description="A quick 30-second guide to managing your ledger"
    >
      <GrabHandle />

      <div className="space-y-3 mb-5">
        {steps.map(step => (
          <div
            key={step.title}
            className="flex items-start gap-3 p-3.5 rounded-xl bg-[var(--background)] border border-[var(--border)]"
          >
            {step.icon}
            <div className="min-w-0">
              <div className="font-semibold text-sm text-[var(--foreground)]">{step.title}</div>
              <p className="text-xs text-[var(--muted-foreground)] mt-0.5 leading-relaxed mb-0">
                {step.desc}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 p-3 rounded-xl bg-[var(--muted)] border border-[var(--border)] text-xs text-[var(--muted-foreground)] mb-4">
        <Sparkles size={15} className="shrink-0 text-[var(--accent-foreground)]" />
        <span>
          <strong className="text-[var(--foreground)]">Tip:</strong> Tap any transaction anywhere in the app to edit or delete it.
        </span>
      </div>

      <PrimaryBtn onClick={onClose}>Got it, let&apos;s go</PrimaryBtn>
    </Sheet>
  );
}
