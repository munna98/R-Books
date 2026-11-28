'use client';

import { useState } from 'react';
import { Plus, Minus, ReceiptText, Trash2, Pencil } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { inr, isoDate, r2, sum } from '@/lib/store';
import { Card, ListRow, MonthNav, QuickRow } from '@/components/ui';
import CategoryIcon from '@/components/CategoryIcon';
import type { Transaction } from '@/lib/types';

export default function HomeView({
  openAdd,
  openEdit,
}: {
  openAdd: (k: 'in' | 'out') => void;
  openEdit: (t: Transaction) => void;
}) {
  const { state, total, accBal, monthTx, accounts, delTx } = useKhata();
  const today = isoDate();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [openId, setOpenId] = useState<number | null>(null);

  function shiftMonth(n: number) {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m - 1 + n, 15);
    setMonth(isoDate(d).slice(0, 7));
  }

  const rows = monthTx(month);
  const mInc = sum(rows, 'in');
  const mOut = sum(rows, 'out');

  // Group by date
  const byDay: Record<string, typeof rows> = {};
  for (const t of rows) { (byDay[t.d] = byDay[t.d] || []).push(t); }
  const days = Object.keys(byDay).sort((a, b) => b.localeCompare(a));

  return (
    <div style={{ padding: '16px 16px 0' }}>
      {/* Title */}
      <h2 style={{ fontSize: '1.4rem', fontWeight: 700, margin: '4px 4px 12px' }}>R Books</h2>

      {/* Hero card */}
      <div
        style={{
          background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent2) 100%)',
          color: 'var(--on-acc)',
          borderRadius: 'var(--radius-xl)',
          padding: '22px 20px 18px',
          boxShadow: '0 8px 32px rgba(26,58,92,.35)',
          marginBottom: 12,
        }}
      >
        <div style={{ opacity: .8, fontSize: '.82rem', marginBottom: 2 }}>Total balance</div>
        <div
          className="num"
          style={{ fontSize: '2.6rem', fontWeight: 800, letterSpacing: '-.5px', marginBottom: 16 }}
        >
          {inr(total)}
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {accounts.map(a => (
            <div
              key={a}
              style={{
                flex: 1,
                background: 'rgba(255,255,255,.18)',
                borderRadius: 14,
                padding: '10px 14px',
              }}
            >
              <div style={{ fontSize: '.75rem', opacity: .8, marginBottom: 2 }}>{a}</div>
              <div className="num" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                {inr(r2(accBal(a)))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Month summary pills */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 4 }}>
        {[
          { label: 'Income', val: mInc, color: 'var(--green)' },
          { label: 'Spent', val: mOut, color: 'var(--red)' },
        ].map(({ label, val, color }) => (
          <Card key={label} style={{ flex: 1, padding: '12px 14px', borderRadius: 'var(--radius-md)' }}>
            <div style={{ fontSize: '.75rem', color: 'var(--mute)', marginBottom: 2 }}>{label}</div>
            <div className="num" style={{ fontWeight: 700, color, fontSize: '1.05rem' }}>{inr(val)}</div>
          </Card>
        ))}
      </div>

      {/* Quick add */}
      <QuickRow
        actions={[
          {
            label: 'Add income',
            color: 'var(--green)',
            icon: <Plus size={16} strokeWidth={2.4} />,
            onClick: () => openAdd('in'),
          },
          {
            label: 'Add expense',
            color: 'var(--red)',
            icon: <Minus size={16} strokeWidth={2.4} />,
            onClick: () => openAdd('out'),
          },
        ]}
      />

      <MonthNav month={month} onShift={shiftMonth} />

      {/* Transaction list */}
      {!days.length ? (
        <div style={{ textAlign: 'center', color: 'var(--mute)', padding: '48px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <ReceiptText size={48} strokeWidth={1.5} color="var(--mute)" />
          </div>
          <div style={{ fontWeight: 600 }}>Nothing here yet.</div>
          <div style={{ fontSize: '.85rem', marginTop: 4 }}>Tap + to add your first entry.</div>
        </div>
      ) : (
        days.map(d => (
          <div key={d}>
            <div
              style={{
                fontSize: '.75rem',
                color: 'var(--mute)',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '.06em',
                margin: '16px 4px 6px',
              }}
            >
              {new Date(d + 'T12:00').toLocaleDateString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
              })}
            </div>
            <Card>
              {byDay[d].map((t, i) => (
                <ListRow
                  key={t.id}
                  icon={<CategoryIcon name={t.c} icon={state.cats[t.k]?.[t.c]} size={20} />}
                  title={t.note || t.c}
                  sub={`${t.c} · ${t.ac}`}
                  style={{ borderBottom: i < byDay[d].length - 1 ? '1px solid var(--line)' : 'none' }}
                  onClick={() => setOpenId(openId === t.id ? null : t.id)}
                  right={
                    openId === t.id ? (
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            openEdit(t);
                            setOpenId(null);
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '6px 12px',
                            border: '1.5px solid var(--accent)',
                            background: 'var(--bg)',
                            borderRadius: 10,
                            color: 'var(--accent)',
                            fontSize: '.8rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          <Pencil size={13} />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            delTx(t.id);
                            setOpenId(null);
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '6px 12px',
                            border: '1.5px solid var(--red)',
                            borderRadius: 10,
                            color: 'var(--red)',
                            fontSize: '.8rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          <Trash2 size={13} />
                          <span>Delete</span>
                        </button>
                      </div>
                    ) : (
                      <span
                        className="num"
                        style={{
                          fontWeight: 700,
                          color: t.k === 'in' ? 'var(--green)' : 'var(--red)',
                          flexShrink: 0,
                        }}
                      >
                        {t.k === 'in' ? '+' : '−'}{inr(t.a)}
                      </span>
                    )
                  }
                />
              ))}
            </Card>
          </div>
        ))
      )}
    </div>
  );
}
