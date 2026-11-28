'use client';

import { useState } from 'react';
import { useKhata } from '@/context/KhataContext';
import { inr, isoDate, sum } from '@/lib/store';
import { Card, MonthNav, Seg } from '@/components/ui';
import CategoryIcon from '@/components/CategoryIcon';

type Period = 'm' | '3m' | 'y' | 'all';
type StatTab = 'in' | 'out';

export default function ReportsView() {
  const { state } = useKhata();
  const today = isoDate();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [period, setPeriod] = useState<Period>('m');
  const [statTab, setStatTab] = useState<StatTab>('out');

  function shiftMonth(n: number) {
    const [y, m] = month.split('-').map(Number);
    setMonth(isoDate(new Date(y, m - 1 + n, 15)).slice(0, 7));
  }

  const y = today.slice(0, 4);
  const start3m = isoDate(
    new Date(new Date().getFullYear(), new Date().getMonth() - 2, 1)
  ).slice(0, 7);

  const inPeriod = (d: string) => {
    if (period === 'm') return d.startsWith(month);
    if (period === '3m') return d.slice(0, 7) >= start3m;
    if (period === 'y') return d.startsWith(y);
    return true;
  };

  const rows = state.tx.filter(t => inPeriod(t.d));
  const inc = sum(rows, 'in'), out = sum(rows, 'out');
  const k = statTab;
  const tot = sum(rows, k);
  const by: Record<string, number> = {};
  rows.filter(t => t.k === k).forEach(t => { by[t.c] = (by[t.c] || 0) + t.a; });
  const ent = Object.entries(by).sort((a, b) => b[1] - a[1]);

  // Build trend months
  const now = new Date();
  let ms: string[] = [];
  if (period === 'm') {
    const [yy, mm] = month.split('-').map(Number);
    for (let i = 5; i >= 0; i--) ms.push(isoDate(new Date(yy, mm - 1 - i, 15)).slice(0, 7));
  } else if (period === '3m') {
    for (let i = 2; i >= 0; i--) ms.push(isoDate(new Date(now.getFullYear(), now.getMonth() - i, 15)).slice(0, 7));
  } else if (period === 'y') {
    for (let i = 1; i <= 12; i++) ms.push(y + '-' + String(i).padStart(2, '0'));
  } else {
    ms = [...new Set(state.tx.map(t => t.d.slice(0, 7)))].sort().slice(-12);
  }

  const mt = ms.map(mo => {
    const r = state.tx.filter(t => t.d.startsWith(mo));
    return { mo, i: sum(r, 'in'), o: sum(r, 'out') };
  });
  const mx = Math.max(1, ...mt.map(x => Math.max(x.i, x.o)));

  return (
    <div style={{ padding: '16px 16px 0' }}>
      <h2 style={{ margin: '8px 0 14px', fontWeight: 800, fontSize: '1.4rem' }}>Reports</h2>

      <Seg
        value={period}
        onChange={setPeriod}
        options={[
          { v: 'm', label: 'Month' },
          { v: '3m', label: '3 Months' },
          { v: 'y', label: 'Year' },
          { v: 'all', label: 'All' },
        ]}
      />

      {period === 'm' && <MonthNav month={month} onShift={shiftMonth} />}

      {/* Summary */}
      <Card style={{ marginTop: 12, padding: '16px 20px', display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>
        {[
          { l: 'Income', v: inc, c: 'var(--green)' },
          { l: 'Spent', v: out, c: 'var(--red)' },
          { l: 'Saved', v: inc - out, c: undefined },
        ].map(({ l, v, c }) => (
          <div key={l}>
            <div style={{ fontSize: '.78rem', color: 'var(--mute)', marginBottom: 2 }}>{l}</div>
            <div className="num" style={{ fontWeight: 700, fontSize: '1.1rem', color: c || 'var(--ink)' }}>
              {inr(v)}
            </div>
          </div>
        ))}
      </Card>

      {/* Bar chart */}
      <Card style={{ marginTop: 10, padding: '14px 16px' }}>
        <div style={{ fontSize: '.78rem', color: 'var(--mute)', marginBottom: 10 }}>
          Income vs Spent by month
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end', height: 120 }}>
          {mt.map(x => (
            <div
              key={x.mo}
              style={{ flex: 1, textAlign: 'center', display: 'flex', flexDirection: 'column', height: '100%' }}
            >
              <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 2 }}>
                <i style={{
                  display: 'block', width: '40%', maxWidth: 14, minHeight: 2,
                  height: `${x.i / mx * 100}%`, background: 'var(--green)', borderRadius: '3px 3px 0 0',
                }} />
                <i style={{
                  display: 'block', width: '40%', maxWidth: 14, minHeight: 2,
                  height: `${x.o / mx * 100}%`, background: 'var(--red)', borderRadius: '3px 3px 0 0',
                }} />
              </div>
              <div style={{ fontSize: '.6rem', color: 'var(--mute)', marginTop: 3 }}>
                {new Date(x.mo + '-15').toLocaleString('en-IN', { month: 'short' })}
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 8, fontSize: '.75rem', color: 'var(--mute)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ display: 'inline-block', width: 10, height: 10, background: 'var(--green)', borderRadius: 2 }} /> Income
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ display: 'inline-block', width: 10, height: 10, background: 'var(--red)', borderRadius: 2 }} /> Spent
          </span>
        </div>
      </Card>

      {/* Category breakdown */}
      <div style={{ marginTop: 14 }}>
        <Seg
          value={statTab}
          onChange={setStatTab}
          options={[
            { v: 'in', label: 'Income', color: 'var(--green)' },
            { v: 'out', label: 'Expense', color: 'var(--red)' },
          ]}
        />
      </div>

      {ent.length === 0 ? (
        <div style={{ textAlign: 'center', color: 'var(--mute)', padding: '32px 0' }}>
          No {k === 'in' ? 'income' : 'expenses'} in this period.
        </div>
      ) : (
        ent.map(([c, v]) => (
          <Card key={c} style={{ marginTop: 8, padding: '12px 14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                <CategoryIcon name={c} icon={state.cats[k]?.[c]} size={18} />
                <span>{c}</span>
              </span>
              <b className="num">{inr(v)}</b>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: 'var(--line)', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${v / tot * 100}%`,
                  background: k === 'in' ? 'var(--green)' : 'var(--red)',
                  borderRadius: 4,
                  transition: 'width .4s ease',
                }}
              />
            </div>
          </Card>
        ))
      )}
    </div>
  );
}
