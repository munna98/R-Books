'use client';

import { CSSProperties, ReactNode, useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';

/** Reusable shadcn-style Card */
export function Card({
  children,
  style,
  className = '',
}: {
  children: ReactNode;
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <div
      className={`bg-[var(--card)] text-[var(--card-foreground)] border border-[var(--border)] rounded-2xl shadow-[var(--shadow-xs)] overflow-hidden ${className}`}
      style={style}
    >
      {children}
    </div>
  );
}

/** Shadcn-style Button */
export function Button({
  children,
  onClick,
  type = 'button',
  variant = 'default',
  size = 'md',
  disabled = false,
  className = '',
  style,
  title,
  'aria-label': ariaLabel,
}: {
  children: ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  type?: 'button' | 'submit' | 'reset';
  variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'income' | 'expense';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'icon';
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  title?: string;
  'aria-label'?: string;
}) {
  const variantClasses: Record<string, string> = {
    default:
      'bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 shadow-[var(--shadow-xs)]',
    secondary:
      'bg-[var(--secondary)] text-[var(--secondary-foreground)] hover:opacity-85',
    outline:
      'bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] hover:bg-[var(--muted)] shadow-[var(--shadow-xs)]',
    ghost:
      'bg-transparent text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]',
    destructive:
      'bg-[var(--rose-soft)] text-[var(--rose)] border border-[var(--rose-border)] hover:opacity-90',
    income:
      'bg-[var(--emerald)] text-white hover:opacity-95 shadow-[var(--shadow-xs)]',
    expense:
      'bg-[var(--rose)] text-white hover:opacity-95 shadow-[var(--shadow-xs)]',
  };

  const sizeClasses: Record<string, string> = {
    xs: 'h-7 px-2.5 text-xs rounded-lg gap-1',
    sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
    md: 'h-10 px-4 text-sm rounded-xl gap-2',
    lg: 'h-11 px-5 text-[0.94rem] rounded-xl gap-2',
    icon: 'h-9 w-9 rounded-xl p-0',
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 focus-ring disabled:opacity-45 disabled:pointer-events-none select-none ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      style={style}
    >
      {children}
    </button>
  );
}

/** Shadcn-style Badge */
export function Badge({
  children,
  variant = 'secondary',
  className = '',
  style,
}: {
  children: ReactNode;
  variant?: 'default' | 'secondary' | 'outline' | 'income' | 'expense' | 'accent';
  className?: string;
  style?: CSSProperties;
}) {
  const styles: Record<string, string> = {
    default: 'bg-[var(--primary)] text-[var(--primary-foreground)]',
    secondary: 'bg-[var(--muted)] text-[var(--muted-foreground)]',
    outline: 'bg-transparent text-[var(--muted-foreground)] border border-[var(--border)]',
    income: 'bg-[var(--emerald-soft)] text-[var(--emerald)] border border-[var(--emerald-border)]',
    expense: 'bg-[var(--rose-soft)] text-[var(--rose)] border border-[var(--rose-border)]',
    accent: 'bg-[var(--accent-surface)] text-[var(--accent-foreground)]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold leading-4 whitespace-nowrap ${styles[variant]} ${className}`}
      style={style}
    >
      {children}
    </span>
  );
}

/** Row inside a card list */
export function ListRow({
  icon,
  title,
  sub,
  right,
  onClick,
  style,
  className = '',
}: {
  icon?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  onClick?: () => void;
  style?: CSSProperties;
  className?: string;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      className={`flex items-center gap-3 w-full text-left px-4 py-3.5 border-b border-[var(--border)] transition-colors ${
        onClick ? 'hover:bg-[var(--muted)]/60 cursor-pointer' : ''
      } ${className}`}
      style={style}
    >
      {icon && (
        <div className="w-10 h-10 rounded-xl bg-[var(--muted)] grid place-items-center shrink-0 text-[var(--foreground)]">
          {icon}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-sm text-[var(--foreground)] truncate">
          {title}
        </div>
        {sub && (
          <div className="text-xs text-[var(--muted-foreground)] truncate mt-0.5">
            {sub}
          </div>
        )}
      </div>
      {right}
    </Tag>
  );
}

/** Shadcn-style Tabs / Segmented Control */
export function Seg<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { v: T; label: string; color?: string; icon?: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex w-full bg-[var(--muted)] border border-[var(--border)] rounded-xl p-1 gap-1">
      {options.map(opt => {
        const active = value === opt.v;
        return (
          <button
            key={opt.v}
            type="button"
            onClick={() => onChange(opt.v)}
            className={`flex-1 py-2 px-2.5 rounded-lg font-semibold text-xs sm:text-[13px] transition-all flex items-center justify-center gap-1.5 ${
              active
                ? 'bg-[var(--card)] text-[var(--foreground)] shadow-[var(--shadow-xs)]'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
            style={active && opt.color ? { color: opt.color } : undefined}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Chip row (account / category selectors) */
export function ChipRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { v: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none]">
      {options.map(opt => {
        const active = value === opt.v;
        return (
          <button
            key={opt.v}
            type="button"
            onClick={() => onChange(opt.v)}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
              active
                ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/** Primary action button */
export function PrimaryBtn({
  children,
  onClick,
  style,
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  style?: CSSProperties;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-full py-3.5 px-4 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold text-sm sm:text-[15px] transition-all shadow-[var(--shadow-xs)] hover:opacity-90 disabled:bg-[var(--muted)] disabled:text-[var(--muted-foreground)] disabled:shadow-none disabled:cursor-not-allowed focus-ring"
      style={style}
    >
      {children}
    </button>
  );
}

/** Danger button */
export function DangerBtn({
  children,
  onClick,
  style,
}: {
  children: ReactNode;
  onClick?: () => void;
  style?: CSSProperties;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full py-2.5 px-4 rounded-xl text-[var(--rose)] bg-[var(--rose-soft)] border border-[var(--rose-border)] font-semibold text-sm transition-all hover:opacity-90 focus-ring"
      style={style}
    >
      {children}
    </button>
  );
}

/** Combo field (input + dropdown toggle) */
export function ComboField({
  emoji,
  value,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  placeholder,
  id,
  onDropdown,
}: {
  emoji?: ReactNode;
  value: string;
  onChange: (v: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  placeholder?: string;
  id?: string;
  onDropdown?: () => void;
}) {
  return (
    <div className="flex items-center gap-2 bg-[var(--background)] border border-[var(--input)] rounded-xl px-3 mb-2 focus-within:border-[var(--ring)] focus-within:ring-2 focus-within:ring-[var(--ring)]/15 transition-all">
      {emoji && <span className="shrink-0 flex items-center">{emoji}</span>}
      <input
        id={id}
        value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        className="flex-1 border-0 bg-transparent py-2.5 outline-none text-sm text-[var(--foreground)] min-w-0 placeholder:text-[var(--muted-foreground)]"
      />
      {onDropdown && (
        <button
          type="button"
          onClick={onDropdown}
          className="p-1.5 text-[var(--muted-foreground)] flex items-center"
        >
          ▾
        </button>
      )}
    </div>
  );
}

/** Track the visual viewport so fixed overlays stay aligned when the iOS keyboard opens/closes */
function useVisualViewport(active: boolean) {
  const [viewport, setViewport] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;

    const vv = window.visualViewport;
    const sync = () => {
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
      if (vv) {
        setViewport({ top: vv.offsetTop, height: vv.height });
      }
    };

    sync();
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);
    window.addEventListener('scroll', sync, { passive: true });

    return () => {
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
      window.removeEventListener('scroll', sync);
      setViewport(null);
    };
  }, [active]);

  return viewport;
}

/** Full-screen Sub-Page (replaces modal/bottom-sheet overlays) */
export function SubPage({
  open,
  onClose,
  title,
  description,
  headerRight,
  zIndex = 40,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  headerRight?: ReactNode;
  zIndex?: number;
  children: ReactNode;
}) {
  const viewport = useVisualViewport(open);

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
    <div
      className="fixed inset-x-0 top-0 max-w-[500px] mx-auto bg-[var(--background)] md:border-x md:border-[var(--border)] flex flex-col"
      style={{
        zIndex,
        top: viewport ? `${viewport.top}px` : 0,
        height: viewport ? `${viewport.height}px` : '100dvh',
      }}
    >
      <header
        className="subpage-header z-10 bg-[var(--background)]/90 backdrop-blur-md border-b border-[var(--border)] px-3 py-2.5 flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="w-9 h-9 rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors grid place-items-center shrink-0 focus-ring"
          >
            <ArrowLeft size={17} />
          </button>
          {(title || description) && (
            <div className="min-w-0 flex-1">
              {title && (
                <h2 className="text-sm sm:text-[15px] font-bold text-[var(--foreground)] m-0 leading-snug truncate">
                  {title}
                </h2>
              )}
              {description && (
                <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5 mb-0 truncate">
                  {description}
                </p>
              )}
            </div>
          )}
        </div>
        {headerRight && <div className="shrink-0 flex items-center gap-1.5">{headerRight}</div>}
      </header>

      <div
        className="subpage-content flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4"
        style={{
          paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Stat card for reports / overview */
export function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="text-center">
      <div className="text-xs text-[var(--muted-foreground)] mb-0.5">{label}</div>
      <div
        className="num font-bold text-lg"
        style={{ color: color || 'var(--foreground)' }}
      >
        {value}
      </div>
    </div>
  );
}

/** Month navigator */
export function MonthNav({
  month,
  onShift,
}: {
  month: string;
  onShift: (n: number) => void;
}) {
  const [y, m] = month.split('-');
  const label = new Date(+y, +m - 1, 1).toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
  return (
    <div className="flex items-center justify-between mt-3.5 mb-1 bg-[var(--card)] border border-[var(--border)] rounded-xl p-1.5 shadow-[var(--shadow-xs)]">
      <button
        type="button"
        onClick={() => onShift(-1)}
        aria-label="Previous month"
        className="w-8 h-8 rounded-lg hover:bg-[var(--muted)] grid place-items-center text-[var(--foreground)] transition-colors"
      >
        <ChevronLeft size={16} />
      </button>
      <span className="font-semibold text-sm text-[var(--foreground)]">{label}</span>
      <button
        type="button"
        onClick={() => onShift(1)}
        aria-label="Next month"
        className="w-8 h-8 rounded-lg hover:bg-[var(--muted)] grid place-items-center text-[var(--foreground)] transition-colors"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

/** Beginner-friendly Empty State */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Card className="px-5 py-9 text-center">
      <div className="w-12 h-12 rounded-2xl bg-[var(--muted)] border border-[var(--border)] grid place-items-center mx-auto mb-3.5 text-[var(--muted-foreground)]">
        {icon}
      </div>
      <div className="font-semibold text-[15px] text-[var(--foreground)]">{title}</div>
      <p className="text-xs text-[var(--muted-foreground)] mt-1.5 max-w-[300px] mx-auto leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-4 flex justify-center gap-2">{action}</div>}
    </Card>
  );
}

/** Full-screen Confirmation Page (replaces AlertDialog / ConfirmDialog) */
export function ConfirmPage({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  hideConfirm = false,
  zIndex = 50,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  hideConfirm?: boolean;
  zIndex?: number;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <SubPage
      open={open}
      onClose={onCancel}
      title={hideConfirm ? 'Action Unavailable' : 'Confirm Action'}
      zIndex={zIndex}
    >
      <div className="max-w-[420px] mx-auto pt-4 space-y-5">
        <Card className="p-5 space-y-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl border grid place-items-center shrink-0 ${
                hideConfirm
                  ? 'bg-[var(--amber-soft)] border-[var(--amber)]/30 text-[var(--amber)]'
                  : 'bg-[var(--rose-soft)] border-[var(--rose-border)] text-[var(--rose)]'
              }`}
            >
              <AlertTriangle size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-[var(--foreground)] m-0 leading-snug">
                {title}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--muted-foreground)] mt-1.5 mb-0 leading-relaxed">
                {description}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-2">
            <Button variant="outline" size="md" onClick={onCancel} className="w-full sm:w-auto">
              {cancelLabel}
            </Button>
            {!hideConfirm && (
              <Button variant="expense" size="md" onClick={onConfirm} className="w-full sm:w-auto">
                {confirmLabel}
              </Button>
            )}
          </div>
        </Card>
      </div>
    </SubPage>
  );
}

/** Quick action pill row */
export function QuickRow({
  actions,
}: {
  actions: { label: string; color?: string; icon?: ReactNode; onClick: () => void }[];
}) {
  return (
    <div className="flex gap-2.5 mt-3">
      {actions.map(a => (
        <button
          key={a.label}
          type="button"
          onClick={a.onClick}
          className="flex-1 py-3 px-3 rounded-xl font-semibold bg-[var(--card)] border border-[var(--border)] shadow-[var(--shadow-xs)] text-sm flex items-center justify-center gap-1.5 hover:bg-[var(--muted)]/50 transition-colors"
          style={{ color: a.color || 'var(--foreground)' }}
        >
          {a.icon}
          <span>{a.label}</span>
        </button>
      ))}
    </div>
  );
}
