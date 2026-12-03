'use client';

import { useState } from 'react';
import { useKhata } from '@/context/KhataContext';
import { DEFAULT_CATEGORY, inr, isoDate, r2 } from '@/lib/store';
import { Card, MonthNav, Seg } from '@/components/ui';

type Period = 'm' | '3m' | 'y' | 'all';
type StatTab = 'in' | 'out';
type GroupBy = 'category' | 'party';

export default function ReportsView() {
  const { entries } = useKhata();
  const today = isoDate();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [period, setPeriod] = useState<Period>('m');
  const [statTab, setStatTab] = useState<StatTab>('out');
  const [groupBy, setGroupBy] = useState<GroupBy>('category');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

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

  const periodRows = entries.filter(e => inPeriod(e.date));
  const categoryOptions = Array.from(
    new Set(periodRows.map(e => (e.category || DEFAULT_CATEGORY).trim()))
  ).sort((a, b) => a.localeCompare(b));

  const effectiveCategory =
    selectedCategory !== 'all' && categoryOptions.includes(selectedCategory)
      ? selectedCategory
      : 'all';

  const rows =
    effectiveCategory === 'all'
      ? periodRows
      : periodRows.filter(
          e => (e.category || DEFAULT_CATEGORY).trim() === effectiveCategory
        );

  const inc = r2(rows.filter(e => e.type === 'in').reduce((s, e) => s + e.amount, 0));
  const out = r2(rows.filter(e => e.type === 'out').reduce((s, e) => s + e.amount, 0));
  const netSavings = r2(inc - out);

  const k = statTab;
  const tabRows = rows.filter(e => e.type === k);
  const tot = r2(tabRows.reduce((s, e) => s + e.amount, 0));

  // Category -> Parties aggregation
  const byCategory: Record<string, number> = {};
  const byCatParties: Record<string, Record<string, number>> = {};
  // Party aggregation (keyed by category + party)
  const byParty: Record<string, { category: string; party: string; total: number; count: number }> = {};

  tabRows.forEach(e => {
    const catName = (e.category || DEFAULT_CATEGORY).trim();
    const partyName = (e.party || 'General').trim();

    byCategory[catName] = r2((byCategory[catName] || 0) + e.amount);
    byCatParties[catName] = byCatParties[catName] || {};
    byCatParties[catName][partyName] = r2(
      (byCatParties[catName][partyName] || 0) + e.amount
    );

    const pKey = `${catName.toLowerCase()}::${partyName.toLowerCase()}`;
    if (!byParty[pKey]) {
      byParty[pKey] = { category: catName, party: partyName, total: 0, count: 0 };
    }
    byParty[pKey].total = r2(byParty[pKey].total + e.amount);
    byParty[pKey].count += 1;
  });

  const catEntries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const partyEntries = Object.values(byParty).sort((a, b) => b.total - a.total);

  // Build trend months
  const now = new Date();
  let ms: string[] = [];
  if (period === 'm') {
    const [yy, mm] = month.split('-').map(Number);
    for (let i = 5; i >= 0; i--) {
      ms.push(isoDate(new Date(yy, mm - 1 - i, 15)).slice(0, 7));
    }
  } else if (period === '3m') {
    for (let i = 2; i >= 0; i--) {
      ms.push(isoDate(new Date(now.getFullYear(), now.getMonth() - i, 15)).slice(0, 7));
    }
  } else if (period === 'y') {
    for (let i = 1; i <= 12; i++) {
      ms.push(y + '-' + String(i).padStart(2, '0'));
    }
  } else {
    ms = [...new Set(entries.map(e => e.date.slice(0, 7)))].sort().slice(-12);
  }

  const mt = ms.map(mo => {
    const r = entries.filter(
      e =>
        e.date.startsWith(mo) &&
        (effectiveCategory === 'all' ||
          (e.category || DEFAULT_CATEGORY).trim() === effectiveCategory)
    );
    const i = r.filter(e => e.type === 'in').reduce((s, e) => s + e.amount, 0);
    const o = r.filter(e => e.type === 'out').reduce((s, e) => s + e.amount, 0);
    return { mo, i, o };
  });
  const mx = Math.max(1, ...mt.map(x => Math.max(x.i, x.o)));

  return (
    <div style={{ padding: '16px 16px 20px' }}>
      <h2 style={{ margin: '8px 0 14px', fontWeight: 800, fontSize: '1.4rem' }}>
        Business Reports
      </h2>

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

      {/* Optional Category Filter Pills */}
      {categoryOptions.length > 1 && (
        <div
          style={{
            display: 'flex',
            gap: 6,
            overflowX: 'auto',
            padding: '10px 0 2px',
            scrollbarWidth: 'none',
          }}
        >
          {['all', ...categoryOptions].map(cat => {
            const active = effectiveCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                style={{
                  flexShrink: 0,
                  padding: '5px 11px',
                  borderRadius: 16,
                  fontSize: '.76rem',
                  fontWeight: 600,
                  background: active ? 'var(--accent)' : 'var(--card)',
                  color: active ? '#ffffff' : 'var(--ink)',
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
                  cursor: 'pointer',
                }}
              >
                {cat === 'all' ? 'All Categories' : cat}
              </button>
            );
          })}
        </div>
      )}

      {/* Summary card */}
      <Card
        style={{
          marginTop: 12,
          padding: '16px 20px',
          display: 'flex',
          justifyContent: 'space-around',
          textAlign: 'center',
        }}
      >
        <div>
          <div style={{ fontSize: '.78rem', color: 'var(--mute)', marginBottom: 2 }}>Cash IN</div>
          <div className="num" style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--green)' }}>
            {inr(inc)}
          </div>
        </div>
        <div style={{ width: 1, background: 'var(--line)' }} />
        <div>
          <div style={{ fontSize: '.78rem', color: 'var(--mute)', marginBottom: 2 }}>Cash OUT</div>
          <div className="num" style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--red)' }}>
            {inr(out)}
          </div>
        </div>
        <div style={{ width: 1, background: 'var(--line)' }} />
        <div>
          <div style={{ fontSize: '.78rem', color: 'var(--mute)', marginBottom: 2 }}>Net Flow</div>
          <div
            className="num"
            style={{
              fontWeight: 700,
              fontSize: '1.1rem',
              color: netSavings >= 0 ? 'var(--green)' : 'var(--red)',
            }}
          >
            {netSavings < 0 ? '-' : '+'}{inr(netSavings)}
          </div>
        </div>
      </Card>

      {/* Bar chart */}
      <Card style={{ marginTop: 10, padding: '14px 16px' }}>
        <div style={{ fontSize: '.78rem', color: 'var(--mute)', marginBottom: 10 }}>
          Monthly Cash In vs Cash Out
          {effectiveCategory !== 'all' ? ` · ${effectiveCategory}` : ''}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end', height: 120 }}>
          {mt.map(x => (
            <div
              key={x.mo}
              style={{
                flex: 1,
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
              }}
            >
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  gap: 2,
                }}
              >
                <i
                  style={{
                    display: 'block',
                    width: '40%',
                    maxWidth: 14,
                    minHeight: 2,
                    height: `${(x.i / mx) * 100}%`,
                    background: 'var(--green)',
                    borderRadius: '3px 3px 0 0',
                  }}
                />
                <i
                  style={{
                    display: 'block',
                    width: '40%',
                    maxWidth: 14,
                    minHeight: 2,
                    height: `${(x.o / mx) * 100}%`,
                    background: 'var(--red)',
                    borderRadius: '3px 3px 0 0',
                  }}
                />
              </div>
              <div style={{ fontSize: '.6rem', color: 'var(--mute)', marginTop: 3 }}>
                {new Date(x.mo + '-15').toLocaleString('en-IN', { month: 'short' })}
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 8, fontSize: '.75rem', color: 'var(--mute)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span
              style={{
                display: 'inline-block',
                width: 10,
                height: 10,
                background: 'var(--green)',
                borderRadius: 2,
              }}
            />{' '}
            Cash IN
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span
              style={{
                display: 'inline-block',
                width: 10,
                height: 10,
                background: 'var(--red)',
                borderRadius: 2,
              }}
            />{' '}
            Cash OUT
          </span>
        </div>
      </Card>

      {/* Breakdown controls: Cash IN/OUT and By Category / By Party */}
      <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Seg
          value={statTab}
          onChange={setStatTab}
          options={[
            { v: 'in', label: 'Cash IN', color: 'var(--green)' },
            { v: 'out', label: 'Cash OUT', color: 'var(--red)' },
          ]}
        />
        <Seg
          value={groupBy}
          onChange={setGroupBy}
          options={[
            { v: 'category', label: 'By Category', color: 'var(--accent)' },
            { v: 'party', label: 'By Party', color: 'var(--accent)' },
          ]}
        />
      </div>

      {tabRows.length === 0 ? (
        <div style={{ textAlign: 'center', color: 'var(--mute)', padding: '32px 0' }}>
          No {k === 'in' ? 'cash in' : 'cash out'} in this period.
        </div>
      ) : groupBy === 'category' ? (
        catEntries.map(([catName, val]) => {
          const catParties = byCatParties[catName]
            ? Object.entries(byCatParties[catName]).sort((a, b) => b[1] - a[1])
            : [];
          const pct = tot > 0 ? Math.round((val / tot) * 100) : 0;

          return (
            <Card key={catName} style={{ marginTop: 8, padding: '12px 14px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: '.92rem' }}>{catName}</span>
                  <span style={{ fontSize: '.72rem', color: 'var(--mute)', fontWeight: 600 }}>
                    {pct}%
                  </span>
                </div>
                <b className="num" style={{ color: k === 'in' ? 'var(--green)' : 'var(--red)' }}>
                  {inr(val)}
                </b>
              </div>
              <div style={{ height: 6, borderRadius: 4, background: 'var(--line)', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${tot > 0 ? (val / tot) * 100 : 0}%`,
                    background: k === 'in' ? 'var(--green)' : 'var(--red)',
                    borderRadius: 4,
                    transition: 'width .4s ease',
                  }}
                />
              </div>
              {catParties.length > 0 && (
                <div
                  style={{
                    marginTop: 8,
                    fontSize: '.74rem',
                    color: 'var(--mute)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '4px 10px',
                  }}
                >
                  {catParties.map(([partyName, partyVal]) => (
                    <span key={partyName}>
                      {partyName}: <b style={{ color: 'var(--ink)' }}>{inr(partyVal)}</b>
                    </span>
                  ))}
                </div>
              )}
            </Card>
          );
        })
      ) : (
        partyEntries.map(item => {
          const pct = tot > 0 ? Math.round((item.total / tot) * 100) : 0;
          return (
            <Card key={`${item.category}::${item.party}`} style={{ marginTop: 8, padding: '12px 14px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 6,
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, fontSize: '.9rem' }}>{item.party}</span>
                  <span
                    style={{
                      fontSize: '.66rem',
                      fontWeight: 600,
                      padding: '1px 6px',
                      borderRadius: 6,
                      background: 'rgba(30, 58, 138, 0.08)',
                      color: 'var(--accent)',
                    }}
                  >
                    {item.category}
                  </span>
                  <span style={{ fontSize: '.72rem', color: 'var(--mute)' }}>
                    {pct}% · {item.count} {item.count === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
                <b className="num" style={{ color: k === 'in' ? 'var(--green)' : 'var(--red)', flexShrink: 0 }}>
                  {inr(item.total)}
                </b>
              </div>
              <div style={{ height: 6, borderRadius: 4, background: 'var(--line)', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${tot > 0 ? (item.total / tot) * 100 : 0}%`,
                    background: k === 'in' ? 'var(--green)' : 'var(--red)',
                    borderRadius: 4,
                    transition: 'width .4s ease',
                  }}
                />
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}
