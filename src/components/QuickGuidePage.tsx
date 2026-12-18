'use client';

import { ArrowDownLeft, Banknote, FolderKanban, HandCoins, Landmark, Sparkles } from 'lucide-react';
import { PrimaryBtn, SubPage } from '@/components/ui';

export default function QuickGuidePage({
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
      title: '1. Record Money IN & Money OUT',
      desc: 'Tap the + button anytime to log money you received (Money IN) or spent/paid (Money OUT).',
    },
    {
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[var(--rose-soft)] text-[var(--rose)] grid place-items-center shrink-0">
          <HandCoins size={18} />
        </div>
      ),
      title: '2. Keep Expenses & Loans Separate',
      desc: 'Choose Expense/Income for daily spending (like driver batha or bills) so it never counts as debt. Choose Loan Given/Received when lending or borrowing.',
    },
    {
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[var(--accent-surface)] text-[var(--accent-foreground)] grid place-items-center shrink-0">
          <FolderKanban size={18} />
        </div>
      ),
      title: '3. Tag Any Account with Groups',
      desc: 'Pick a Group (like Home or Business) on each transaction. You can pay the same person for both Home and Business without creating two accounts.',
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
      title: '4. Separate Cash & Bank + Share Statements',
      desc: 'Choose Cash or Bank/UPI when saving an entry, and use Statements & Reports to filter by Group, Account, or Expenses vs Loans.',
    },
  ];

  return (
    <SubPage
      open={open}
      onClose={onClose}
      title="How R Books works"
      description="A quick 30-second guide to managing your ledger"
    >
      <div className="space-y-3 mb-5">
        {steps.map(step => (
          <div
            key={step.title}
            className="flex items-start gap-3 p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)]"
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
    </SubPage>
  );
}
