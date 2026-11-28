'use client';

import { useState } from 'react';
import { Handshake, Phone, Check, Plus, Trash2, Pencil } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { inr, r2, LOAN_SHORT } from '@/lib/store';
import { Card, ListRow, QuickRow } from '@/components/ui';
import type { Loan, PersonEntry } from '@/lib/types';

export default function LoansView({
  openLoan,
  openEditLoan,
}: {
  openLoan: (kind: 'gave' | 'took' | 'got' | 'paid', person?: string, amount?: number) => void;
  openEditLoan: (l: Loan) => void;
}) {
  const { peopleList, delLoan } = useKhata();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [armId, setArmId] = useState<number | null>(null);

  const rec = peopleList.filter(p => p.net > 0.004).reduce((n, p) => n + p.net, 0);
  const pay = peopleList.filter(p => p.net < -0.004).reduce((n, p) => n - p.net, 0);

  function handleDelLoan(id: number) {
    if (armId !== id) { setArmId(id); return; }
    delLoan(id); setArmId(null);
  }

  return (
    <div style={{ padding: '16px 16px 0' }}>
      <h2 style={{ margin: '8px 0 14px', fontWeight: 800, fontSize: '1.4rem' }}>Loans</h2>

      {/* Summary card */}
      <Card style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-around', textAlign: 'center', marginBottom: 2 }}>
        <div>
          <div style={{ fontSize: '.78rem', color: 'var(--mute)', marginBottom: 2 }}>You&apos;ll get</div>
          <div className="num" style={{ fontWeight: 700, fontSize: '1.2rem', color: 'var(--green)' }}>{inr(rec)}</div>
        </div>
        <div style={{ width: 1, background: 'var(--line)' }} />
        <div>
          <div style={{ fontSize: '.78rem', color: 'var(--mute)', marginBottom: 2 }}>You owe</div>
          <div className="num" style={{ fontWeight: 700, fontSize: '1.2rem', color: 'var(--red)' }}>{inr(pay)}</div>
        </div>
      </Card>

      <QuickRow
        actions={[
          {
            label: 'You Gave',
            color: 'var(--red)',
            icon: <Plus size={16} strokeWidth={2.4} />,
            onClick: () => openLoan('gave'),
          },
          {
            label: 'You Got',
            color: 'var(--green)',
            icon: <Plus size={16} strokeWidth={2.4} />,
            onClick: () => openLoan('got'),
          },
        ]}
      />

      {peopleList.length === 0 ? (
        <div style={{ textAlign: 'center', color: 'var(--mute)', padding: '48px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <Handshake size={48} strokeWidth={1.5} color="var(--mute)" />
          </div>
          <div style={{ fontWeight: 600 }}>No loans yet.</div>
          <div style={{ fontSize: '.85rem', marginTop: 4 }}>Record one above, or add people in Manage.</div>
        </div>
      ) : (
        <Card style={{ marginTop: 14 }}>
          {peopleList.map((p, i) => {
            const n = r2(p.net);
            const settled = Math.abs(n) < 0.005;
            const isOpen = openKey === p.key;
            const hue = [...p.name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
            return (
              <div key={p.key}>
                <ListRow
                  icon={
                    <span
                      style={{
                        width: 42, height: 42, borderRadius: '50%',
                        background: `hsl(${hue} 55% 50% / .2)`,
                        display: 'grid', placeItems: 'center',
                        fontWeight: 700, color: `hsl(${hue} 55% 38%)`,
                        fontSize: '1rem',
                      }}
                    >
                      {p.name[0].toUpperCase()}
                    </span>
                  }
                  title={p.name}
                  sub={
                    settled ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Check size={13} strokeWidth={2.5} color="var(--green)" /> Settled
                      </span>
                    ) : (
                      n > 0 ? 'owes you' : 'you owe'
                    )
                  }
                  style={{ borderBottom: i < peopleList.length - 1 || isOpen ? '1px solid var(--line)' : 'none' }}
                  onClick={() => setOpenKey(isOpen ? null : p.key)}
                  right={
                    <span
                      className="num"
                      style={{
                        fontWeight: 700,
                        fontSize: '.95rem',
                        color: settled ? 'var(--mute)' : n > 0 ? 'var(--green)' : 'var(--red)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                      }}
                    >
                      {settled ? <Check size={18} strokeWidth={2.5} color="var(--green)" /> : inr(Math.abs(n))}
                    </span>
                  }
                />
                {isOpen && (
                  <PersonDetails
                    p={p}
                    n={n}
                    armId={armId}
                    onDelLoan={handleDelLoan}
                    openLoan={openLoan}
                    openEditLoan={openEditLoan}
                  />
                )}
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}

function PersonDetails({
  p,
  n,
  armId,
  onDelLoan,
  openLoan,
  openEditLoan,
}: {
  p: PersonEntry;
  n: number;
  armId: number | null;
  onDelLoan: (id: number) => void;
  openLoan: (kind: 'gave' | 'took' | 'got' | 'paid', person?: string, amount?: number) => void;
  openEditLoan: (l: Loan) => void;
}) {
  const actions =
    n > 0
      ? [
          { label: `You Got ${inr(Math.abs(n))}`, color: 'var(--green)', onClick: () => openLoan('got', p.name, Math.abs(n)) },
          { label: '+ You Gave', color: 'var(--red)', onClick: () => openLoan('gave', p.name) },
        ]
      : n < 0
      ? [
          { label: `You Gave ${inr(Math.abs(n))}`, color: 'var(--red)', onClick: () => openLoan('gave', p.name, Math.abs(n)) },
          { label: '+ You Got', color: 'var(--green)', onClick: () => openLoan('got', p.name) },
        ]
      : [
          { label: '+ You Gave', color: 'var(--red)', onClick: () => openLoan('gave', p.name) },
          { label: '+ You Got', color: 'var(--green)', onClick: () => openLoan('got', p.name) },
        ];

  return (
    <div style={{ padding: '4px 16px 12px', borderBottom: '1px solid var(--line)' }}>
      {p.phone && (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--mute)', fontSize: '.82rem', marginBottom: 8 }}>
          <Phone size={13} />
          <span>{p.phone}</span>
        </div>
      )}
      <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
        {actions.map(a => (
          <button
            key={a.label}
            onClick={a.onClick}
            style={{
              flex: 1, padding: '10px', borderRadius: 12,
              background: 'var(--bg)', color: a.color, fontWeight: 700, fontSize: '.82rem',
            }}
          >
            {a.label}
          </button>
        ))}
      </div>
      {[...p.items].reverse().map(l => (
        <div
          key={l.id}
          style={{
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', gap: 8,
            padding: '7px 0', fontSize: '.88rem',
            borderTop: '1px solid var(--line)',
          }}
        >
          <div>
            <span style={{ fontWeight: 500 }}>{LOAN_SHORT[l.k]}</span>
            <div style={{ color: 'var(--mute)', fontSize: '.78rem', marginTop: 1 }}>
              {l.d.slice(5)} · {l.ac}{l.note ? ` · ${l.note}` : ''}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              className="num"
              style={{
                fontWeight: 700,
                color: l.k === 'got' || l.k === 'took' ? 'var(--green)' : 'var(--red)',
              }}
            >
              {inr(l.a)}
            </span>
            <button
              onClick={() => openEditLoan(l)}
              style={{
                display: 'flex',
                alignItems: 'center',
                color: 'var(--accent)',
                padding: '4px 6px',
                background: 'none',
                border: 0,
                cursor: 'pointer',
              }}
              title="Edit loan entry"
              aria-label="Edit loan entry"
            >
              <Pencil size={13} />
            </button>
            <button
              onClick={() => onDelLoan(l.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                color: armId === l.id ? 'var(--red)' : 'var(--mute)',
                padding: '4px 8px',
                fontSize: '.82rem',
                fontWeight: 600,
              }}
            >
              {armId === l.id ? (
                <span>Sure?</span>
              ) : (
                <Trash2 size={13} />
              )}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
