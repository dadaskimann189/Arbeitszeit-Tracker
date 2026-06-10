import { jsPDF } from 'jspdf';
import { TimeEntry, InvoiceConfig } from '../types';

// Helper to format a YYYY-MM-DD string into German DD.MM.YYYY format without timezone shifts
export function formatDateGerman(dateStr: string): string {
  if (!dateStr) return '';
  if (!dateStr.includes('-')) return dateStr;
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}.${month}.${year}`;
  }
  return dateStr;
}

// Helper to format currency in German style
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
  }).format(amount);
}

// Helper to format duration in hours or minutes (if under an hour)
export function formatHours(seconds: number): string {
  if (seconds <= 0) {
    return '0 Std.';
  }
  if (seconds < 3600) {
    const minutes = Math.round(seconds / 60);
    if (minutes === 60) {
      return '1,0 Std.';
    }
    return `${minutes} Min.`;
  }
  const hours = seconds / 3600;
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  }).format(hours) + ' Std.';
}

// Helper to calculate total hours and total earned
export function calculateTotals(entries: TimeEntry[]) {
  const totalSeconds = entries.reduce((sum, e) => sum + e.durationSeconds, 0);
  const totalEarnings = entries.reduce((sum, e) => sum + e.earnings, 0);
  return {
    totalHours: totalSeconds / 3600,
    totalEarnings,
  };
}

export function generateInvoicePDF(
  entries: TimeEntry[],
  config: InvoiceConfig
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Page width check (A4: 210mm x 297mm)
  const pageWidth = 210;
  
  // Set default margins
  const marginX = 20;
  let currentY = 20;

  // Primary Theme Color (Elegant Charcoal/Steel Blue)
  const primaryColor = { r: 15, g: 23, b: 42 }; // Slate 900
  const secondaryColor = { r: 100, g: 116, b: 139 }; // Slate 500

  // 1. Top visual accent bar
  doc.setFillColor(primaryColor.r, primaryColor.g, primaryColor.b);
  doc.rect(0, 0, pageWidth, 4, 'F');
  currentY += 10;

  // 2. Sender Info (Top Right)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(secondaryColor.r, secondaryColor.g, secondaryColor.b);
  
  const senderLines = [
    config.myName || 'Mein Name',
    config.myAddress || 'Meine Adresse 1, 12345 Stadt',
    config.myEmail || 'meine.email@beispiel.de'
  ];
  
  senderLines.forEach((line, index) => {
    doc.text(line, pageWidth - marginX, currentY + (index * 4.5), { align: 'right' });
  });

  // 3. Invoice Title (Top Left)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(primaryColor.r, primaryColor.g, primaryColor.b);
  doc.text('RECHNUNG', marginX, currentY + 5);
  currentY += 22;

  // 4. Invoice Metadata Box
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(primaryColor.r, primaryColor.g, primaryColor.b);

  const metaCurrentY = currentY;
  // Left Column of metadata
  doc.text(`Rechnungsnr.:`, marginX, metaCurrentY);
  doc.setFont('helvetica', 'bold');
  doc.text(config.invoiceNumber || 'RE-2026-0001', marginX + 30, metaCurrentY);
  
  doc.setFont('helvetica', 'normal');
  doc.text(`Datum:`, marginX, metaCurrentY + 5);
  doc.setFont('helvetica', 'bold');
  const todayStr = new Date().toLocaleDateString('de-DE');
  doc.text(todayStr, marginX + 30, metaCurrentY + 5);

  doc.setFont('helvetica', 'normal');
  doc.text(`Zeitraum:`, marginX, metaCurrentY + 10);
  doc.setFont('helvetica', 'bold');
  const dateFromFormatted = formatDateGerman(config.dateFrom);
  const dateToFormatted = formatDateGerman(config.dateTo);
  doc.text(`${dateFromFormatted} - ${dateToFormatted}`, marginX + 30, metaCurrentY + 10);

  // 5. Client Address (On Left, below metadata or aligned)
  currentY += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(secondaryColor.r, secondaryColor.g, secondaryColor.b);
  doc.text('RECHNUNGSEMPFÄNGER:', marginX, currentY);
  
  currentY += 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(primaryColor.r, primaryColor.g, primaryColor.b);
  doc.text(config.clientName || 'Name des Chefs / der Firma', marginX, currentY);

  currentY += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  
  const clientAddrLines = config.clientAddress 
    ? config.clientAddress.split('\n') 
    : ['Beispielfirma GmbH', 'Musterstraße 42', '54321 Musterstadt'];
    
  clientAddrLines.forEach((line) => {
    doc.text(line, marginX, currentY);
    currentY += 4.5;
  });

  currentY += 10;

  // 6. Aggregate entries by Description (Thema) as requested by user
  // Group activities
  const groupedTasks: { [key: string]: { seconds: number; earnings: number; rates: Set<number> } } = {};
  
  entries.forEach((entry) => {
    const desc = entry.description.trim() || 'Allgemeine Tätigkeit';
    if (!groupedTasks[desc]) {
      groupedTasks[desc] = { seconds: 0, earnings: 0, rates: new Set() };
    }
    groupedTasks[desc].seconds += entry.durationSeconds;
    groupedTasks[desc].earnings += entry.earnings;
    groupedTasks[desc].rates.add(entry.hourlyRate);
  });

  // Table Setup
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setFillColor(241, 245, 249); // light blue-gray background for table header
  doc.rect(marginX, currentY, pageWidth - (marginX << 1), 8, 'F');
  
  doc.setTextColor(primaryColor.r, primaryColor.g, primaryColor.b);
  doc.text('Beschreibung / Thema', marginX + 3, currentY + 5.5);
  doc.text('Dauer', pageWidth - marginX - 60, currentY + 5.5, { align: 'right' });
  doc.text('Satz', pageWidth - marginX - 35, currentY + 5.5, { align: 'right' });
  doc.text('Betrag', pageWidth - marginX - 3, currentY + 5.5, { align: 'right' });

  currentY += 8;

  // Render Table rows
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  
  Object.keys(groupedTasks).forEach((taskName, idx) => {
    // Alternating row background (very subtle)
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, currentY, pageWidth - (marginX * 2), 8, 'F');
    }
    
    const taskData = groupedTasks[taskName];
    const hrs = taskData.seconds / 3600;
    
    // For rate, if multiple rates were used for the same task, list average or first.
    const rateArray = Array.from(taskData.rates);
    const rateText = rateArray.length === 1 
      ? formatCurrency(rateArray[0]) + '/Std.' 
      : 'Mischsatz';

    doc.setTextColor(primaryColor.r, primaryColor.g, primaryColor.b);
    
    // Left text with boundary check or limit length to avoid overlap
    let truncatedName = taskName;
    if (truncatedName.length > 40) {
      truncatedName = truncatedName.substring(0, 37) + '...';
    }
    doc.text(truncatedName, marginX + 3, currentY + 5.5);
    
    // Columns values
    doc.text(formatHours(taskData.seconds), pageWidth - marginX - 60, currentY + 5.5, { align: 'right' });
    doc.text(rateText, pageWidth - marginX - 35, currentY + 5.5, { align: 'right' });
    doc.text(formatCurrency(taskData.earnings), pageWidth - marginX - 3, currentY + 5.5, { align: 'right' });

    // Draw horizontal separator lines
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.2);
    doc.line(marginX, currentY + 8, pageWidth - marginX, currentY + 8);

    currentY += 8;
  });

  // Calculate totals
  const totalRawSeconds = entries.reduce((s, e) => s + e.durationSeconds, 0);
  const totalHours = totalRawSeconds / 3600;
  const netEarnings = entries.reduce((s, e) => s + e.earnings, 0);
  const taxAmount = (netEarnings * (config.taxRate || 0)) / 100;
  const grossEarnings = netEarnings + taxAmount;

  currentY += 5;

  // 7. Totals Summary Block (On bottom-right)
  const summaryXStart = pageWidth - marginX - 80;
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  
  // Hours row
  doc.text('Gesamte Arbeitszeit:', summaryXStart, currentY);
  doc.setFont('helvetica', 'bold');
  doc.text(formatHours(totalRawSeconds), pageWidth - marginX - 3, currentY, { align: 'right' });
  currentY += 5;

  // Net earnings row
  doc.setFont('helvetica', 'normal');
  doc.text('Zwischensumme (Netto):', summaryXStart, currentY);
  doc.text(formatCurrency(netEarnings), pageWidth - marginX - 3, currentY, { align: 'right' });
  currentY += 5;

  // Tax row (VAT)
  if (config.taxRate && config.taxRate > 0) {
    doc.text(`Umsatzsteuer (${config.taxRate}%):`, summaryXStart, currentY);
    doc.text(formatCurrency(taxAmount), pageWidth - marginX - 3, currentY, { align: 'right' });
    currentY += 5;
  }

  // Draw solid line
  doc.setDrawColor(primaryColor.r, primaryColor.g, primaryColor.b);
  doc.setLineWidth(0.5);
  doc.line(summaryXStart, currentY, pageWidth - marginX, currentY);
  currentY += 5;

  // Grand Total
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Rechnungsbetrag:', summaryXStart, currentY);
  doc.text(formatCurrency(grossEarnings), pageWidth - marginX - 3, currentY, { align: 'right' });

  // 8. Footer (Payment details and thank you at the absolute bottom)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(secondaryColor.r, secondaryColor.g, secondaryColor.b);
  
  const commentY = 270;
  doc.text('Vielen Dank für die angenehme Zusammenarbeit!', pageWidth / 2, commentY, { align: 'center' });
  doc.text('Bitte überweisen Sie den Betrag innerhalb von 14 Tagen auf das angegebene Konto.', pageWidth / 2, commentY + 4, { align: 'center' });

  // Save the PDF file
  const filename = `Rechnung_${config.invoiceNumber || 'RE'}_${config.dateFrom}_bis_${config.dateTo}.pdf`;
  doc.save(filename);
}
