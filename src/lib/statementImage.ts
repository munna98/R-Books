import { formatDDMMYYYY, inr } from './store';
import type { Entry } from './types';

export interface StatementImageParams {
  periodLabel: string;
  partyFilter: string;
  subAccountFilter?: string;
  accountFilter: string;
  typeFilter: string;
  openingBalance: number;
  totalIn: number;
  totalOut: number;
  netPeriod: number;
  closingBalance: number;
  periodEntries: Entry[];
}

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

export function generateStatementCanvas(params: StatementImageParams): HTMLCanvasElement {
  const {
    periodLabel,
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
  } = params;

  // Max entries to render on image to prevent mobile browser memory crash
  const maxEntries = 65;
  const entriesToRender = periodEntries.slice(0, maxEntries);
  const remainingCount = periodEntries.length - entriesToRender.length;

  const width = 720;
  const padding = 28;
  const contentWidth = width - padding * 2;

  // Layout heights
  const headerHeight = 145;
  const summaryHeight = 120;
  const tableHeaderHeight = 36;
  const rowHeight = 44;
  const tableBodyHeight =
    entriesToRender.length > 0 ? entriesToRender.length * rowHeight : 56;
  const overflowNoticeHeight = remainingCount > 0 ? 32 : 0;
  const footerHeight = 60;

  const totalHeight =
    padding +
    headerHeight +
    summaryHeight +
    20 + // gap
    tableHeaderHeight +
    tableBodyHeight +
    overflowNoticeHeight +
    footerHeight +
    padding;

  // High-DPI 2x scale for sharp Retina/iPhone display
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = totalHeight * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = '#F8FAFC'; // slate-50
  ctx.fillRect(0, 0, width, totalHeight);

  // Main Card Container with subtle border
  drawRoundRect(ctx, padding - 10, padding - 10, contentWidth + 20, totalHeight - (padding * 2) + 20, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  let curY = padding;

  // --- HEADER SECTION ---
  // Brand Pill
  drawRoundRect(ctx, padding, curY, 88, 26, 6);
  ctx.fillStyle = '#1E3A8A'; // Deep Navy
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('R-BOOKS', padding + 44, curY + 17);

  // Title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A'; // Slate-900
  ctx.font = '800 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('Financial Statement', padding + 100, curY + 20);

  // Date Tag (top right)
  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 12px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Generated: ${formatDDMMYYYY(new Date())}`, padding + contentWidth, curY + 18);

  curY += 38;

  // Subtitle / Filters Info Bar
  drawRoundRect(ctx, padding, curY, contentWidth, 54, 10);
  ctx.fillStyle = '#F1F5F9';
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '600 12px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Period: `, padding + 14, curY + 22);
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 12px system-ui, -apple-system, sans-serif';
  ctx.fillText(periodLabel, padding + 60, curY + 22);

  const filtersArr: string[] = [];
  if (partyFilter !== 'all') filtersArr.push(`Main: ${partyFilter}`);
  if (partyFilter !== 'all' && subAccountFilter && subAccountFilter !== 'all') {
    filtersArr.push(
      `Sub: ${subAccountFilter === '__direct__' ? 'Main Account (Direct)' : subAccountFilter}`
    );
  }
  if (accountFilter !== 'all') filtersArr.push(`Account: ${accountFilter}`);
  if (typeFilter !== 'all') filtersArr.push(`Type: ${typeFilter.toUpperCase()}`);
  const filterDesc = filtersArr.length > 0 ? filtersArr.join('  •  ') : 'All Main Accounts  •  All Payment Accounts';

  ctx.fillStyle = '#64748B';
  ctx.font = '500 12px system-ui, -apple-system, sans-serif';
  ctx.fillText(filterDesc, padding + 14, curY + 41);

  curY += 70;

  // --- SUMMARY STATS CARDS ---
  const cardGap = 8;
  const numCards = 4;
  const cardWidth = (contentWidth - cardGap * (numCards - 1)) / numCards;
  const cardHeight = 74;

  const stats = [
    {
      label: 'OPENING',
      value: (openingBalance < 0 ? '-' : '') + inr(openingBalance),
      color: '#475569',
      bg: '#F8FAFC',
      border: '#E2E8F0',
    },
    {
      label: 'CASH IN (+)',
      value: inr(totalIn),
      color: '#16A34A',
      bg: '#F0FDF4',
      border: '#BBF7D0',
    },
    {
      label: 'CASH OUT (-)',
      value: inr(totalOut),
      color: '#DC2626',
      bg: '#FEF2F2',
      border: '#FECACA',
    },
    {
      label: 'CLOSING',
      value: (closingBalance < 0 ? '-' : '') + inr(closingBalance),
      color: '#1E3A8A',
      bg: '#EFF6FF',
      border: '#BFDBFE',
    },
  ];

  stats.forEach((st, idx) => {
    const cardX = padding + idx * (cardWidth + cardGap);
    drawRoundRect(ctx, cardX, curY, cardWidth, cardHeight, 10);
    ctx.fillStyle = st.bg;
    ctx.fill();
    ctx.strokeStyle = st.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Stat Label
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = '700 10px system-ui, -apple-system, sans-serif';
    ctx.fillText(st.label, cardX + cardWidth / 2, curY + 22);

    // Stat Value
    ctx.fillStyle = st.color;
    ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
    ctx.fillText(st.value, cardX + cardWidth / 2, curY + 48);
  });

  curY += cardHeight + 12;

  // Net Cashflow Bar
  drawRoundRect(ctx, padding, curY, contentWidth, 26, 6);
  ctx.fillStyle = netPeriod >= 0 ? '#F0FDF4' : '#FEF2F2';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = '600 11px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = netPeriod >= 0 ? '#15803D' : '#B91C1C';
  ctx.fillText(
    `Net Period Cashflow: ${netPeriod >= 0 ? '+' : '-'}${inr(netPeriod)}   (${periodEntries.length} total transaction${periodEntries.length === 1 ? '' : 's'})`,
    padding + contentWidth / 2,
    curY + 17
  );

  curY += 38;

  // --- TRANSACTIONS TABLE HEADER ---
  drawRoundRect(ctx, padding, curY, contentWidth, tableHeaderHeight, 8);
  ctx.fillStyle = '#0F172A'; // Dark Header
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 11px system-ui, -apple-system, sans-serif';

  // Columns: Date (100px), Description (330px), Account (80px), Amount (130px)
  const colDateX = padding + 14;
  const colDescX = padding + 115;
  const colAccX = padding + 440;
  const colAmtX = padding + contentWidth - 14;

  ctx.textAlign = 'left';
  ctx.fillText('DATE', colDateX, curY + 22);
  ctx.fillText('PARTY / PURPOSE', colDescX, curY + 22);
  ctx.fillText('ACCOUNT', colAccX, curY + 22);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', colAmtX, curY + 22);

  curY += tableHeaderHeight;

  // --- TRANSACTIONS ROWS ---
  if (entriesToRender.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('No transactions recorded in this period.', padding + contentWidth / 2, curY + 34);
    curY += 56;
  } else {
    entriesToRender.forEach((entry, i) => {
      const isAlt = i % 2 === 1;
      if (isAlt) {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(padding, curY, contentWidth, rowHeight);
      }

      // Thin bottom border
      ctx.strokeStyle = '#F1F5F9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padding, curY + rowHeight);
      ctx.lineTo(padding + contentWidth, curY + rowHeight);
      ctx.stroke();

      const midRowY = curY + rowHeight / 2;

      // 1. Date
      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748B';
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      ctx.fillText(formatDDMMYYYY(entry.date), colDateX, midRowY + 4);

      // 2. Party, Sub-Account & Note
      const baseParty = entry.party || 'General / Unnamed';
      const partyText = entry.subAccount ? `${baseParty} • ${entry.subAccount}` : baseParty;
      ctx.fillStyle = '#0F172A';
      ctx.font = '600 12px system-ui, -apple-system, sans-serif';

      if (entry.note) {
        const fullDesc = `${partyText} (${entry.note})`;
        ctx.fillText(truncateText(ctx, fullDesc, 310), colDescX, midRowY + 4);
      } else {
        ctx.fillText(truncateText(ctx, partyText, 310), colDescX, midRowY + 4);
      }

      // 3. Account Badge
      drawRoundRect(ctx, colAccX, midRowY - 10, 52, 20, 4);
      ctx.fillStyle = entry.account === 'Bank' ? '#EFF6FF' : '#F1F5F9';
      ctx.fill();
      ctx.fillStyle = entry.account === 'Bank' ? '#1D4ED8' : '#475569';
      ctx.font = '600 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(entry.account, colAccX + 26, midRowY + 4);

      // 4. Amount (+ or -)
      ctx.textAlign = 'right';
      ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
      if (entry.type === 'in') {
        ctx.fillStyle = '#16A34A';
        ctx.fillText(`+${inr(entry.amount)}`, colAmtX, midRowY + 4);
      } else {
        ctx.fillStyle = '#DC2626';
        ctx.fillText(`-${inr(entry.amount)}`, colAmtX, midRowY + 4);
      }

      curY += rowHeight;
    });
  }

  // Overflow notice if entries were truncated
  if (remainingCount > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = 'italic 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `+ ${remainingCount} more transaction${remainingCount === 1 ? '' : 's'} recorded. Export CSV for the full archive.`,
      padding + contentWidth / 2,
      curY + 20
    );
    curY += overflowNoticeHeight;
  }

  // --- FOOTER ---
  curY += 16;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding, curY);
  ctx.lineTo(padding + contentWidth, curY);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 11px system-ui, -apple-system, sans-serif';
  ctx.fillText('Generated via R-Books Financial Management', padding, curY + 22);

  ctx.textAlign = 'right';
  ctx.fillText(`Verified Passbook Statement`, padding + contentWidth, curY + 22);

  return canvas;
}

/**
 * Share the generated statement as a PNG image directly to WhatsApp/native share sheet.
 * Falls back to clipboard copy and image download when Web Share API with files is not available.
 */
export async function shareStatementImage(params: StatementImageParams): Promise<{
  success: boolean;
  method: 'share' | 'download' | 'clipboard';
}> {
  const canvas = generateStatementCanvas(params);

  const blob: Blob | null = await new Promise(resolve => {
    canvas.toBlob(resolve, 'image/png');
  });

  if (!blob) {
    throw new Error('Failed to create statement image');
  }

  const cleanPeriod = params.periodLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `RBook_Statement_${cleanPeriod}.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  // 1. Try Mobile Web Share API with image file (Native iOS / Android share sheet -> WhatsApp)
  if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'R-Books Financial Statement',
        text: `Financial Statement - ${params.periodLabel}`,
      });
      return { success: true, method: 'share' };
    } catch (err: unknown) {
      // User cancelled share sheet or share failed
      if ((err as Error)?.name === 'AbortError') {
        return { success: false, method: 'share' };
      }
    }
  }

  // 2. Fallback: Copy image to clipboard for quick paste into WhatsApp Web / desktop
  let clipboardCopied = false;
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof ClipboardItem !== 'undefined') {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      clipboardCopied = true;
    } catch {
      // Clipboard write image may be blocked in some desktop environments
    }
  }

  // 3. Fallback: Trigger download of PNG image
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);

  return { success: true, method: clipboardCopied ? 'clipboard' : 'download' };
}
