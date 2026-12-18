'use client';

import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { DEFAULT_CATEGORY, inr, isoDate, r2 } from '@/lib/store';
import { Badge, Card, EmptyState, MonthNav, Seg } from '@/components/ui';

type Period = 'm' | '3m' | 'y' | 'all';
type StatTab = 'in' | 'out';
type GroupBy = 'category' | 'party';
type KindScope = 'all' | 'regular' | 'debt';

export default function ReportsView() {
  const { entries } = useKhata();
  const today = isoDate();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [period, setPeriod] = useState<Period>('m');
  const [kindScope, setKindScope] = useState<KindScope>('all');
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

  const matchesKind = (eKind?: string) => {
    if (kindScope === 'all') return true;
    const normalized = eKind === 'debt' ? 'debt' : 'regular';
    return normalized === kindScope;
  };

  const periodRows = entries.filter(e => inPeriod(e.date) && matchesKind(e.kind));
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

  const byCategory: Record<string, number> = {};
  const byCatParties: Record<string, Record<string, number>> = {};
  const byParty: Record<
    string,
    { party: string; groups: Set<string>; total: number; count: number }
  > = {};

  tabRows.forEach(e => {
    const catName = (e.category || DEFAULT_CATEGORY).trim();
    const partyName = (e.party || 'General').trim();

    byCategory[catName] = r2((byCategory[catName] || 0) + e.amount);
    byCatParties[catName] = byCatParties[catName] || {};
    byCatParties[catName][partyName] = r2(
      (byCatParties[catName][partyName] || 0) + e.amount
    );

    const pKey = partyName.toLowerCase();
    if (!byParty[pKey]) {
      byParty[pKey] = { party: partyName, groups: new Set(), total: 0, count: 0 };
    }
    byParty[pKey].groups.add(catName);
    byParty[pKey].total = r2(byParty[pKey].total + e.amount);
    byParty[pKey].count += 1;
  });

  const catEntries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const partyEntries = Object.values(byParty)
    .map(p => ({ ...p, groupsList: Array.from(p.groups).sort((a, b) => a.localeCompare(b)) }))
    .sort((a, b) => b.total - a.total);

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
        matchesKind(e.kind) &&
        (effectiveCategory === 'all' ||
          (e.category || DEFAULT_CATEGORY).trim() === effectiveCategory)
    );
    const i = r.filter(e => e.type === 'in').reduce((s, e) => s + e.amount, 0);
    const o = r.filter(e => e.type === 'out').reduce((s, e) => s + e.amount, 0);
    return { mo, i, o };
  });
  const mx = Math.max(1, ...mt.map(x => Math.max(x.i, x.o)));

  const inLabel =
    kindScope === 'regular' ? 'Income' : kindScope === 'debt' ? 'Loans Got' : 'Money IN';
  const outLabel =
    kindScope === 'regular' ? 'Expenses' : kindScope === 'debt' ? 'Loans Given' : 'Money OUT';

  return (
    <div className="p-4 space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--foreground)] m-0">
          Reports &amp; Insights
        </h1>
        <p className="text-xs text-[var(--muted-foreground)] mt-0.5 mb-0">
          See where your money comes from and where it goes
        </p>
      </div>

      <Seg
        value={period}
        onChange={setPeriod}
        options={[
          { v: 'm', label: 'Month' },
          { v: '3m', label: '3 Months' },
          { v: 'y', label: 'Year' },
          { v: 'all', label: 'All Time' },
        ]}
      />

      {period === 'm' && <MonthNav month={month} onShift={shiftMonth} />}

      {/* Purpose Scope: All vs Income & Expenses vs Loans & Debt */}
      <Seg
        value={kindScope}
        onChange={setKindScope}
        options={[
          { v: 'all', label: 'All' },
          { v: 'regular', label: 'Income & Expenses' },
          { v: 'debt', label: 'Loans & Debt' },
        ]}
      />

      {/* Optional Group Filter Pills */}
      {categoryOptions.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          {['all', ...categoryOptions].map(cat => {
            const active = effectiveCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                }`}
              >
                {cat === 'all' ? 'All Groups' : cat}
              </button>
            );
          })}
        </div>
      )}

      {/* 3-Metric Summary Card */}
      <Card className="p-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
              {inLabel}
            </div>
            <div className="num font-bold text-base mt-0.5" style={{ color: 'var(--emerald)' }}>
              {inr(inc)}
            </div>
          </div>
          <div className="border-x border-[var(--border)]">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
              {outLabel}
            </div>
            <div className="num font-bold text-base mt-0.5" style={{ color: 'var(--rose)' }}>
              {inr(out)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
              Net Flow
            </div>
            <div
              className="num font-bold text-base mt-0.5"
              style={{ color: netSavings >= 0 ? 'var(--emerald)' : 'var(--rose)' }}
            >
              {netSavings < 0 ? '-' : '+'}
              {inr(netSavings)}
            </div>
          </div>
        </div>
      </Card>

      {/* Monthly Cashflow Bar Chart */}
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="text-xs font-semibold text-[var(--foreground)]">
            {inLabel} vs {outLabel}
            {effectiveCategory !== 'all' ? ` · ${effectiveCategory}` : ''}
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[var(--muted-foreground)]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-[var(--emerald)]" />
              IN
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-[var(--rose)]" />
              OUT
            </span>
          </div>
        </div>

        {mt.length === 0 ? (
          <div className="h-28 grid place-items-center text-xs text-[var(--muted-foreground)]">
            No monthly activity yet
          </div>
        ) : (
          <div className="relative flex gap-1.5 items-end h-32 pt-2 border-b border-[var(--border)] pb-1">
            {mt.map(x => (
              <div
                key={x.mo}
                title={`${x.mo}: IN ${inr(x.i)} · OUT ${inr(x.o)}`}
                className="flex-1 flex flex-col items-center h-full"
              >
                <div className="flex-1 w-full flex items-end justify-center gap-1">
                  <div
                    className="w-[42%] max-w-[14px] min-h-[3px] rounded-t-sm transition-all duration-300"
                    style={{
                      height: `${(x.i / mx) * 100}%`,
                      background: 'var(--emerald)',
                    }}
                  />
                  <div
                    className="w-[42%] max-w-[14px] min-h-[3px] rounded-t-sm transition-all duration-300"
                    style={{
                      height: `${(x.o / mx) * 100}%`,
                      background: 'var(--rose)',
                    }}
                  />
                </div>
                <div className="text-[10px] font-medium text-[var(--muted-foreground)] mt-1.5">
                  {new Date(x.mo + '-15').toLocaleString('en-IN', { month: 'short' })}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Breakdown Controls */}
      <div className="space-y-2">
        <Seg
          value={statTab}
          onChange={setStatTab}
          options={[
            { v: 'in', label: `${inLabel} Breakdown`, color: 'var(--emerald)' },
            { v: 'out', label: `${outLabel} Breakdown`, color: 'var(--rose)' },
          ]}
        />
        <Seg
          value={groupBy}
          onChange={setGroupBy}
          options={[
            { v: 'category', label: 'By Group' },
            { v: 'party', label: 'By Account' },
          ]}
        />
      </div>

      {/* Breakdown List */}
      {tabRows.length === 0 ? (
        <EmptyState
          icon={<BarChart3 size={20} />}
          title={`No ${k === 'in' ? inLabel : outLabel} in this period`}
          description="Try switching to another month, purpose, or time range above."
        />
      ) : groupBy === 'category' ? (
        <div className="space-y-2">
          {catEntries.map(([catName, val]) => {
            const catParties = byCatParties[catName]
              ? Object.entries(byCatParties[catName]).sort((a, b) => b[1] - a[1])
              : [];
            const pct = tot > 0 ? Math.round((val / tot) * 100) : 0;

            return (
              <Card key={catName} className="p-3.5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-sm text-[var(--foreground)] truncate">
                      {catName}
                    </span>
                    <Badge variant="secondary">{pct}%</Badge>
                  </div>
                  <span
                    className="num font-bold text-sm shrink-0"
                    style={{ color: k === 'in' ? 'var(--emerald)' : 'var(--rose)' }}
                  >
                    {inr(val)}
                  </span>
                </div>

                <div className="h-1.5 rounded-full bg-[var(--muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${tot > 0 ? (val / tot) * 100 : 0}%`,
                      background: k === 'in' ? 'var(--emerald)' : 'var(--rose)',
                    }}
                  />
                </div>

                {catParties.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--muted-foreground)]">
                    {catParties.map(([partyName, partyVal]) => (
                      <span key={partyName}>
                        {partyName}:{' '}
                        <strong className="num text-[var(--foreground)]">{inr(partyVal)}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {partyEntries.map(item => {
            const pct = tot > 0 ? Math.round((item.total / tot) * 100) : 0;
            return (
              <Card key={item.party.toLowerCase()} className="p-3.5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                    <span className="font-semibold text-sm text-[var(--foreground)] truncate">
                      {item.party}
                    </span>
                    {item.groupsList.map(g => (
                      <Badge key={g} variant="accent">
                        {g}
                      </Badge>
                    ))}
                    <span className="text-[11px] text-[var(--muted-foreground)]">
                      {pct}% · {item.count} {item.count === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>
                  <span
                    className="num font-bold text-sm shrink-0"
                    style={{ color: k === 'in' ? 'var(--emerald)' : 'var(--rose)' }}
                  >
                    {inr(item.total)}
                  </span>
                </div>

                <div className="h-1.5 rounded-full bg-[var(--muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${tot > 0 ? (item.total / tot) * 100 : 0}%`,
                      background: k === 'in' ? 'var(--emerald)' : 'var(--rose)',
                    }}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
