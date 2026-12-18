import { formatDDMMYYYY, getEntryKindLabel, inr } from './store';
import type { Entry } from './types';

export interface StatementImageParams {
  periodLabel: string;
  categoriesFilter: string[];
  partyFilter: string;
  accountFilter: string;
  typeFilter: string;
  kindFilter?: 'all' | 'regular' | 'debt';
  receiptFilter?: 'all' | 'with' | 'without';
  searchQuery?: string;
  minAmount?: string;
  maxAmount?: string;
  hasLedgerBalance?: boolean;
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
    categoriesFilter,
    partyFilter,
    accountFilter,
    typeFilter,
    kindFilter = 'all',
    receiptFilter = 'all',
    searchQuery = '',
    minAmount = '',
    maxAmount = '',
    hasLedgerBalance = true,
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
    20 +
    tableHeaderHeight +
    tableBodyHeight +
    overflowNoticeHeight +
    footerHeight +
    padding;

  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = totalHeight * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, totalHeight);

  // Main Card Container
  drawRoundRect(ctx, padding - 10, padding - 10, contentWidth + 20, totalHeight - (padding * 2) + 20, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  let curY = padding;

  // --- HEADER SECTION ---
  drawRoundRect(ctx, padding, curY, 88, 26, 6);
  ctx.fillStyle = '#1E3A8A';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('R-BOOKS', padding + 44, curY + 17);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('Financial Statement', padding + 100, curY + 20);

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
  if (categoriesFilter.length > 0) {
    filtersArr.push(
      categoriesFilter.length === 1
        ? `Group: ${categoriesFilter[0]}`
        : `Groups: ${categoriesFilter.join(', ')}`
    );
  }
  if (partyFilter !== 'all') filtersArr.push(`Account: ${partyFilter}`);
  if (accountFilter !== 'all') filtersArr.push(`Mode: ${accountFilter}`);
  if (typeFilter !== 'all') filtersArr.push(`Type: ${typeFilter.toUpperCase()}`);
  if (kindFilter === 'regular') filtersArr.push('Purpose: Income & Expense');
  if (kindFilter === 'debt') filtersArr.push('Purpose: Loans & Debt');
  if (receiptFilter === 'with') filtersArr.push('Receipts: Attached');
  if (receiptFilter === 'without') filtersArr.push('Receipts: Missing');
  if (minAmount.trim() || maxAmount.trim()) {
    const minTxt = minAmount.trim() ? `₹${minAmount.trim()}` : '₹0';
    const maxTxt = maxAmount.trim() ? `₹${maxAmount.trim()}` : 'Any';
    filtersArr.push(`Amount: ${minTxt}–${maxTxt}`);
  }
  if (searchQuery.trim()) filtersArr.push(`Search: "${searchQuery.trim()}"`);
  const filterDesc =
    filtersArr.length > 0
      ? filtersArr.join('  •  ')
      : 'All Groups  •  All Accounts  •  All Payment Modes';

  ctx.fillStyle = '#64748B';
  ctx.font = '500 12px system-ui, -apple-system, sans-serif';
  ctx.fillText(truncateText(ctx, filterDesc, contentWidth - 28), padding + 14, curY + 41);

  curY += 70;

  // --- SUMMARY STATS CARDS ---
  const cardGap = 8;
  const stats = hasLedgerBalance
    ? [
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
      ]
    : [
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
          label: 'FILTERED NET',
          value: (netPeriod < 0 ? '-' : '+') + inr(netPeriod),
          color: netPeriod >= 0 ? '#15803D' : '#B91C1C',
          bg: netPeriod >= 0 ? '#F0FDF4' : '#FEF2F2',
          border: netPeriod >= 0 ? '#BBF7D0' : '#FECACA',
        },
      ];
  const cardWidth = (contentWidth - cardGap * (stats.length - 1)) / stats.length;
  const cardHeight = 74;

  stats.forEach((st, idx) => {
    const cardX = padding + idx * (cardWidth + cardGap);
    drawRoundRect(ctx, cardX, curY, cardWidth, cardHeight, 10);
    ctx.fillStyle = st.bg;
    ctx.fill();
    ctx.strokeStyle = st.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = '700 10px system-ui, -apple-system, sans-serif';
    ctx.fillText(st.label, cardX + cardWidth / 2, curY + 22);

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
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 11px system-ui, -apple-system, sans-serif';

  const colDateX = padding + 14;
  const colDescX = padding + 115;
  const colAccX = padding + 440;
  const colAmtX = padding + contentWidth - 14;

  ctx.textAlign = 'left';
  ctx.fillText('DATE', colDateX, curY + 22);
  ctx.fillText('ACCOUNT / GROUP', colDescX, curY + 22);
  ctx.fillText('MODE', colAccX, curY + 22);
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

      // 2. Party, Purpose, Group & Note
      const baseParty = entry.party || 'Unnamed';
      const kindLabel = getEntryKindLabel(entry.type, entry.kind);
      const partyText = entry.category
        ? `${baseParty} • ${kindLabel} • ${entry.category}`
        : `${baseParty} • ${kindLabel}`;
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

  if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'R-Books Financial Statement',
        text: `Financial Statement - ${params.periodLabel}`,
      });
      return { success: true, method: 'share' };
    } catch (err: unknown) {
      if ((err as Error)?.name === 'AbortError') {
        return { success: false, method: 'share' };
      }
    }
  }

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
