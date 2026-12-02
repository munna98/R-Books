'use client';

import { useCallback, useMemo, useState } from 'react';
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
  SlidersHorizontal,
  X,
  RotateCcw,
  ChevronDown,
  User,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { formatDDMMYYYY, inr, isoDate, r2 } from '@/lib/store';
import { shareStatementImage } from '@/lib/statementImage';
import { Card, Seg, Sheet, GrabHandle, PrimaryBtn } from '@/components/ui';
import PartyCombobox from '@/components/PartyCombobox';
import type { Entry, EntryType } from '@/lib/types';

type DatePreset = 'this_month' | 'last_month' | 'this_year' | 'all' | 'custom';
type AccountFilter = 'all' | 'Cash' | 'Bank';
type TypeFilter = 'all' | 'in' | 'out';

export default function StatementsView({
  openEdit,
}: {
  openEdit: (entry: Entry) => void;
}) {
  const { entries, allPartyNames, parties } = useKhata();

  const today = isoDate();
  const currentYear = today.slice(0, 4);
  const currentMonth = today.slice(0, 7);

  const [preset, setPreset] = useState<DatePreset>('this_month');
  const [partyFilter, setPartyFilter] = useState<string>('all');
  const [subAccountFilter, setSubAccountFilter] = useState<string>('all');
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  // Custom date range state
  const [customStart, setCustomStart] = useState(currentMonth + '-01');
  const [customEnd, setCustomEnd] = useState(today);

  const [isSharing, setIsSharing] = useState(false);
  const [shareSuccess, setShareSuccess] = useState<string | null>(null);

  const selectedPartySummary = useMemo(() => {
    if (partyFilter === 'all') return undefined;
    const key = partyFilter.trim().toLowerCase();
    return parties.find(p => p.key === key);
  }, [partyFilter, parties]);

  function handlePartyFilterChange(nextParty: string) {
    setPartyFilter(nextParty);
    setSubAccountFilter('all');
  }

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (preset !== 'this_month') count++;
    if (partyFilter !== 'all') count++;
    if (subAccountFilter !== 'all') count++;
    if (accountFilter !== 'all') count++;
    if (typeFilter !== 'all') count++;
    return count;
  }, [preset, partyFilter, subAccountFilter, accountFilter, typeFilter]);

  function handleResetFilters() {
    setPreset('this_month');
    setPartyFilter('all');
    setSubAccountFilter('all');
    setAccountFilter('all');
    setTypeFilter('all');
    setCustomStart(currentMonth + '-01');
    setCustomEnd(today);
  }

  const presetLabel = useMemo(() => {
    if (preset === 'this_month') return 'This Month';
    if (preset === 'last_month') return 'Last Month';
    if (preset === 'this_year') return 'This Year';
    if (preset === 'all') return 'All Time';
    return `${formatDDMMYYYY(customStart)} - ${formatDDMMYYYY(customEnd)}`;
  }, [preset, customStart, customEnd]);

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

  const matchesPartyAndSub = useCallback(
    (e: Entry): boolean => {
      if (
        partyFilter !== 'all' &&
        e.party.trim().toLowerCase() !== partyFilter.trim().toLowerCase()
      ) {
        return false;
      }
      if (partyFilter !== 'all' && subAccountFilter !== 'all') {
        const sub = (e.subAccount || '').trim();
        if (subAccountFilter === '__direct__') {
          if (sub !== '') return false;
        } else if (sub.toLowerCase() !== subAccountFilter.trim().toLowerCase()) {
          return false;
        }
      }
      return true;
    },
    [partyFilter, subAccountFilter]
  );

  // Calculate opening balance before startDate
  const openingBalance = useMemo(() => {
    if (!startDate) return 0;
    return sortedAll
      .filter(e => {
        if (e.date >= startDate) return false;
        if (accountFilter !== 'all' && e.account !== accountFilter) return false;
        return matchesPartyAndSub(e);
      })
      .reduce((sum, e) => sum + (e.type === 'in' ? e.amount : -e.amount), 0);
  }, [sortedAll, startDate, accountFilter, matchesPartyAndSub]);

  // Filter entries in the period
  const periodEntries = useMemo(() => {
    return sortedAll.filter(e => {
      if (startDate && e.date < startDate) return false;
      if (endDate && e.date > endDate) return false;
      if (accountFilter !== 'all' && e.account !== accountFilter) return false;
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      return matchesPartyAndSub(e);
    });
  }, [sortedAll, startDate, endDate, accountFilter, typeFilter, matchesPartyAndSub]);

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
    const headers = ['Date', 'Party / Purpose', 'Sub-Account', 'Account', 'Type', 'Amount (INR)', 'Note'];
    const rows = periodEntries.map(e => [
      formatDDMMYYYY(e.date),
      `"${(e.party || '').replace(/"/g, '""')}"`,
      `"${(e.subAccount || '').replace(/"/g, '""')}"`,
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
    const subTag =
      subAccountFilter !== 'all'
        ? `_${(subAccountFilter === '__direct__' ? 'Direct' : subAccountFilter).replace(/\s+/g, '_')}`
        : '';
    const startTag = startDate ? formatDDMMYYYY(startDate) : 'all';
    const endTag = endDate ? formatDDMMYYYY(endDate) : formatDDMMYYYY(today);
    link.setAttribute('download', `RBook_Statement${partyTag}${subTag}_${startTag}_to_${endTag}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // Share statement as an image directly to WhatsApp / Native Share sheet
  async function handleShareImage() {
    if (isSharing) return;
    setIsSharing(true);
    try {
      const res = await shareStatementImage({
        periodLabel: presetLabel,
        partyFilter,
        subAccountFilter,
        accountFilter,
        typeFilter,
        openingBalance,
        totalIn,
        totalOut,
        netPeriod,
        closingBalance,
        periodEntries,
      });

      if (res.success) {
        setShareSuccess(res.method === 'share' ? 'Shared' : 'Saved');
        setTimeout(() => setShareSuccess(null), 2500);
      }
    } catch (err) {
      console.error('Error sharing statement image:', err);
    } finally {
      setIsSharing(false);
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
        </div>

        {/* Share & Download buttons */}
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            onClick={handleShareImage}
            disabled={isSharing}
            title="Share Statement Image to WhatsApp"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '7px 11px',
              borderRadius: 10,
              background: shareSuccess ? 'rgba(34,197,94,0.1)' : 'var(--card)',
              border: `1px solid ${shareSuccess ? 'var(--green)' : 'var(--line)'}`,
              color: shareSuccess ? 'var(--green)' : 'var(--ink)',
              fontSize: '.75rem',
              fontWeight: 600,
              cursor: isSharing ? 'wait' : 'pointer',
              boxShadow: 'var(--shadow-sm)',
              opacity: isSharing ? 0.7 : 1,
            }}
          >
            {isSharing ? (
              <span>Creating...</span>
            ) : shareSuccess ? (
              <>
                <Check size={14} color="var(--green)" />
                <span>{shareSuccess}</span>
              </>
            ) : (
              <>
                <Share2 size={14} color="var(--accent)" />
                <span>Share Image</span>
              </>
            )}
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

      {/* Mobile-Friendly Quick Filter Chips Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          overflowX: 'auto',
          paddingBottom: 4,
          marginBottom: 12,
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {/* Main Filter Button */}
        <button
          type="button"
          onClick={() => setFilterSheetOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '7px 11px',
            borderRadius: 20,
            background: activeFilterCount > 0 ? 'var(--accent)' : 'var(--card)',
            color: activeFilterCount > 0 ? '#ffffff' : 'var(--ink)',
            border: `1.5px solid ${activeFilterCount > 0 ? 'var(--accent)' : 'var(--line)'}`,
            fontSize: '.78rem',
            fontWeight: 700,
            cursor: 'pointer',
            flexShrink: 0,
            boxShadow: activeFilterCount > 0 ? '0 2px 8px rgba(30,58,138,0.25)' : 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <SlidersHorizontal size={13} />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span
              style={{
                background: '#ffffff',
                color: 'var(--accent)',
                borderRadius: '50%',
                width: 17,
                height: 17,
                fontSize: '.68rem',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 800,
              }}
            >
              {activeFilterCount}
            </span>
          )}
        </button>

        {/* Date Filter Pill */}
        <button
          type="button"
          onClick={() => setFilterSheetOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '7px 11px',
            borderRadius: 20,
            background: preset !== 'this_month' ? 'rgba(30,58,138,0.08)' : 'var(--card)',
            color: preset !== 'this_month' ? 'var(--accent)' : 'var(--ink)',
            border: `1.5px solid ${preset !== 'this_month' ? 'var(--accent)' : 'var(--line)'}`,
            fontSize: '.78rem',
            fontWeight: 600,
            cursor: 'pointer',
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          <Calendar size={13} />
          <span>{presetLabel}</span>
          <ChevronDown size={13} style={{ opacity: 0.6 }} />
        </button>

        {/* Party Filter Pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '7px 11px',
            borderRadius: 20,
            background: partyFilter !== 'all' ? 'rgba(30,58,138,0.08)' : 'var(--card)',
            color: partyFilter !== 'all' ? 'var(--accent)' : 'var(--ink)',
            border: `1.5px solid ${partyFilter !== 'all' ? 'var(--accent)' : 'var(--line)'}`,
            fontSize: '.78rem',
            fontWeight: 600,
            cursor: 'pointer',
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
          onClick={() => setFilterSheetOpen(true)}
        >
          <User size={13} />
          <span>{partyFilter === 'all' ? 'All Parties' : partyFilter}</span>
          {partyFilter !== 'all' ? (
            <span
              onClick={e => {
                e.stopPropagation();
                handlePartyFilterChange('all');
              }}
              style={{
                marginLeft: 2,
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              <X size={13} />
            </span>
          ) : (
            <ChevronDown size={13} style={{ opacity: 0.6 }} />
          )}
        </div>

        {/* Sub-Account Filter Pill (shown when selected Party has sub-accounts) */}
        {selectedPartySummary && selectedPartySummary.subAccounts.length > 0 && (
          <button
            type="button"
            onClick={() => setFilterSheetOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '7px 11px',
              borderRadius: 20,
              background: subAccountFilter !== 'all' ? 'rgba(30,58,138,0.08)' : 'var(--card)',
              color: subAccountFilter !== 'all' ? 'var(--accent)' : 'var(--ink)',
              border: `1.5px solid ${subAccountFilter !== 'all' ? 'var(--accent)' : 'var(--line)'}`,
              fontSize: '.78rem',
              fontWeight: 600,
              cursor: 'pointer',
              flexShrink: 0,
              whiteSpace: 'nowrap',
            }}
          >
            <span>
              {subAccountFilter === 'all'
                ? 'All Sub-Accounts'
                : subAccountFilter === '__direct__'
                ? 'Direct Only'
                : subAccountFilter}
            </span>
            <ChevronDown size={13} style={{ opacity: 0.6 }} />
          </button>
        )}

        {/* Account Filter Pill (Tap to cycle: All -> Cash -> Bank -> All) */}
        <button
          type="button"
          onClick={() => {
            setAccountFilter(curr =>
              curr === 'all' ? 'Cash' : curr === 'Cash' ? 'Bank' : 'all'
            );
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '7px 11px',
            borderRadius: 20,
            background: accountFilter !== 'all' ? 'rgba(30,58,138,0.08)' : 'var(--card)',
            color: accountFilter !== 'all' ? 'var(--accent)' : 'var(--ink)',
            border: `1.5px solid ${accountFilter !== 'all' ? 'var(--accent)' : 'var(--line)'}`,
            fontSize: '.78rem',
            fontWeight: 600,
            cursor: 'pointer',
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          <span>
            {accountFilter === 'all'
              ? 'All Accounts'
              : accountFilter === 'Cash'
              ? '💵 Cash'
              : '🏦 Bank'}
          </span>
        </button>

        {/* Type Filter Pill (Tap to cycle: All -> IN -> OUT -> All) */}
        <button
          type="button"
          onClick={() => {
            setTypeFilter(curr =>
              curr === 'all' ? 'in' : curr === 'in' ? 'out' : 'all'
            );
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '7px 11px',
            borderRadius: 20,
            background:
              typeFilter === 'in'
                ? 'rgba(34,197,94,0.1)'
                : typeFilter === 'out'
                ? 'rgba(239,68,68,0.1)'
                : 'var(--card)',
            color:
              typeFilter === 'in'
                ? 'var(--green)'
                : typeFilter === 'out'
                ? 'var(--red)'
                : 'var(--ink)',
            border: `1.5px solid ${
              typeFilter === 'in'
                ? 'var(--green)'
                : typeFilter === 'out'
                ? 'var(--red)'
                : 'var(--line)'
            }`,
            fontSize: '.78rem',
            fontWeight: 600,
            cursor: 'pointer',
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          {typeFilter !== 'all' && (
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: typeFilter === 'in' ? 'var(--green)' : 'var(--red)',
                display: 'inline-block',
              }}
            />
          )}
          <span>
            {typeFilter === 'all'
              ? 'All Types'
              : typeFilter === 'in'
              ? 'Cash IN'
              : 'Cash OUT'}
          </span>
        </button>

        {/* Reset Filter Button */}
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={handleResetFilters}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '7px 10px',
              borderRadius: 20,
              background: 'transparent',
              color: 'var(--red)',
              border: '1px solid rgba(239,68,68,0.3)',
              fontSize: '.75rem',
              fontWeight: 600,
              cursor: 'pointer',
              flexShrink: 0,
              whiteSpace: 'nowrap',
            }}
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>
        )}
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, fontSize: '.9rem' }}>{e.party}</span>
                    {e.subAccount && (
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
                        {e.subAccount}
                      </span>
                    )}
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

      {/* Comprehensive Mobile Filter Bottom Sheet */}
      <Sheet open={filterSheetOpen} onClose={() => setFilterSheetOpen(false)}>
        <GrabHandle />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
            paddingBottom: 10,
            borderBottom: '1px solid var(--line)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <SlidersHorizontal size={18} color="var(--accent)" />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0 }}>Statement Filters</h3>
          </div>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={handleResetFilters}
              style={{
                background: 'none',
                border: 0,
                color: 'var(--red)',
                fontSize: '.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <RotateCcw size={13} />
              <span>Reset All</span>
            </button>
          )}
        </div>

        {/* 1. Date Range Section */}
        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              fontSize: '.78rem',
              fontWeight: 700,
              color: 'var(--mute)',
              marginBottom: 8,
              textTransform: 'uppercase',
              letterSpacing: '.4px',
            }}
          >
            Date Range
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 8 }}>
            {[
              { v: 'this_month', label: 'This Month' },
              { v: 'last_month', label: 'Last Month' },
              { v: 'this_year', label: 'This Year' },
              { v: 'all', label: 'All Time' },
              { v: 'custom', label: 'Custom' },
            ].map(opt => (
              <button
                key={opt.v}
                type="button"
                onClick={() => setPreset(opt.v as DatePreset)}
                style={{
                  padding: '9px 4px',
                  borderRadius: 10,
                  fontSize: '.8rem',
                  fontWeight: 600,
                  textAlign: 'center',
                  background: preset === opt.v ? 'var(--accent)' : 'var(--bg)',
                  color: preset === opt.v ? '#ffffff' : 'var(--ink)',
                  border: `1.5px solid ${preset === opt.v ? 'var(--accent)' : 'var(--line)'}`,
                  cursor: 'pointer',
                  transition: 'all .15s',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div
              style={{
                display: 'flex',
                gap: 8,
                marginTop: 8,
                background: 'var(--bg)',
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid var(--line)',
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '.72rem', fontWeight: 600, color: 'var(--mute)', marginBottom: 4 }}>
                  From
                </div>
                <input
                  type="date"
                  value={customStart}
                  onChange={e => setCustomStart(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--card)',
                    border: '1.5px solid var(--line)',
                    borderRadius: 10,
                    padding: '8px 10px',
                    fontSize: '.85rem',
                    color: 'var(--ink)',
                  }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '.72rem', fontWeight: 600, color: 'var(--mute)', marginBottom: 4 }}>
                  To
                </div>
                <input
                  type="date"
                  value={customEnd}
                  onChange={e => setCustomEnd(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--card)',
                    border: '1.5px solid var(--line)',
                    borderRadius: 10,
                    padding: '8px 10px',
                    fontSize: '.85rem',
                    color: 'var(--ink)',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* 2. Party Filter Section with Searchable Combobox */}
        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <div
              style={{
                fontSize: '.78rem',
                fontWeight: 700,
                color: 'var(--mute)',
                textTransform: 'uppercase',
                letterSpacing: '.4px',
              }}
            >
              Main Account
            </div>
            {partyFilter !== 'all' && (
              <button
                type="button"
                onClick={() => handlePartyFilterChange('all')}
                style={{
                  background: 'none',
                  border: 0,
                  color: 'var(--accent)',
                  fontSize: '.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Clear (Show All)
              </button>
            )}
          </div>
          <PartyCombobox
            value={partyFilter === 'all' ? '' : partyFilter}
            onChange={val => handlePartyFilterChange(val.trim() ? val : 'all')}
            parties={parties}
            allPartyNames={allPartyNames}
            placeholder="Search Main Account or phone (empty for all)..."
          />

          {/* 2b. Sub-Account Filter Section (shown when selected Main Account has sub-accounts) */}
          {selectedPartySummary && selectedPartySummary.subAccounts.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div
                style={{
                  fontSize: '.72rem',
                  fontWeight: 700,
                  color: 'var(--mute)',
                  marginBottom: 6,
                  textTransform: 'uppercase',
                  letterSpacing: '.4px',
                }}
              >
                Sub-Account
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {[
                  { v: 'all', label: 'All (Combined)' },
                  { v: '__direct__', label: 'Main Account (Direct)' },
                  ...selectedPartySummary.subAccounts.map(sub => ({
                    v: sub.name,
                    label: sub.name,
                  })),
                ].map(opt => {
                  const isActive =
                    subAccountFilter.toLowerCase() === opt.v.toLowerCase();
                  return (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => setSubAccountFilter(opt.v)}
                      style={{
                        padding: '6px 11px',
                        borderRadius: 16,
                        fontSize: '.78rem',
                        fontWeight: 600,
                        background: isActive ? 'var(--accent)' : 'var(--bg)',
                        color: isActive ? '#ffffff' : 'var(--ink)',
                        border: `1.5px solid ${isActive ? 'var(--accent)' : 'var(--line)'}`,
                        cursor: 'pointer',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 3. Account Filter Section */}
        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              fontSize: '.78rem',
              fontWeight: 700,
              color: 'var(--mute)',
              marginBottom: 8,
              textTransform: 'uppercase',
              letterSpacing: '.4px',
            }}
          >
            Payment Account
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {[
              { v: 'all', label: 'All Accounts' },
              { v: 'Cash', label: '💵 Cash Only' },
              { v: 'Bank', label: '🏦 Bank Only' },
            ].map(opt => (
              <button
                key={opt.v}
                type="button"
                onClick={() => setAccountFilter(opt.v as AccountFilter)}
                style={{
                  padding: '10px 4px',
                  borderRadius: 12,
                  fontSize: '.82rem',
                  fontWeight: 600,
                  textAlign: 'center',
                  background: accountFilter === opt.v ? 'var(--accent)' : 'var(--bg)',
                  color: accountFilter === opt.v ? '#ffffff' : 'var(--ink)',
                  border: `1.5px solid ${accountFilter === opt.v ? 'var(--accent)' : 'var(--line)'}`,
                  cursor: 'pointer',
                  transition: 'all .15s',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4. Type Filter Section */}
        <div style={{ marginBottom: 20 }}>
          <div
            style={{
              fontSize: '.78rem',
              fontWeight: 700,
              color: 'var(--mute)',
              marginBottom: 8,
              textTransform: 'uppercase',
              letterSpacing: '.4px',
            }}
          >
            Transaction Type
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {[
              { v: 'all', label: 'All Types', dot: null },
              { v: 'in', label: 'Cash IN', dot: 'var(--green)' },
              { v: 'out', label: 'Cash OUT', dot: 'var(--red)' },
            ].map(opt => (
              <button
                key={opt.v}
                type="button"
                onClick={() => setTypeFilter(opt.v as TypeFilter)}
                style={{
                  padding: '10px 4px',
                  borderRadius: 12,
                  fontSize: '.82rem',
                  fontWeight: 600,
                  textAlign: 'center',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  background:
                    typeFilter === opt.v
                      ? opt.v === 'in'
                        ? 'var(--green)'
                        : opt.v === 'out'
                        ? 'var(--red)'
                        : 'var(--accent)'
                      : 'var(--bg)',
                  color: typeFilter === opt.v ? '#ffffff' : 'var(--ink)',
                  border: `1.5px solid ${
                    typeFilter === opt.v
                      ? opt.v === 'in'
                        ? 'var(--green)'
                        : opt.v === 'out'
                        ? 'var(--red)'
                        : 'var(--accent)'
                      : 'var(--line)'
                  }`,
                  cursor: 'pointer',
                  transition: 'all .15s',
                }}
              >
                {opt.dot && (
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: typeFilter === opt.v ? '#ffffff' : opt.dot,
                      display: 'inline-block',
                    }}
                  />
                )}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Apply Action Button */}
        <PrimaryBtn onClick={() => setFilterSheetOpen(false)}>
          Show {periodEntries.length} {periodEntries.length === 1 ? 'Entry' : 'Entries'}
        </PrimaryBtn>
      </Sheet>
    </div>
  );
}
