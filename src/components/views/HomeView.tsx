'use client';

import { useState } from 'react';
import {
  Banknote,
  Landmark,
  Search,
  Calendar,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { formatDDMMYYYY, inr, isoDate } from '@/lib/store';
import { Card } from '@/components/ui';
import type { Entry, EntryType } from '@/lib/types';

export default function HomeView({
  openAdd,
  openEdit,
}: {
  openAdd: (type: EntryType, party?: string) => void;
  openEdit: (entry: Entry) => void;
}) {
  const {
    entries,
    totalBalance,
    totalIn,
    totalOut,
    cashBalance,
    bankBalance,
    isBackendConnected,
  } = useKhata();

  const [search, setSearch] = useState('');

  // Filter entries
  const filtered = entries
    .filter(e => {
      if (search) {
        const q = search.toLowerCase();
        return (
          e.party.toLowerCase().includes(q) ||
          (e.note && e.note.toLowerCase().includes(q))
        );
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  // Group filtered entries by date
  const byDay: Record<string, Entry[]> = {};
  filtered.forEach(e => {
    byDay[e.date] = byDay[e.date] || [];
    byDay[e.date].push(e);
  });
  const sortedDays = Object.keys(byDay).sort((a, b) => b.localeCompare(a));

  return (
    <div style={{ padding: '16px 16px 20px' }}>
      {/* Title */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          margin: '4px 4px 14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0 }}>R Book</h2>
          {isBackendConnected && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: '.68rem',
                fontWeight: 600,
                color: '#16a34a',
                background: 'rgba(22, 163, 74, 0.1)',
                padding: '2px 8px',
                borderRadius: 12,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: '#16a34a',
                  display: 'inline-block',
                }}
              />
              Cloud Sync
            </span>
          )}
        </div>
      </div>

      {/* Main Balance Hero Card */}
      <div
        style={{
          background: 'linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%)',
          color: '#ffffff',
          borderRadius: 20,
          padding: '20px 20px 16px',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.25)',
          marginBottom: 14,
        }}
      >
        <div style={{ opacity: 0.8, fontSize: '.8rem', textTransform: 'uppercase', letterSpacing: '.5px' }}>
          Total Business Balance
        </div>
        <div
          className="num"
          style={{
            fontSize: '2.5rem',
            fontWeight: 800,
            letterSpacing: '-0.5px',
            margin: '4px 0 14px',
          }}
        >
          {totalBalance < 0 ? '-' : ''}{inr(totalBalance)}
        </div>

        {/* Breakdown: Cash in hand & Bank */}
        <div style={{ display: 'flex', gap: 10 }}>
          <div
            style={{
              flex: 1,
              background: 'rgba(255,255,255,0.12)',
              borderRadius: 12,
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Banknote size={16} opacity={0.8} />
            <div>
              <div style={{ fontSize: '.7rem', opacity: 0.75 }}>Cash</div>
              <div className="num" style={{ fontWeight: 700, fontSize: '.95rem' }}>
                {cashBalance < 0 ? '-' : ''}{inr(cashBalance)}
              </div>
            </div>
          </div>

          <div
            style={{
              flex: 1,
              background: 'rgba(255,255,255,0.12)',
              borderRadius: 12,
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Landmark size={16} opacity={0.8} />
            <div>
              <div style={{ fontSize: '.7rem', opacity: 0.75 }}>Bank</div>
              <div className="num" style={{ fontWeight: 700, fontSize: '.95rem' }}>
                {bankBalance < 0 ? '-' : ''}{inr(bankBalance)}
              </div>
            </div>
          </div>
        </div>

        {/* In vs Out mini bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255,255,255,0.15)',
            marginTop: 14,
            paddingTop: 10,
            fontSize: '.8rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ color: '#4ade80', fontWeight: 700 }}>● Total IN:</span>
            <span className="num" style={{ fontWeight: 600 }}>{inr(totalIn)}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ color: '#f87171', fontWeight: 700 }}>● Total OUT:</span>
            <span className="num" style={{ fontWeight: 600 }}>{inr(totalOut)}</span>
          </div>
        </div>
      </div>

      {/* Search Input */}
      {entries.length > 5 && (
        <div style={{ position: 'relative', marginBottom: 12 }}>
          <Search size={15} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--mute)' }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search party, reason, or note..."
            style={{
              width: '100%',
              padding: '8px 12px 8px 34px',
              borderRadius: 12,
              background: 'var(--card)',
              border: '1px solid var(--line)',
              fontSize: '.85rem',
              color: 'var(--ink)',
            }}
          />
        </div>
      )}

      {/* The Passbook Chronological Feed */}
      {filtered.length === 0 ? (
        <Card style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--mute)' }}>
          <Calendar size={40} strokeWidth={1.5} style={{ margin: '0 auto 8px', opacity: 0.6 }} />
          <div style={{ fontWeight: 600, fontSize: '.95rem' }}>No transactions recorded yet</div>
          <div style={{ fontSize: '.82rem', marginTop: 4 }}>
            Tap <b>+</b> in the bottom bar to record your first entry.
          </div>
        </Card>
      ) : (
        <div>
          {sortedDays.map(day => {
            const dayEntries = byDay[day];
            const dObj = new Date(day + 'T00:00:00');
            const weekday = dObj.toLocaleDateString('en-IN', { weekday: 'short' });
            const formattedDate = formatDDMMYYYY(day);
            const dayLabel =
              day === isoDate()
                ? `Today • ${formattedDate}`
                : `${formattedDate} (${weekday})`;

            return (
              <div key={day} style={{ marginBottom: 14 }}>
                <div
                  style={{
                    fontSize: '.75rem',
                    fontWeight: 700,
                    color: 'var(--mute)',
                    textTransform: 'uppercase',
                    letterSpacing: '.5px',
                    margin: '0 4px 6px',
                  }}
                >
                  {dayLabel}
                </div>

                <Card>
                  {dayEntries.map((e, idx) => {
                    const isIn = e.type === 'in';
                    const isLast = idx === dayEntries.length - 1;

                    return (
                      <div
                        key={e.id}
                        onClick={() => openEdit(e)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '12px 16px',
                          borderBottom: isLast ? 'none' : '1px solid var(--line)',
                          cursor: 'pointer',
                          transition: 'background .15s',
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontWeight: 600, fontSize: '.92rem' }}>{e.party}</span>
                            <span
                              style={{
                                fontSize: '.68rem',
                                padding: '1px 6px',
                                borderRadius: 8,
                                background: 'var(--bg)',
                                color: 'var(--mute)',
                                border: '1px solid var(--line)',
                              }}
                            >
                              {e.account}
                            </span>
                          </div>
                          {e.note && (
                            <div
                              style={{
                                fontSize: '.78rem',
                                color: 'var(--mute)',
                                marginTop: 2,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {e.note}
                            </div>
                          )}
                        </div>

                        <div style={{ textAlign: 'right', marginLeft: 12 }}>
                          <div
                            className="num"
                            style={{
                              fontWeight: 700,
                              fontSize: '1rem',
                              color: isIn ? 'var(--green)' : 'var(--red)',
                            }}
                          >
                            {isIn ? '+' : '-'}{inr(e.amount)}
                          </div>
                          {e.runningBalance !== undefined && (
                            <div style={{ fontSize: '.7rem', color: 'var(--mute)', marginTop: 1 }}>
                              Bal: {e.runningBalance < 0 ? '-' : ''}{inr(e.runningBalance)}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
