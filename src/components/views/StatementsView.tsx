'use client';

import { useMemo, useState } from 'react';
import {
  Download,
  Share2,
  Calendar,
  Filter,
  Check,
  CheckCheck,
  Printer,
  Copy,
  ReceiptText,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { formatDDMMYYYY, inr, isoDate, r2 } from '@/lib/store';
import { Card, Seg } from '@/components/ui';
import type { Entry, EntryType } from '@/lib/types';

type DatePreset = 'this_month' | 'last_month' | 'this_year' | 'all' | 'custom';
type AccountFilter = 'all' | 'Cash' | 'Bank';
type TypeFilter = 'all' | 'in' | 'out';

export default function StatementsView({
  openEdit,
}: {
  openEdit: (entry: Entry) => void;
}) {
  const { entries, allPartyNames } = useKhata();

  const today = isoDate();
  const currentYear = today.slice(0, 4);
  const currentMonth = today.slice(0, 7);

  const [preset, setPreset] = useState<DatePreset>('this_month');
  const [partyFilter, setPartyFilter] = useState<string>('all');
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');

  // Custom date range state
  const [customStart, setCustomStart] = useState(currentMonth + '-01');
  const [customEnd, setCustomEnd] = useState(today);

  const [copied, setCopied] = useState(false);

  // Compute effective start and end dates
  const { startDate, endDate } = useMemo(() => {
    if (preset === 'this_month') {
      return { startDate: currentMonth + '-01', endDate: today };
    }
    if (preset === 'last_month') {
      const now = new Date();
      const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevMonthStr = isoDate(prev).slice(0, 7);
      const lastDayPrev = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
      return {
        startDate: prevMonthStr + '-01',
        endDate: prevMonthStr + '-' + String(lastDayPrev).padStart(2, '0'),
      };
    }
    if (preset === 'this_year') {
      return { startDate: currentYear + '-01-01', endDate: today };
    }
    if (preset === 'custom') {
      return { startDate: customStart, endDate: customEnd };
    }
    return { startDate: '', endDate: '' };
  }, [preset, currentMonth, currentYear, today, customStart, customEnd]);

  // Chronologically sorted entries
  const sortedAll = useMemo(
    () => [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id),
    [entries]
  );

  // Calculate opening balance before startDate
  const openingBalance = useMemo(() => {
    if (!startDate) return 0;
    return sortedAll
      .filter(e => {
        if (e.date >= startDate) return false;
        if (accountFilter !== 'all' && e.account !== accountFilter) return false;
        if (partyFilter !== 'all' && e.party.trim().toLowerCase() !== partyFilter.trim().toLowerCase()) return false;
        return true;
      })
      .reduce((sum, e) => sum + (e.type === 'in' ? e.amount : -e.amount), 0);
  }, [sortedAll, startDate, accountFilter, partyFilter]);

  // Filter entries in the period
  const periodEntries = useMemo(() => {
    return sortedAll.filter(e => {
      if (startDate && e.date < startDate) return false;
      if (endDate && e.date > endDate) return false;
      if (accountFilter !== 'all' && e.account !== accountFilter) return false;
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      if (partyFilter !== 'all' && e.party.trim().toLowerCase() !== partyFilter.trim().toLowerCase()) return false;
      return true;
    });
  }, [sortedAll, startDate, endDate, accountFilter, typeFilter, partyFilter]);

  const totalIn = useMemo(
    () => periodEntries.filter(e => e.type === 'in').reduce((s, e) => s + e.amount, 0),
    [periodEntries]
  );

  const totalOut = useMemo(
    () => periodEntries.filter(e => e.type === 'out').reduce((s, e) => s + e.amount, 0),
    [periodEntries]
  );

  const netPeriod = totalIn - totalOut;
  const closingBalance = openingBalance + netPeriod;

  // Export to CSV
  function handleDownloadCSV() {
    const headers = ['Date', 'Party / Purpose', 'Account', 'Type', 'Amount (INR)', 'Note'];
    const rows = periodEntries.map(e => [
      formatDDMMYYYY(e.date),
      `"${(e.party || '').replace(/"/g, '""')}"`,
      e.account,
      e.type === 'in' ? 'Cash IN' : 'Cash OUT',
      e.amount,
      `"${(e.note || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const partyTag = partyFilter !== 'all' ? `_${partyFilter.replace(/\s+/g, '_')}` : '';
    const startTag = startDate ? formatDDMMYYYY(startDate) : 'all';
    const endTag = endDate ? formatDDMMYYYY(endDate) : formatDDMMYYYY(today);
    link.setAttribute('download', `RBook_Statement${partyTag}_${startTag}_to_${endTag}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // Copy text statement for WhatsApp
  function handleCopyText() {
    const periodLabel =
      preset === 'this_month'
        ? 'This Month'
        : preset === 'last_month'
        ? 'Last Month'
        : preset === 'this_year'
        ? 'This Year'
        : preset === 'all'
        ? 'All Time'
        : `${formatDDMMYYYY(startDate)} to ${formatDDMMYYYY(endDate)}`;

    const partyLine = partyFilter !== 'all' ? `*Party:* ${partyFilter}\n` : '';
    const text =
      `*R Book Financial Statement*\n` +
      `---------------------------\n` +
      `*Period:* ${periodLabel}\n` +
      partyLine +
      `*Account:* ${accountFilter === 'all' ? 'All (Cash + Bank)' : accountFilter}\n` +
      `*Opening Balance:* ${openingBalance < 0 ? '-' : ''}${inr(openingBalance)}\n` +
      `*Total Cash IN (+):* ${inr(totalIn)}\n` +
      `*Total Cash OUT (-):* ${inr(totalOut)}\n` +
      `*Net Cashflow:* ${netPeriod < 0 ? '-' : '+'}${inr(netPeriod)}\n` +
      `*Closing Balance:* ${closingBalance < 0 ? '-' : ''}${inr(closingBalance)}\n` +
      `*Total Transactions:* ${periodEntries.length}`;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div style={{ padding: '16px 16px 24px' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          margin: '4px 0 14px',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0 }}>Statements</h2>
          <div style={{ fontSize: '.78rem', color: 'var(--mute)', marginTop: 2 }}>
            Account Ledger & Passbook Statement
          </div>
        </div>

        {/* Share & Download buttons */}
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            onClick={handleCopyText}
            title="Share Statement"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '7px 10px',
              borderRadius: 10,
              background: 'var(--card)',
              border: '1px solid var(--line)',
              color: copied ? 'var(--green)' : 'var(--ink)',
              fontSize: '.75rem',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            {copied ? <CheckCheck size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Share'}</span>
          </button>

          <button
            onClick={handleDownloadCSV}
            title="Download Excel / CSV"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '7px 10px',
              borderRadius: 10,
              background: 'var(--accent)',
              color: '#ffffff',
              border: 0,
              fontSize: '.75rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(30,58,138,0.25)',
            }}
          >
            <Download size={14} />
            <span>Excel / CSV</span>
          </button>
        </div>
      </div>

      {/* Date Range Preset Selector */}
      <div style={{ marginBottom: 10 }}>
        <Seg
          value={preset}
          onChange={setPreset}
          options={[
            { v: 'this_month', label: 'This Month' },
            { v: 'last_month', label: 'Last Month' },
            { v: 'this_year', label: 'Year' },
            { v: 'all', label: 'All Time' },
            { v: 'custom', label: 'Custom' },
          ]}
        />
      </div>

      {/* Custom Date Picker (if Custom is chosen) */}
      {preset === 'custom' && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '.7rem', color: 'var(--mute)', marginBottom: 2 }}>
              From Date ({formatDDMMYYYY(customStart)})
            </div>
            <input
              type="date"
              value={customStart}
              onChange={e => setCustomStart(e.target.value)}
              style={{
                width: '100%',
                background: 'var(--card)',
                border: '1px solid var(--line)',
                borderRadius: 10,
                padding: '8px 10px',
                fontSize: '.85rem',
                color: 'var(--ink)',
              }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '.7rem', color: 'var(--mute)', marginBottom: 2 }}>
              To Date ({formatDDMMYYYY(customEnd)})
            </div>
            <input
              type="date"
              value={customEnd}
              onChange={e => setCustomEnd(e.target.value)}
              style={{
                width: '100%',
                background: 'var(--card)',
                border: '1px solid var(--line)',
                borderRadius: 10,
                padding: '8px 10px',
                fontSize: '.85rem',
                color: 'var(--ink)',
              }}
            />
          </div>
        </div>
      )}

      {/* Filters: Party, Account & Type */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: 6, marginBottom: 12 }}>
        <select
          value={partyFilter}
          onChange={e => setPartyFilter(e.target.value)}
          style={{
            background: 'var(--card)',
            border: '1px solid var(--line)',
            borderRadius: 10,
            padding: '8px 8px',
            fontSize: '.8rem',
            color: 'var(--ink)',
            outline: 0,
            fontWeight: 600,
          }}
        >
          <option value="all">All Parties</option>
          {allPartyNames.map(name => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <select
          value={accountFilter}
          onChange={e => setAccountFilter(e.target.value as AccountFilter)}
          style={{
            background: 'var(--card)',
            border: '1px solid var(--line)',
            borderRadius: 10,
            padding: '8px 8px',
            fontSize: '.8rem',
            color: 'var(--ink)',
            outline: 0,
            fontWeight: 600,
          }}
        >
          <option value="all">All Accounts</option>
          <option value="Cash">Cash Only</option>
          <option value="Bank">Bank Only</option>
        </select>

        <select
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value as TypeFilter)}
          style={{
            background: 'var(--card)',
            border: '1px solid var(--line)',
            borderRadius: 10,
            padding: '8px 8px',
            fontSize: '.8rem',
            color: 'var(--ink)',
            outline: 0,
            fontWeight: 600,
          }}
        >
          <option value="all">IN & OUT</option>
          <option value="in">Cash IN (+)</option>
          <option value="out">Cash OUT (-)</option>
        </select>
      </div>

      {/* Statement Summary Card */}
      <Card
        style={{
          padding: '14px 16px',
          marginBottom: 14,
          background: 'linear-gradient(135deg, rgba(30,58,138,0.06) 0%, rgba(15,23,42,0.02) 100%)',
          border: '1px solid rgba(30,58,138,0.15)',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1.2fr',
            gap: 8,
            textAlign: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: '.68rem', color: 'var(--mute)', textTransform: 'uppercase' }}>
              Cash IN (+)
            </div>
            <div className="num" style={{ fontWeight: 700, fontSize: '.95rem', color: 'var(--green)', marginTop: 2 }}>
              {inr(totalIn)}
            </div>
          </div>

          <div style={{ borderLeft: '1px solid var(--line)', borderRight: '1px solid var(--line)' }}>
            <div style={{ fontSize: '.68rem', color: 'var(--mute)', textTransform: 'uppercase' }}>
              Cash OUT (-)
            </div>
            <div className="num" style={{ fontWeight: 700, fontSize: '.95rem', color: 'var(--red)', marginTop: 2 }}>
              {inr(totalOut)}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '.68rem', color: 'var(--mute)', textTransform: 'uppercase' }}>
              Closing Balance
            </div>
            <div
              className="num"
              style={{
                fontWeight: 800,
                fontSize: '.95rem',
                color: closingBalance < 0 ? 'var(--red)' : 'var(--ink)',
                marginTop: 2,
              }}
            >
              {closingBalance < 0 ? '-' : ''}{inr(closingBalance)}
            </div>
          </div>
        </div>

        {startDate && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: '1px solid var(--line)',
              marginTop: 10,
              paddingTop: 8,
              fontSize: '.75rem',
              color: 'var(--mute)',
            }}
          >
            <span>Opening Balance: <b>{openingBalance < 0 ? '-' : ''}{inr(openingBalance)}</b></span>
            <span>Net Change: <b style={{ color: netPeriod >= 0 ? 'var(--green)' : 'var(--red)' }}>{netPeriod < 0 ? '-' : '+'}{inr(netPeriod)}</b></span>
          </div>
        )}
      </Card>

      {/* Statement Table / List */}
      <div style={{ fontSize: '.76rem', fontWeight: 700, color: 'var(--mute)', textTransform: 'uppercase', letterSpacing: '.4px', marginBottom: 6 }}>
        Statement Entries ({periodEntries.length})
      </div>

      {periodEntries.length === 0 ? (
        <Card style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--mute)' }}>
          <ReceiptText size={36} strokeWidth={1.5} style={{ margin: '0 auto 8px', opacity: 0.6 }} />
          <div style={{ fontWeight: 600 }}>No entries found for this statement period.</div>
          <div style={{ fontSize: '.8rem', marginTop: 4 }}>
            Try changing the date range or account filter above.
          </div>
        </Card>
      ) : (
        <Card>
          {[...periodEntries].reverse().map((e, idx) => {
            const isIn = e.type === 'in';
            const isLast = idx === periodEntries.length - 1;

            return (
              <div
                key={e.id}
                onClick={() => openEdit(e)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '11px 14px',
                  borderBottom: isLast ? 'none' : '1px solid var(--line)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 600, fontSize: '.9rem' }}>{e.party}</span>
                    <span
                      style={{
                        fontSize: '.66rem',
                        padding: '1px 6px',
                        borderRadius: 6,
                        background: 'var(--bg)',
                        color: 'var(--mute)',
                        border: '1px solid var(--line)',
                      }}
                    >
                      {e.account}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: '.74rem',
                      color: 'var(--mute)',
                      marginTop: 2,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {formatDDMMYYYY(e.date)}
                    {e.note ? ` · ${e.note}` : ''}
                  </div>
                </div>

                <div style={{ textAlign: 'right', marginLeft: 12 }}>
                  <div
                    className="num"
                    style={{
                      fontWeight: 700,
                      fontSize: '.95rem',
                      color: isIn ? 'var(--green)' : 'var(--red)',
                    }}
                  >
                    {isIn ? '+' : '-'}{inr(e.amount)}
                  </div>
                  {e.runningBalance !== undefined && (
                    <div style={{ fontSize: '.68rem', color: 'var(--mute)', marginTop: 1 }}>
                      Bal: {e.runningBalance < 0 ? '-' : ''}{inr(e.runningBalance)}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
