'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, ImageOff, Loader2, X } from 'lucide-react';
import { formatReceiptSize, getLocalReceipt } from '@/lib/receipts';
import { getReceiptPublicUrl } from '@/lib/supabase';
import { formatDDMMYYYY, inr } from '@/lib/store';
import type { Entry } from '@/lib/types';

export function useEntryReceiptUrl(
  entry?: Pick<Entry, 'receiptPath' | 'receiptLocalKey'> | null,
  previewFile?: File | null
): { url: string | null; loading: boolean; error: string | null } {
  const localKey = previewFile ? null : entry?.receiptLocalKey || null;
  const remotePath = previewFile ? null : entry?.receiptPath || null;

  const [asyncState, setAsyncState] = useState<{
    sourceKey: string;
    url: string | null;
    error: string | null;
  } | null>(null);

  const sourceKey = previewFile
    ? `file:${previewFile.name}:${previewFile.size}:${previewFile.lastModified}`
    : localKey
    ? `local:${localKey}:${remotePath || ''}`
    : '';

  useEffect(() => {
    if (!sourceKey) return;

    let cancelled = false;
    let createdObjectUrl: string | null = null;

    async function resolve() {
      try {
        if (previewFile) {
          createdObjectUrl = URL.createObjectURL(previewFile);
          if (!cancelled) {
            setAsyncState({ sourceKey, url: createdObjectUrl, error: null });
          }
          return;
        }

        if (localKey) {
          const blob = await getLocalReceipt(localKey);
          if (blob) {
            createdObjectUrl = URL.createObjectURL(blob);
            if (!cancelled) {
              setAsyncState({ sourceKey, url: createdObjectUrl, error: null });
            }
            return;
          }
        }

        if (remotePath) {
          const publicUrl = getReceiptPublicUrl(remotePath);
          if (!cancelled) {
            setAsyncState({
              sourceKey,
              url: publicUrl || null,
              error: publicUrl ? null : 'Receipt image is unavailable.',
            });
          }
          return;
        }

        if (!cancelled) {
          setAsyncState({
            sourceKey,
            url: null,
            error: 'Receipt image was not found on this device.',
          });
        }
      } catch (err) {
        if (!cancelled) {
          setAsyncState({
            sourceKey,
            url: remotePath ? getReceiptPublicUrl(remotePath) || null : null,
            error:
              err instanceof Error ? err.message : 'Could not load receipt image.',
          });
        }
      }
    }

    Promise.resolve().then(resolve);

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [sourceKey, previewFile, localKey, remotePath]);

  if (!sourceKey) {
    return {
      url: remotePath ? getReceiptPublicUrl(remotePath) || null : null,
      loading: false,
      error: null,
    };
  }

  const matches = asyncState?.sourceKey === sourceKey;
  return {
    url: matches ? asyncState.url : null,
    loading: !matches,
    error: matches ? asyncState.error : null,
  };
}

export default function ReceiptViewerModal({
  entry,
  previewFile,
  onClose,
}: {
  entry: Entry | null;
  previewFile?: File | null;
  onClose: () => void;
}) {
  const open = Boolean(entry || previewFile);
  const { url, loading, error } = useEntryReceiptUrl(entry, previewFile);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <ReceiptViewerContent
      key={url || `${entry?.id ?? 'file'}-${previewFile?.name ?? 'none'}`}
      entry={entry}
      previewFile={previewFile}
      url={url}
      loading={loading}
      error={error}
      onClose={onClose}
    />
  );
}

function ReceiptViewerContent({
  entry,
  previewFile,
  url,
  loading,
  error,
  onClose,
}: {
  entry: Entry | null;
  previewFile?: File | null;
  url: string | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const isIn = entry?.type === 'in';
  const fileName = previewFile?.name || entry?.receiptName || 'Receipt image';
  const fileSize = formatReceiptSize(previewFile?.size ?? entry?.receiptSize);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Receipt preview"
        className="relative z-10 w-full max-w-[460px] rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-[var(--shadow-lg)] overflow-hidden flex flex-col max-h-[90dvh]"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border)]">
          <div className="min-w-0">
            <div className="text-sm font-bold text-[var(--foreground)] truncate">
              {entry ? entry.party : fileName}
            </div>
            <div className="text-[11px] text-[var(--muted-foreground)] flex items-center gap-1.5 flex-wrap">
              {entry && (
                <>
                  <span
                    className="font-semibold"
                    style={{ color: isIn ? 'var(--emerald)' : 'var(--rose)' }}
                  >
                    {isIn ? '+' : '-'}
                    {inr(entry.amount)}
                  </span>
                  <span>·</span>
                  <span>{formatDDMMYYYY(entry.date)}</span>
                </>
              )}
              {fileSize && (
                <>
                  {entry && <span>·</span>}
                  <span>{fileSize}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {url && !imgFailed && (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                download={fileName}
                aria-label="Open receipt in new tab"
                title="Open or download receipt"
                className="w-8 h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] grid place-items-center transition-colors"
              >
                <ExternalLink size={15} />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt preview"
              className="w-8 h-8 rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] grid place-items-center transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="p-3 bg-[var(--muted)]/40 flex-1 overflow-auto flex items-center justify-center min-h-[220px]">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-xs text-[var(--muted-foreground)] py-10">
              <Loader2 size={22} className="animate-spin" />
              <span>Loading receipt...</span>
            </div>
          ) : url && !imgFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt={fileName}
              onError={() => setImgFailed(true)}
              className="max-w-full max-h-[68dvh] w-auto h-auto object-contain rounded-xl"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-center py-10 px-4">
              <div className="w-10 h-10 rounded-xl bg-[var(--muted)] grid place-items-center text-[var(--muted-foreground)]">
                <ImageOff size={18} />
              </div>
              <div className="text-xs font-medium text-[var(--foreground)]">
                Unable to display receipt
              </div>
              <div className="text-[11px] text-[var(--muted-foreground)] max-w-[260px]">
                {error || 'The receipt image could not be loaded.'}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
