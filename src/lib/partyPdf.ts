import { formatDDMMYYYY, getEntryKindLabel, inr } from './store';
import type { Entry, PartySummary } from './types';

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (truncated.length > 0 && ctx.measureText(truncated + '…').width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return truncated ? truncated + '…' : '';
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

interface JpegPage {
  width: number;
  height: number;
  bytes: Uint8Array;
}

/**
 * Assemble one or more JPEG-encoded canvas pages into a valid A4 PDF-1.4 Blob.
 */
function buildPdfFromJpegPages(pages: JpegPage[]): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  const pushBytes = (arr: Uint8Array) => {
    chunks.push(arr);
    cursor += arr.length;
  };
  const pushStr = (str: string) => {
    pushBytes(encoder.encode(str));
  };

  // PDF header + binary marker
  pushStr('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const pageObjIds = pages.map((_, i) => 3 + i * 3);

  const startObj = (id: number) => {
    offsets[id] = cursor;
    pushStr(`${id} 0 obj\n`);
  };

  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  startObj(2);
  pushStr(
    `<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`
  );

  // A4 dimensions in PDF points (72 dpi)
  const ptW = '595.28';
  const ptH = '841.89';

  pages.forEach((page, i) => {
    const pageId = 3 + i * 3;
    const imgId = 4 + i * 3;
    const contentId = 5 + i * 3;

    startObj(pageId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    startObj(imgId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.bytes.length} >>\nstream\n`
    );
    pushBytes(page.bytes);
    pushStr('\nendstream\nendobj\n');

    const contentStream = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);
    startObj(contentId);
    pushStr(`<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('endstream\nendobj\n');
  });

  const totalObjs = 2 + pages.length * 3;
  const xrefStart = cursor;
  pushStr(`xref\n0 ${totalObjs + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjs; id++) {
    const off = String(offsets[id] || 0).padStart(10, '0');
    pushStr(`${off} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  const blobParts: BlobPart[] = chunks.map(c => {
    const copy = new Uint8Array(c.byteLength);
    copy.set(c);
    return copy.buffer;
  });
  return new Blob(blobParts, { type: 'application/pdf' });
}

function getStatusDescription(party: PartySummary, isOwner: boolean): {
  text: string;
  color: string;
  bg: string;
  border: string;
} {
  const hasAnyDebt = party.debtIn > 0 || party.debtOut > 0;
  const settled = Math.abs(party.debtNet) < 0.005;
  if (settled) {
    return {
      text: hasAnyDebt ? 'Loan Settled' : 'No Loan Due',
      color: '#16A34A',
      bg: '#F0FDF4',
      border: '#BBF7D0',
    };
  }
  if (isOwner) {
    const bizOwes = party.debtNet < 0;
    return {
      text: bizOwes ? `Biz owes you ${inr(-party.debtNet)}` : `You owe biz ${inr(party.debtNet)}`,
      color: bizOwes ? '#16A34A' : '#DC2626',
      bg: bizOwes ? '#F0FDF4' : '#FEF2F2',
      border: bizOwes ? '#BBF7D0' : '#FECACA',
    };
  }
  const owesYou = party.debtNet > 0;
  return {
    text: owesYou ? `Owes you ${inr(party.debtNet)}` : `You owe ${inr(Math.abs(party.debtNet))}`,
    color: owesYou ? '#16A34A' : '#DC2626',
    bg: owesYou ? '#F0FDF4' : '#FEF2F2',
    border: owesYou ? '#BBF7D0' : '#FECACA',
  };
}

function renderPartyPageCanvas(
  party: PartySummary,
  isOwner: boolean,
  entriesSlice: Entry[],
  pageIndex: number,
  totalPages: number
): HTMLCanvasElement {
  // A4 aspect ratio (794 x 1123 logical px at 2x DPI)
  const W = 794;
  const H = 1123;
  const scale = 2;
  const pad = 42;
  const contentW = W - pad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(scale, scale);

  // Clean white page background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  let y = pad;

  // Header brand + date
  drawRoundRect(ctx, pad, y, 30, 30, 7);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('R', pad + 15, y + 20);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
  ctx.fillText('R Books', pad + 40, y + 14);
  ctx.fillStyle = '#64748B';
  ctx.font = '500 11px system-ui, -apple-system, sans-serif';
  ctx.fillText('Account Statement', pad + 40, y + 28);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 11px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Generated: ${formatDDMMYYYY(new Date())}`, W - pad, y + 14);
  ctx.fillText(`Page ${pageIndex + 1} of ${totalPages}`, W - pad, y + 28);

  y += 46;

  // Divider
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(W - pad, y);
  ctx.stroke();

  y += 18;

  if (pageIndex === 0) {
    // Party Banner
    drawRoundRect(ctx, pad, y, contentW, 68, 12);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(truncateText(ctx, party.name, contentW - 210), pad + 16, y + 28);

    const metaParts: string[] = [];
    if (party.groups.length > 0) metaParts.push(`Groups: ${party.groups.join(', ')}`);
    if (party.phone) metaParts.push(`Phone: ${party.phone}`);
    metaParts.push(`${party.count} ${party.count === 1 ? 'entry' : 'entries'}`);
    ctx.fillStyle = '#64748B';
    ctx.font = '500 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(truncateText(ctx, metaParts.join('  •  '), contentW - 210), pad + 16, y + 50);

    const status = getStatusDescription(party, isOwner);
    const badgeW = 180;
    const badgeX = W - pad - badgeW - 14;
    drawRoundRect(ctx, badgeX, y + 17, badgeW, 34, 8);
    ctx.fillStyle = status.bg;
    ctx.fill();
    ctx.strokeStyle = status.border;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = status.color;
    ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(truncateText(ctx, status.text, badgeW - 16), badgeX + badgeW / 2, y + 38);

    y += 84;

    // 3 Summary Cards (Separating Expenses, Income, and Loan Balance)
    const gap = 10;
    const cardW = (contentW - gap * 2) / 3;
    const cards = [
      {
        label: 'EXPENSES PAID',
        val: inr(party.regularOut),
        color: '#DC2626',
        bg: '#FEF2F2',
        border: '#FECACA',
      },
      {
        label: 'INCOME RECEIVED',
        val: inr(party.regularIn),
        color: '#16A34A',
        bg: '#F0FDF4',
        border: '#BBF7D0',
      },
      {
        label: 'LOAN / DEBT BALANCE',
        val: status.text,
        color: status.color,
        bg: '#F8FAFC',
        border: '#E2E8F0',
      },
    ];

    cards.forEach((c, idx) => {
      const cx = pad + idx * (cardW + gap);
      drawRoundRect(ctx, cx, y, cardW, 62, 10);
      ctx.fillStyle = c.bg;
      ctx.fill();
      ctx.strokeStyle = c.border;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#64748B';
      ctx.font = '700 10px system-ui, -apple-system, sans-serif';
      ctx.fillText(c.label, cx + cardW / 2, y + 21);

      ctx.fillStyle = c.color;
      ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
      ctx.fillText(truncateText(ctx, c.val, cardW - 16), cx + cardW / 2, y + 44);
    });

    y += 80;
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${party.name} — Continued`, pad, y + 10);
    y += 26;
  }

  // Table header
  const thH = 34;
  drawRoundRect(ctx, pad, y, contentW, thH, 8);
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  const colDate = pad + 14;
  const colType = pad + 104;
  const colAcc = pad + 210;
  const colNote = pad + 275;
  const colAmt = W - pad - 14;

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 10px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DATE', colDate, y + 21);
  ctx.fillText('PURPOSE', colType, y + 21);
  ctx.fillText('MODE', colAcc, y + 21);
  ctx.fillText('GROUP & NOTE', colNote, y + 21);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', colAmt, y + 21);

  y += thH;

  const rowH = 36;
  if (entriesSlice.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = '500 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('No transactions recorded for this account yet.', W / 2, y + 42);
  } else {
    entriesSlice.forEach((entry, idx) => {
      if (idx % 2 === 1) {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(pad, y, contentW, rowH);
      }
      ctx.strokeStyle = '#F1F5F9';
      ctx.beginPath();
      ctx.moveTo(pad, y + rowH);
      ctx.lineTo(W - pad, y + rowH);
      ctx.stroke();

      const midY = y + rowH / 2 + 4;
      const isIn = entry.type === 'in';
      const kindLabel = getEntryKindLabel(entry.type, entry.kind);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      ctx.fillText(formatDDMMYYYY(entry.date), colDate, midY);

      ctx.fillStyle = isIn ? '#16A34A' : '#DC2626';
      ctx.font = '700 11px system-ui, -apple-system, sans-serif';
      ctx.fillText(truncateText(ctx, kindLabel, 98), colType, midY);

      ctx.fillStyle = '#475569';
      ctx.font = '500 11px system-ui, -apple-system, sans-serif';
      ctx.fillText(entry.account || 'Cash', colAcc, midY);

      const desc = entry.note
        ? `[${entry.category || 'General'}] ${entry.note}`
        : `[${entry.category || 'General'}]`;
      ctx.fillStyle = '#0F172A';
      ctx.font = '500 11px system-ui, -apple-system, sans-serif';
      ctx.fillText(truncateText(ctx, desc, 290), colNote, midY);

      ctx.textAlign = 'right';
      ctx.fillStyle = isIn ? '#16A34A' : '#DC2626';
      ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
      ctx.fillText(`${isIn ? '+' : '-'}${inr(entry.amount)}`, colAmt, midY);

      y += rowH;
    });
  }

  // Footer
  const footerY = H - pad;
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(pad, footerY - 22);
  ctx.lineTo(W - pad, footerY - 22);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 10px system-ui, -apple-system, sans-serif';
  ctx.fillText('Generated by R Books', pad, footerY - 6);
  ctx.textAlign = 'right';
  ctx.fillText(party.name, W - pad, footerY - 6);

  return canvas;
}

export function generatePartyPdfBlob(party: PartySummary, isOwner: boolean): Blob {
  const ordered = [...party.items].sort(
    (a, b) => b.date.localeCompare(a.date) || b.id - a.id
  );

  const firstPageCap = 19;
  const nextPageCap = 24;

  const slices: Entry[][] = [];
  if (ordered.length === 0) {
    slices.push([]);
  } else {
    slices.push(ordered.slice(0, firstPageCap));
    let offset = firstPageCap;
    while (offset < ordered.length) {
      slices.push(ordered.slice(offset, offset + nextPageCap));
      offset += nextPageCap;
    }
  }

  const jpegPages: JpegPage[] = slices.map((slice, idx) => {
    const canvas = renderPartyPageCanvas(party, isOwner, slice, idx, slices.length);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    return {
      width: canvas.width,
      height: canvas.height,
      bytes: dataUrlToUint8Array(dataUrl),
    };
  });

  return buildPdfFromJpegPages(jpegPages);
}

function buildWhatsAppUrl(party: PartySummary, isOwner: boolean): string {
  const status = getStatusDescription(party, isOwner);
  const msg =
    `*R Books Statement — ${party.name}*\n` +
    `Expenses Paid: ${inr(party.regularOut)}\n` +
    `Income Received: ${inr(party.regularIn)}\n` +
    `Loan Balance: ${status.text}\n` +
    `Total Entries: ${party.count}`;

  const encoded = encodeURIComponent(msg);
  const rawPhone = (party.phone || '').trim();
  const digits = rawPhone.replace(/\D/g, '');
  if (rawPhone.startsWith('+') && digits.length >= 10) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  if (digits.length > 10) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export async function sharePartyPdfToWhatsApp(
  party: PartySummary,
  isOwner: boolean
): Promise<{ success: boolean; method: 'share' | 'whatsapp' }> {
  const pdfBlob = generatePartyPdfBlob(party, isOwner);
  const safeName = (party.name || 'Party').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const filename = `RBook_${safeName}_Statement.pdf`;
  const pdfFile = new File([pdfBlob], filename, { type: 'application/pdf' });
  const status = getStatusDescription(party, isOwner);

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [pdfFile] })
  ) {
    try {
      await navigator.share({
        files: [pdfFile],
        title: `${party.name} — R Books Statement`,
        text: `${party.name} • ${status.text}`,
      });
      return { success: true, method: 'share' };
    } catch (err: unknown) {
      if ((err as Error)?.name === 'AbortError') {
        return { success: false, method: 'share' };
      }
    }
  }

  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  const waUrl = buildWhatsAppUrl(party, isOwner);
  window.open(waUrl, '_blank', 'noopener,noreferrer');

  return { success: true, method: 'whatsapp' };
}
