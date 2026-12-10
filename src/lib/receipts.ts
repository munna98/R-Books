const DB_NAME = 'rbooks-receipts';
const STORE_NAME = 'images';

function openReceiptDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Local receipt storage is unavailable in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local receipt storage.'));
  });
}

export async function saveLocalReceipt(key: string, file: Blob): Promise<void> {
  const db = await openReceiptDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(file, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not save receipt locally.'));
    tx.onabort = () => reject(tx.error || new Error('Receipt save was cancelled.'));
  });
  db.close();
}

export async function getLocalReceipt(key: string): Promise<Blob | null> {
  const db = await openReceiptDb();
  const result = await new Promise<Blob | null>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve((request.result as Blob | undefined) || null);
    request.onerror = () => reject(request.error || new Error('Could not read local receipt.'));
  });
  db.close();
  return result;
}

export async function deleteLocalReceipt(key?: string): Promise<void> {
  if (!key || typeof indexedDB === 'undefined') return;
  const db = await openReceiptDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not remove local receipt.'));
  });
  db.close();
}

export function validateReceiptImage(file: File): string | null {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
  if (!allowed.includes(file.type.toLowerCase())) {
    return 'Choose a JPEG, PNG, WebP or HEIC image. PDFs and other files are not supported.';
  }
  if (file.size > 5 * 1024 * 1024) {
    return 'Receipt images must be 5 MB or smaller.';
  }
  return null;
}

export function createReceiptLocalKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `receipt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function hasEntryReceipt(entry?: {
  receiptPath?: string;
  receiptLocalKey?: string;
} | null): boolean {
  return Boolean(entry?.receiptPath || entry?.receiptLocalKey);
}

export function formatReceiptSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
