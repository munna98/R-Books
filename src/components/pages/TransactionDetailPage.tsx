'use client';

import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Calendar,
  FileText,
  FolderKanban,
  HandCoins,
  Landmark,
  Paperclip,
  Pencil,
  Receipt,
  ReceiptText,
  Trash2,
  User,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { hasEntryReceipt } from '@/lib/receipts';
import { formatDDMMYYYY, getEntryKindLabel, inr } from '@/lib/store';
import { Badge, Button, Card, ConfirmPage, SubPage } from '@/components/ui';
import type { Entry } from '@/lib/types';

export default function TransactionDetailPage({
  entry,
  onClose,
  onEdit,
  onViewReceipt,
  onViewStatement,
}: {
  entry: Entry | null;
  onClose: () => void;
  onEdit: (entry: Entry) => void;
  onViewReceipt?: (entry: Entry) => void;
  onViewStatement?: (party: string) => void;
}) {
  const { deleteEntry } = useKhata();
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!entry) return null;

  const isIn = entry.type === 'in';
  const isDebt = entry.kind === 'debt';
  const kindLabel = getEntryKindLabel(entry.type, entry.kind);
  const hasReceipt = hasEntryReceipt(entry);
  const dObj = new Date(entry.date + 'T00:00:00');
  const weekday = isNaN(dObj.getTime())
    ? ''
    : dObj.toLocaleDateString('en-IN', { weekday: 'long' });

  const handleDelete = async () => {
    const id = entry.id;
    setConfirmDelete(false);
    onClose();
    await deleteEntry(id);
  };

  return (
    <>
      <SubPage
        open={!!entry}
        onClose={onClose}
        title="Transaction Details"
        description={`Entry #${entry.id}`}
      >
        <div className="space-y-4">
          {/* Amount Hero */}
          <div
            className={`rounded-2xl p-4 border flex items-center justify-between gap-3 ${
              isIn
                ? 'bg-[var(--emerald-soft)] border-[var(--emerald-border)]'
                : 'bg-[var(--rose-soft)] border-[var(--rose-border)]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-xl grid place-items-center shrink-0 bg-[var(--card)] ${
                  isIn ? 'text-[var(--emerald)]' : 'text-[var(--rose)]'
                }`}
              >
                {isIn ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                  {kindLabel} · {isIn ? 'Money IN' : 'Money OUT'}
                </div>
                <div
                  className="num text-2xl font-bold tracking-tight mt-0.5"
                  style={{ color: isIn ? 'var(--emerald)' : 'var(--rose)' }}
                >
                  {isIn ? '+' : '-'}
                  {inr(entry.amount)}
                </div>
              </div>
            </div>

            {entry.runningBalance !== undefined && (
              <div className="text-right shrink-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
                  Balance After
                </div>
                <div className="num text-sm font-bold text-[var(--foreground)] mt-0.5">
                  {entry.runningBalance < 0 ? '-' : ''}
                  {inr(entry.runningBalance)}
                </div>
              </div>
            )}
          </div>

          {/* Structured Metadata */}
          <Card>
            <DetailRow
              icon={<User size={15} />}
              label="Account"
              value={entry.party}
            />
            <DetailRow
              icon={isDebt ? <HandCoins size={15} /> : <Receipt size={15} />}
              label="Purpose"
              value={
                <Badge variant={isDebt ? (isIn ? 'income' : 'expense') : 'secondary'}>
                  {kindLabel}
                </Badge>
              }
            />
            <DetailRow
              icon={<FolderKanban size={15} />}
              label="Group"
              value={<Badge variant="accent">{entry.category || 'General'}</Badge>}
            />
            <DetailRow
              icon={entry.account === 'Bank' ? <Landmark size={15} /> : <Banknote size={15} />}
              label="Payment Mode"
              value={<Badge variant="outline">{entry.account}</Badge>}
            />
            <DetailRow
              icon={<Calendar size={15} />}
              label="Date"
              value={
                <span>
                  {formatDDMMYYYY(entry.date)}
                  {weekday ? (
                    <span className="text-[var(--muted-foreground)] font-normal"> · {weekday}</span>
                  ) : null}
                </span>
              }
              isLast={!entry.note && !hasReceipt}
            />
            {entry.note && (
              <DetailRow
                icon={<FileText size={15} />}
                label="Note"
                value={<span className="whitespace-pre-wrap break-words font-normal">{entry.note}</span>}
                isLast={!hasReceipt}
              />
            )}
            {hasReceipt && (
              <DetailRow
                icon={<Paperclip size={15} />}
                label="Receipt"
                value={
                  onViewReceipt ? (
                    <button
                      type="button"
                      onClick={() => onViewReceipt(entry)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-foreground)] hover:underline"
                    >
                      <span>{entry.receiptName || 'View attached receipt'}</span>
                    </button>
                  ) : (
                    <span>{entry.receiptName || 'Attached'}</span>
                  )
                }
                isLast
              />
            )}
          </Card>

          {/* Actions */}
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="default"
                size="md"
                onClick={() => {
                  const target = entry;
                  onClose();
                  onEdit(target);
                }}
              >
                <Pencil size={15} />
                <span>Edit Entry</span>
              </Button>

              {onViewStatement ? (
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => {
                    const party = entry.party;
                    onClose();
                    onViewStatement(party);
                  }}
                >
                  <ReceiptText size={15} />
                  <span>Account Ledger</span>
                </Button>
              ) : (
                <Button
                  variant="destructive"
                  size="md"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={15} />
                  <span>Delete</span>
                </Button>
              )}
            </div>

            {onViewStatement && (
              <Button
                variant="destructive"
                size="md"
                className="w-full"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={15} />
                <span>Delete Transaction</span>
              </Button>
            )}
          </div>
        </div>
      </SubPage>

      <ConfirmPage
        open={confirmDelete}
        title="Delete this transaction?"
        description={`This will permanently remove the ${kindLabel} entry of ${inr(entry.amount)} for ${entry.party}.`}
        confirmLabel="Delete Entry"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}

function DetailRow({
  icon,
  label,
  value,
  isLast = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  isLast?: boolean;
}) {
  return (
    <div
      className={`flex items-start justify-between gap-3 px-4 py-3 ${
        isLast ? '' : 'border-b border-[var(--border)]'
      }`}
    >
      <div className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)] shrink-0 pt-0.5">
        {icon}
        <span>{label}</span>
      </div>
      <div className="text-sm font-semibold text-[var(--foreground)] text-right min-w-0">
        {value}
      </div>
    </div>
  );
}
