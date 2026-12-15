'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, ImageOff, Loader2 } from 'lucide-react';
import { formatReceiptSize, getLocalReceipt } from '@/lib/receipts';
import { getReceiptPublicUrl } from '@/lib/supabase';
import { formatDDMMYYYY, inr } from '@/lib/store';
import { SubPage } from '@/components/ui';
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

export default function ReceiptViewerPage({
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

  const subtitle = (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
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
    </span>
  );

  return (
    <SubPage
      open
      onClose={onClose}
      title={entry ? entry.party : fileName}
      description={subtitle}
      zIndex={60}
      headerRight={
        url && !imgFailed ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            download={fileName}
            aria-label="Open receipt in new tab"
            title="Open or download receipt"
            className="h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
          >
            <ExternalLink size={14} />
            <span>Open</span>
          </a>
        ) : undefined
      }
    >
      <div className="min-h-[60dvh] rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 flex items-center justify-center">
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
            className="max-w-full max-h-[75dvh] w-auto h-auto object-contain rounded-xl"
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
    </SubPage>
  );
}
