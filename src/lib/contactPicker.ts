'use client';

export interface PickedPhoneContact {
  name: string;
  phone: string;
}

type ContactPickerEntry = {
  name?: string[];
  tel?: string[];
};

type ContactPickerNavigator = Navigator & {
  contacts?: {
    select: (
      properties: Array<'name' | 'tel'>,
      options?: { multiple?: boolean }
    ) => Promise<ContactPickerEntry[]>;
  };
};

export function supportsNativeContactPicker(): boolean {
  return typeof navigator !== 'undefined' &&
    typeof (navigator as ContactPickerNavigator).contacts?.select === 'function';
}

export async function pickNativePhoneContact(): Promise<PickedPhoneContact | null> {
  if (!supportsNativeContactPicker()) return null;

  const picker = (navigator as ContactPickerNavigator).contacts;
  const selected = await picker!.select(['name', 'tel'], { multiple: false });
  const contact = selected[0];
  if (!contact) return null;

  return {
    name: contact.name?.[0]?.trim() || '',
    phone: contact.tel?.[0]?.trim() || '',
  };
}

export async function readVCardContact(file: File): Promise<PickedPhoneContact> {
  const source = (await file.text()).replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const card = source.match(/BEGIN:VCARD[\s\S]*?END:VCARD/i)?.[0];
  if (!card) throw new Error('This file does not contain a valid contact.');

  const lines = card.split(/\r?\n/);
  let name = '';
  let phone = '';

  for (const line of lines) {
    const separator = line.indexOf(':');
    if (separator < 0) continue;
    const key = line.slice(0, separator).split(';')[0].toUpperCase();
    const value = line.slice(separator + 1).trim();
    if (!name && (key === 'FN' || key === 'ORG')) {
      name = value.replace(/\\[nN]/g, ' ').replace(/\\,/g, ',').replace(/\\;/g, ';').trim();
    }
    if (!phone && key === 'TEL') {
      phone = value.replace(/[\s().-]/g, '').trim();
    }
  }

  if (!name && !phone) throw new Error('No name or phone number was found in this contact.');
  return { name, phone };
}
