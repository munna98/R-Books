'use client';

import { AlertTriangle, CheckCircle2, Cloud, CloudOff, HardDrive, RefreshCw } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Button, PrimaryBtn, Sheet } from '@/components/ui';

export default function SyncStatusSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { backendStatus, backendError, retrySync, entries, categories, parties } = useKhata();

  const isConnected = backendStatus === 'connected';
  const isError = backendStatus === 'error';
  const isConnecting = backendStatus === 'connecting';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Supabase Cloud Sync"
      description="Live connection status for your ledger database"
    >
      <div className="space-y-4">
        {/* Status Banner */}
        <div
          className={`flex items-start gap-3 p-3.5 rounded-xl border ${
            isConnected
              ? 'bg-[var(--emerald-soft)] border-[var(--emerald-border)]'
              : isError
              ? 'bg-[var(--rose-soft)] border-[var(--rose-border)]'
              : 'bg-[var(--background)] border-[var(--border)]'
          }`}
        >
          <div className="mt-0.5 shrink-0">
            {isConnected ? (
              <CheckCircle2 size={18} className="text-[var(--emerald)]" />
            ) : isError ? (
              <CloudOff size={18} className="text-[var(--rose)]" />
            ) : (
              <HardDrive size={18} className="text-[var(--muted-foreground)]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-sm text-[var(--foreground)]">
              {isConnected
                ? 'Connected to Supabase'
                : isConnecting
                ? 'Connecting to Supabase...'
                : isError
                ? 'Supabase connection failed'
                : 'Running in local device mode'}
            </div>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5 mb-0 leading-relaxed">
              {isConnected
                ? `Synced ${entries.length} entries across ${parties.length} accounts and ${categories.length} categories.`
                : isError
                ? 'Supabase keys are present, but loading from the database returned an error. Showing cached device data.'
                : 'Supabase environment variables were not available when this build was created.'}
            </p>
          </div>
        </div>

        {/* Diagnostic Details */}
        <div className="rounded-xl bg-[var(--background)] border border-[var(--border)] p-3.5 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[var(--muted-foreground)]">Build-time Env Keys</span>
            <span
              className="font-semibold"
              style={{ color: isSupabaseConfigured ? 'var(--emerald)' : 'var(--rose)' }}
            >
              {isSupabaseConfigured ? 'Detected' : 'Missing'}
            </span>
          </div>

          {backendError && (
            <div className="pt-2 border-t border-[var(--border)] space-y-1">
              <div className="flex items-center gap-1 font-semibold text-[var(--rose)]">
                <AlertTriangle size={12} />
                <span>Details</span>
              </div>
              <div className="font-mono text-[11px] text-[var(--foreground)] break-words bg-[var(--card)] border border-[var(--border)] rounded-lg p-2">
                {backendError}
              </div>
            </div>
          )}
        </div>

        {/* Actionable Help */}
        {!isConnected && (
          <div className="rounded-xl bg-[var(--muted)] border border-[var(--border)] p-3.5 text-xs text-[var(--muted-foreground)] space-y-1.5 leading-relaxed">
            <div className="font-semibold text-[var(--foreground)]">How to fix this on Vercel:</div>
            {!isSupabaseConfigured ? (
              <ol className="list-decimal pl-4 space-y-1 m-0">
                <li>
                  In Vercel → <strong>Project Settings → Environment Variables</strong>, add{' '}
                  <code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code> (for Production &amp; Preview).
                </li>
                <li>
                  Trigger a <strong>Redeploy</strong> on Vercel so the static build bundles the new keys.
                </li>
              </ol>
            ) : (
              <ol className="list-decimal pl-4 space-y-1 m-0">
                <li>
                  If the error mentions missing tables or columns (e.g. <code>rbook_categories</code>), run{' '}
                  <code>supabase/schema.sql</code> in your Supabase <strong>SQL Editor</strong>.
                </li>
                <li>
                  Verify your <code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code> in Vercel and redeploy.
                </li>
              </ol>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2">
          {isSupabaseConfigured && (
            <Button
              variant="outline"
              size="md"
              onClick={retrySync}
              disabled={isConnecting}
              className="w-full"
            >
              <RefreshCw size={14} className={isConnecting ? 'animate-spin' : ''} />
              <span>{isConnecting ? 'Syncing...' : 'Retry Supabase Sync'}</span>
            </Button>
          )}
          <PrimaryBtn onClick={onClose}>
            <span className="inline-flex items-center gap-1.5">
              <Cloud size={15} />
              Done
            </span>
          </PrimaryBtn>
        </div>
      </div>
    </Sheet>
  );
}
