'use client';

import { useState } from 'react';
import { Plus, ChevronRight, Phone, Check } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { r2, inr } from '@/lib/store';
import { Card, ListRow, Seg } from '@/components/ui';
import CategoryIcon from '@/components/CategoryIcon';

type MTab = 'cats' | 'people';
type CatTab = 'in' | 'out';

export default function ManageView({
  openSheet,
}: {
  openSheet: (kind: 'cat' | 'person', id?: string) => void;
}) {
  const { state, peopleList } = useKhata();
  const [mTab, setMTab] = useState<MTab>('cats');
  const [catTab, setCatTab] = useState<CatTab>('in');

  const cats = state.cats[catTab];
  const ppl = peopleList;

  return (
    <div style={{ padding: '16px 16px 0' }}>
      <h2 style={{ margin: '8px 0 4px', fontWeight: 800, fontSize: '1.4rem' }}>Manage</h2>
      <div style={{ color: 'var(--mute)', fontSize: '.85rem', marginBottom: 14 }}>
        Categories and people used across the app
      </div>

      <Seg
        value={mTab}
        onChange={setMTab}
        options={[
          { v: 'cats', label: 'Categories' },
          { v: 'people', label: 'People' },
        ]}
      />

      {mTab === 'cats' ? (
        <>
          <div style={{ display: 'flex', gap: 8, margin: '12px 0 10px', overflowX: 'auto', scrollbarWidth: 'none' }}>
            {(['in', 'out'] as CatTab[]).map(v => (
              <button
                key={v}
                onClick={() => setCatTab(v)}
                style={{
                  flexShrink: 0, padding: '8px 16px', borderRadius: 20,
                  fontWeight: 500, fontSize: '.88rem',
                  border: `1.5px solid ${catTab === v ? 'var(--accent)' : 'transparent'}`,
                  background: catTab === v ? 'var(--card)' : 'var(--bg)',
                  color: catTab === v ? 'var(--accent)' : 'var(--ink)',
                }}
              >
                {v === 'in' ? 'Income' : 'Expense'} · {Object.keys(cats).length}
              </button>
            ))}
          </div>

          <button
            onClick={() => openSheet('cat')}
            style={{
              width: '100%', padding: 14,
              border: '1.5px dashed var(--line)', borderRadius: 'var(--radius-md)',
              color: 'var(--accent)', fontWeight: 600, marginBottom: 10,
              background: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <Plus size={16} strokeWidth={2.4} />
            <span>New {catTab === 'in' ? 'income' : 'expense'} category</span>
          </button>

          {Object.keys(cats).length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--mute)', padding: '32px 0' }}>
              No {catTab === 'in' ? 'income' : 'expense'} categories yet.
              <div style={{ fontSize: '.85rem', marginTop: 4 }}>Tap above to create one.</div>
            </div>
          ) : (
            <Card>
              {Object.keys(cats).map((c, i) => {
                const n = state.tx.filter(t => t.k === catTab && t.c === c).length;
                return (
                  <ListRow
                    key={c}
                    icon={<CategoryIcon name={c} icon={cats[c]} size={20} />}
                    title={c}
                    sub={`${n} ${n === 1 ? 'entry' : 'entries'}`}
                    style={{ borderBottom: i < Object.keys(cats).length - 1 ? '1px solid var(--line)' : 'none' }}
                    onClick={() => openSheet('cat', c)}
                    right={<ChevronRight size={18} color="var(--mute)" />}
                  />
                );
              })}
            </Card>
          )}
        </>
      ) : (
        <>
          <button
            onClick={() => openSheet('person')}
            style={{
              width: '100%', padding: 14,
              border: '1.5px dashed var(--line)', borderRadius: 'var(--radius-md)',
              color: 'var(--accent)', fontWeight: 600, margin: '12px 0 10px',
              background: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <Plus size={16} strokeWidth={2.4} />
            <span>New person</span>
          </button>

          {ppl.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--mute)', padding: '32px 0' }}>
              No people yet. Add someone you lend to or borrow from.
            </div>
          ) : (
            <Card>
              {ppl.map((p, i) => {
                const n = r2(p.net);
                const settled = Math.abs(n) < 0.005;
                const hue = [...p.name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
                const st = !p.items.length
                  ? 'No entries'
                  : settled
                  ? 'Settled ✓'
                  : n > 0
                  ? 'owes you ' + inr(n)
                  : 'you owe ' + inr(-n);
                return (
                  <ListRow
                    key={p.key}
                    icon={
                      <span
                        style={{
                          width: 42, height: 42, borderRadius: '50%',
                          background: `hsl(${hue} 55% 50% / .2)`,
                          display: 'grid', placeItems: 'center',
                          fontWeight: 700, color: `hsl(${hue} 55% 38%)`, fontSize: '1rem',
                        }}
                      >
                        {p.name[0].toUpperCase()}
                      </span>
                    }
                    title={p.name}
                    sub={
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {p.phone && (
                          <>
                            <Phone size={11} /> {p.phone} ·{' '}
                          </>
                        )}
                        {settled && <Check size={12} strokeWidth={2.5} color="var(--green)" />}
                        <span>{st}</span>
                      </span>
                    }
                    style={{ borderBottom: i < ppl.length - 1 ? '1px solid var(--line)' : 'none' }}
                    onClick={() => openSheet('person', p.key)}
                    right={<ChevronRight size={18} color="var(--mute)" />}
                  />
                );
              })}
            </Card>
          )}
        </>
      )}
    </div>
  );
}
