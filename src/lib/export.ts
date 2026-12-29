import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ReportPayload } from '../types';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportReportCsv(report: ReportPayload): void {
  const lines = [
    report.columns.map(escapeCsvCell).join(','),
    ...report.rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${report.type}_report_${report.generatedAt.slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportReportPdf(report: ReportPayload): void {
  const doc = new jsPDF({
    orientation: report.columns.length > 7 ? 'landscape' : 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  // Header band in brand royal purple
  doc.setFillColor(59, 7, 100);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 68, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(report.title, 40, 32);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(226, 212, 245);
  doc.text(
    `Retail Customer Segmentation & Marketing Intelligence Platform  ·  Generated ${new Date(report.generatedAt).toLocaleString()}`,
    40,
    50
  );

  // Meta summary row
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  const metaItems = Object.entries(report.meta)
    .slice(0, 6)
    .map(([k, v]) => `${k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}: ${v}`)
    .join('   |   ');
  if (metaItems) {
    doc.text(metaItems, 40, 90);
  }

  autoTable(doc, {
    startY: metaItems ? 104 : 88,
    head: [report.columns],
    body: report.rows.map((r) => r.map((cell) => String(cell))),
    theme: 'striped',
    headStyles: {
      fillColor: [91, 20, 147],
      textColor: 255,
      fontSize: 8.5,
      fontStyle: 'bold',
      cellPadding: 6,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 41, 59],
      cellPadding: 5,
    },
    alternateRowStyles: {
      fillColor: [246, 244, 252],
    },
    margin: { left: 40, right: 40, bottom: 40 },
  });

  doc.save(`${report.type}_report_${report.generatedAt.slice(0, 10)}.pdf`);
}
