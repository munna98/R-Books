'use client';

import { CSSProperties, ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Reusable card wrapper */
export function Card({
  children,
  style,
  className,
}: {
  children: ReactNode;
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <div
      className={className}
      style={{
        background: 'var(--card)',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-sm)',
        overflow: 'hidden',
        ...style,
      }}
    >
      {children}
    </div>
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
}: {
  icon?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  onClick?: () => void;
  style?: CSSProperties;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '13px 16px',
        borderBottom: '1px solid var(--line)',
        width: '100%',
        textAlign: 'left',
        background: 'none',
        ...style,
      }}
    >
      {icon && (
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: '50%',
            background: 'var(--bg)',
            display: 'grid',
            placeItems: 'center',
            fontSize: '1.2rem',
            flexShrink: 0,
            color: 'var(--accent)',
          }}
        >
          {icon}
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {title}
        </div>
        {sub && (
          <div
            style={{
              fontSize: '.8rem',
              color: 'var(--mute)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              marginTop: 1,
            }}
          >
            {sub}
          </div>
        )}
      </div>
      {right}
    </Tag>
  );
}

/** Segmented control */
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
    <div
      style={{
        display: 'flex',
        background: 'var(--bg)',
        borderRadius: 'var(--radius-sm)',
        padding: 4,
        gap: 2,
        width: '100%',
      }}
    >
      {options.map(opt => (
        <button
          key={opt.v}
          type="button"
          onClick={() => onChange(opt.v)}
          style={{
            flex: 1,
            padding: '9px 8px',
            borderRadius: 10,
            fontWeight: 600,
            fontSize: '.88rem',
            transition: 'all .15s',
            background: value === opt.v ? 'var(--card)' : 'transparent',
            color: value === opt.v ? (opt.color || 'var(--ink)') : 'var(--mute)',
            boxShadow: value === opt.v ? 'var(--shadow-sm)' : 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          {opt.icon}
          <span>{opt.label}</span>
        </button>
      ))}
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
    <div
      style={{
        display: 'flex',
        gap: 8,
        overflowX: 'auto',
        padding: '4px 0',
        scrollbarWidth: 'none',
      }}
    >
      {options.map(opt => (
        <button
          key={opt.v}
          onClick={() => onChange(opt.v)}
          style={{
            flexShrink: 0,
            padding: '8px 16px',
            borderRadius: 20,
            fontWeight: 500,
            fontSize: '.88rem',
            border: `1.5px solid ${value === opt.v ? 'var(--accent)' : 'transparent'}`,
            background: value === opt.v ? 'var(--card)' : 'var(--bg)',
            color: value === opt.v ? 'var(--accent)' : 'var(--ink)',
            transition: 'all .15s',
          }}
        >
          {opt.label}
        </button>
      ))}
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
      onClick={onClick}
      disabled={disabled}
      style={{
        width: '100%',
        padding: '15px',
        borderRadius: 'var(--radius-md)',
        background: disabled ? 'var(--line)' : 'var(--accent)',
        color: disabled ? 'var(--mute)' : 'var(--on-acc)',
        fontWeight: 700,
        fontSize: '1rem',
        transition: 'all .15s',
        ...style,
      }}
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
      onClick={onClick}
      style={{
        width: '100%',
        padding: '12px',
        borderRadius: 'var(--radius-md)',
        color: 'var(--red)',
        fontWeight: 600,
        fontSize: '.95rem',
        ...style,
      }}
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
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        background: 'var(--bg)',
        border: '1.5px solid var(--line)',
        borderRadius: 'var(--radius-sm)',
        padding: '0 8px 0 14px',
        marginBottom: 8,
        transition: 'border-color .15s',
      }}
      onFocus={e => { (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--accent)'; }}
      onBlur={e => { (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--line)'; }}
    >
      {emoji && <span style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>{emoji}</span>}
      <input
        id={id}
        value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        style={{
          flex: 1,
          border: 0,
          background: 'none',
          padding: '12px 0',
          outline: 0,
          fontSize: '1rem',
          color: 'var(--ink)',
          minWidth: 0,
        }}
      />
      {onDropdown && (
        <button
          type="button"
          onClick={onDropdown}
          style={{ padding: '10px 6px', color: 'var(--mute)', display: 'flex', alignItems: 'center' }}
        >
          ▾
        </button>
      )}
    </div>
  );
}

/** Grab handle for bottom sheets */
export function GrabHandle() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
      <div
        style={{
          width: 36,
          height: 4,
          borderRadius: 2,
          background: 'var(--line)',
        }}
      />
    </div>
  );
}

/** Bottom Sheet wrapper */
export function Sheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,.45)',
          backdropFilter: 'blur(2px)',
          WebkitBackdropFilter: 'blur(2px)',
          zIndex: 40,
          opacity: open ? 1 : 0,
          pointerEvents: open ? 'auto' : 'none',
          transition: 'opacity .22s ease',
        }}
      />
      {/* Sheet */}
      <div
        aria-hidden={!open}
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          maxWidth: 480,
          margin: '0 auto',
          background: 'var(--card)',
          borderRadius: '24px 24px 0 0',
          padding: '12px 18px',
          paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
          zIndex: 50,
          maxHeight: '92dvh',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          transform: open ? 'translateY(0)' : 'translateY(105%)',
          visibility: open ? 'visible' : 'hidden',
          pointerEvents: open ? 'auto' : 'none',
          transition: 'transform .3s cubic-bezier(.2,.8,.2,1), visibility .3s ease',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {children}
      </div>
    </>
  );
}

/** Stat card for reports / loans overview */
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
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: '.78rem', color: 'var(--mute)', marginBottom: 2 }}>{label}</div>
      <div
        className="num"
        style={{ fontWeight: 700, fontSize: '1.2rem', color: color || 'var(--ink)' }}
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
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        margin: '14px 0 4px',
      }}
    >
      <button
        onClick={() => onShift(-1)}
        aria-label="Previous month"
        style={{
          width: 36,
          height: 36,
          borderRadius: '50%',
          background: 'var(--card)',
          boxShadow: 'var(--shadow-sm)',
          display: 'grid',
          placeItems: 'center',
          color: 'var(--ink)',
        }}
      >
        <ChevronLeft size={18} />
      </button>
      <span style={{ fontWeight: 600, fontSize: '.95rem' }}>{label}</span>
      <button
        onClick={() => onShift(1)}
        aria-label="Next month"
        style={{
          width: 36,
          height: 36,
          borderRadius: '50%',
          background: 'var(--card)',
          boxShadow: 'var(--shadow-sm)',
          display: 'grid',
          placeItems: 'center',
          color: 'var(--ink)',
        }}
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

/** Quick action pill row */
export function QuickRow({
  actions,
}: {
  actions: { label: string; color?: string; icon?: ReactNode; onClick: () => void }[];
}) {
  return (
    <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
      {actions.map(a => (
        <button
          key={a.label}
          onClick={a.onClick}
          style={{
            flex: 1,
            padding: '13px',
            borderRadius: 'var(--radius-md)',
            fontWeight: 700,
            background: 'var(--card)',
            color: a.color || 'var(--ink)',
            boxShadow: 'var(--shadow-sm)',
            fontSize: '.9rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          {a.icon}
          <span>{a.label}</span>
        </button>
      ))}
    </div>
  );
}
