'use client';

import { useEffect, useState } from 'react';
import { useKhata } from '@/context/KhataContext';

import { DangerBtn, GrabHandle, PrimaryBtn, Sheet } from '@/components/ui';
import type { TxKind } from '@/lib/types';

type ManageKind = 'cat' | 'person';

export default function ManageItemSheet({
  open,
  kind = 'cat',
  editId = '',
  onClose,
}: {
  open: boolean;
  kind?: ManageKind;
  editId?: string;
  onClose: () => void;
}) {
  const {
    state,
    addCategory, updateCategory, deleteCategory,
    addPerson, updatePerson, deletePerson,
    peopleList,
  } = useKhata();

  // For cat: which sub-type (in/out)?
  // We'll infer it from editId presence + current catTab passed from parent
  // Simple: check in which tab the category lives
  const catKind: TxKind =
    kind === 'cat' && editId
      ? Object.keys(state.cats.in).includes(editId) ? 'in' : 'out'
      : 'out';

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [arm, setArm] = useState(false);
  const [nameErr, setNameErr] = useState(false);

  const isCat = kind === 'cat';
  const isEdit = !!editId;

  const person = !isCat && isEdit ? peopleList.find(p => p.key === editId) : undefined;
  const entryCount = isCat
    ? state.tx.filter(t => t.k === catKind && t.c === editId).length
    : person?.items.length ?? 0;

  useEffect(() => {
    if (!open) return;
    setArm(false); setNameErr(false);
    if (isCat) {
      setName(isEdit ? editId : '');
    } else {
      setName(isEdit && person ? person.name : '');
      setPhone(isEdit && person ? person.phone : '');
    }
  }, [open, kind, editId]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleSave() {
    if (!name.trim()) { setNameErr(true); return; }
    if (isCat) {
      const keepIcon = isEdit ? (state.cats[catKind][editId] || 'tag') : 'tag';
      if (isEdit) updateCategory(catKind, editId, name.trim(), keepIcon);
      else addCategory(catKind, name.trim(), keepIcon);
    } else {
      const k = name.trim().toLowerCase();
      if (isEdit && person) updatePerson(person.key, { k, name: name.trim(), phone: phone.trim() });
      else addPerson({ k, name: name.trim(), phone: phone.trim() });
    }
    onClose();
  }

  function handleDelete() {
    if (!arm) { setArm(true); return; }
    if (isCat) deleteCategory(catKind, editId);
    else if (person) deletePerson(person.key);
    onClose();
  }

  const canDelete = isEdit && (isCat ? true : entryCount === 0);

  return (
    <Sheet open={open} onClose={onClose}>
      <GrabHandle />
      <h3 style={{ margin: '0 0 14px', fontWeight: 700, fontSize: '1.1rem' }}>
        {isEdit ? 'Edit ' : 'New '}{isCat ? 'category' : 'person'}
      </h3>



      {/* Name field */}
      <input
        value={name}
        onChange={e => { setName(e.target.value); setNameErr(false); }}
        placeholder={isCat ? 'Category name' : "Person's name"}
        style={{
          width: '100%', background: 'var(--bg)',
          border: `1.5px solid ${nameErr ? 'var(--red)' : 'var(--line)'}`,
          borderRadius: 'var(--radius-sm)', padding: '12px 14px',
          color: 'var(--ink)', outline: 'none', marginBottom: 10,
        }}
      />

      {/* Phone (people only) */}
      {!isCat && (
        <input
          value={phone}
          onChange={e => setPhone(e.target.value)}
          inputMode="tel"
          placeholder="Phone (optional)"
          style={{
            width: '100%', background: 'var(--bg)', border: '1.5px solid var(--line)',
            borderRadius: 'var(--radius-sm)', padding: '12px 14px',
            color: 'var(--ink)', outline: 'none', marginBottom: 10,
          }}
        />
      )}

      {/* Info note */}
      {isEdit && entryCount > 0 && (
        <div style={{ color: 'var(--mute)', fontSize: '.82rem', textAlign: 'center', marginBottom: 8 }}>
          {isCat
            ? `${entryCount} entries use this category. Renaming updates them.`
            : `${entryCount} loan entries are linked — can't delete.`}
        </div>
      )}

      <PrimaryBtn onClick={handleSave}>{isEdit ? 'Save changes' : 'Add'}</PrimaryBtn>

      {canDelete && (
        <DangerBtn onClick={handleDelete} style={{ marginTop: 4 }}>
          {arm ? 'Tap again to confirm' : `Delete ${isCat ? 'category' : 'person'}`}
        </DangerBtn>
      )}
    </Sheet>
  );
}
