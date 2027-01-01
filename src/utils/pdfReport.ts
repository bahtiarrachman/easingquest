import { jsPDF } from 'jspdf';
import {
  DELIVERABLE_META,
  formatIdr,
  formatUsd,
  STAFF_MAP,
} from '../data/staff';
import { FinalOutputMode, ProjectRecord } from '../types/easing';

const FINAL_OUTPUT_LABELS: Record<FinalOutputMode, string> = {
  laporan_pdf: 'Laporan PDF Terpadu (Gabungan Semua Staf)',
  gambar: 'Gambar & Key Visual (+ Laporan PDF Ringkas)',
  video: 'Video & Animasi (+ Laporan PDF Ringkas)',
  audio: 'Audio & Suara (+ Laporan PDF Ringkas)',
  web_app: 'Situs Web / Web App (+ Laporan PDF Ringkas)',
};

function sanitizePdfText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7/g, '|')
    .replace(/\u2022/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2713|\u2714/g, '[v]')
    .replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF]/g, '');
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [15, 118, 110];
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [15, 118, 110];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function slugifyFilename(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 64) || 'proyek'
  );
}

export interface PdfReportOptions {
  isTrial?: boolean;
  ownerName?: string;
}

export function generateArifPdfReport(
  project: ProjectRecord,
  options?: PdfReportOptions,
): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 18;
  let y = margin;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = margin + 4;
    }
  };

  // Top editorial cover band
  doc.setFillColor(15, 118, 110); // #0f766e teal
  doc.rect(0, 0, pageWidth, 8, 'F');

  doc.setFillColor(247, 243, 234); // warm comic-paper cover card
  doc.rect(margin, 15, contentWidth, 44, 'F');
  doc.setDrawColor(24, 32, 44);
  doc.setLineWidth(0.5);
  doc.rect(margin, 15, contentWidth, 44, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 118, 110);
  doc.text('EASINGQUEST  |  LAPORAN PROYEK TERPADU', margin + 6, 23);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(24, 32, 44);
  const titleLines = doc.splitTextToSize(
    sanitizePdfText(project.brief.title),
    contentWidth - 12,
  );
  doc.text(titleLines.slice(0, 2), margin + 6, 32);

  const subY = 32 + Math.min(2, titleLines.length) * 7.5 + 1.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    sanitizePdfText(
      `Disusun oleh Arif (Supervisor & Orkestrator)  |  Episode ${project.brief.episodeNumber}`,
    ),
    margin + 6,
    Math.min(54, subY),
  );

  y = 66;

  // Metadata summary grid
  const finalMode: FinalOutputMode = project.brief.finalOutputMode || 'laporan_pdf';
  const createdDate = new Date(project.completedAt || project.brief.createdAt);
  const formattedDate = Number.isNaN(createdDate.getTime())
    ? '-'
    : createdDate.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

  const metaRows: Array<[string, string]> = [
    ['Format Akhir', FINAL_OUTPUT_LABELS[finalMode] || FINAL_OUTPUT_LABELS.laporan_pdf],
    ['Audiens Target', sanitizePdfText(project.brief.audience || 'Umum')],
    ['Tanggal Laporan', sanitizePdfText(formattedDate)],
    [
      'Statistik Kerja',
      `${project.results.length} bagian staf  |  ${project.totalTokensUsed.toLocaleString('id-ID')} token  |  ${formatUsd(project.totalEstCostUsd)} (${formatIdr(project.totalEstCostUsd)})`,
    ],
    [
      'Status Arsip',
      options?.isTrial
        ? 'Cache perangkat lokal (otomatis pindah ke akun setelah daftar & masuk)'
        : `Akun Pribadi${options?.ownerName ? ` (${sanitizePdfText(options.ownerName)})` : ''} - tersimpan privat`,
    ],
  ];

  doc.setFontSize(9);
  for (const [label, value] of metaRows) {
    ensureSpace(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(51, 65, 85);
    doc.text(label, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(24, 32, 44);
    const valLines = doc.splitTextToSize(sanitizePdfText(value), contentWidth - 36);
    doc.text(valLines, margin + 36, y);
    y += Math.max(5.5, valLines.length * 4.5 + 1);
  }

  y += 3;

  // AI Influencer disclosure notice when active
  if (project.brief.bible.aiInfluencerMode) {
    const noticeText = sanitizePdfText(
      `Label Transparansi AI: ${project.brief.bible.aiDisclosureLabel || 'Dibuat dengan AI - Karakter fiktif orisinal'}. Tidak meniru wajah atau suara orang nyata tanpa izin.`,
    );
    const noticeLines = doc.splitTextToSize(noticeText, contentWidth - 10);
    const boxH = noticeLines.length * 4.5 + 7;
    ensureSpace(boxH + 4);
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(15, 118, 110);
    doc.setLineWidth(0.35);
    doc.rect(margin, y, contentWidth, boxH, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 118, 110);
    doc.text(noticeLines, margin + 5, y + 5.5);
    y += boxH + 5;
  }

  // Executive Summary from Arif
  ensureSpace(22);
  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(0.6);
  doc.line(margin, y, margin + contentWidth, y);
  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(24, 32, 44);
  doc.text('1. Ringkasan Eksekutif dari Arif', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(45, 55, 72);
  const summaryLines = doc.splitTextToSize(
    sanitizePdfText(
      project.planSummary ||
        `Seluruh staf di bawah koordinasi Arif telah menyelesaikan ${project.results.length} bagian kerja dan menggabungkannya dalam satu dokumen PDF ini.`,
    ),
    contentWidth,
  );
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 4.8 + 4;

  // Original brief description
  const briefLabel = 'Kebutuhan Awal Klien: ';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(briefLabel, margin, y);
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(55, 65, 81);
  const descLines = doc.splitTextToSize(
    sanitizePdfText(project.brief.description),
    contentWidth,
  );
  for (const line of descLines) {
    ensureSpace(5);
    doc.text(line, margin, y);
    y += 4.6;
  }
  y += 5;

  // Team Contributions Table
  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(24, 32, 44);
  doc.text('2. Daftar Hasil Setiap Staf', margin, y);
  y += 6;

  // Table header
  doc.setFillColor(24, 32, 44);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('No', margin + 2, y + 4.8);
  doc.text('Staf & Peran', margin + 10, y + 4.8);
  doc.text('Bagian Hasil', margin + 56, y + 4.8);
  doc.text('Model', margin + 118, y + 4.8);
  doc.text('Token', margin + 158, y + 4.8);
  y += 7;

  project.results.forEach((res, idx) => {
    const staff = STAFF_MAP[res.staffKey];
    const metaLabel = DELIVERABLE_META[res.deliverable]?.label || res.title;
    ensureSpace(9);
    if (idx % 2 === 1) {
      doc.setFillColor(248, 246, 241);
      doc.rect(margin, y, contentWidth, 7, 'F');
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(30, 41, 59);
    doc.text(String(idx + 1), margin + 2.5, y + 4.8);
    doc.text(
      sanitizePdfText(`${staff?.name || res.staffKey} (${staff?.role || '-'})`).slice(0, 26),
      margin + 10,
      y + 4.8,
    );
    doc.text(sanitizePdfText(metaLabel).slice(0, 34), margin + 56, y + 4.8);
    doc.text(sanitizePdfText(res.modelUsed || '-').slice(0, 22), margin + 118, y + 4.8);
    doc.text(res.tokensUsed.toLocaleString('id-ID'), margin + 158, y + 4.8);
    doc.setDrawColor(210, 214, 220);
    doc.setLineWidth(0.15);
    doc.line(margin, y + 7, margin + contentWidth, y + 7);
    y += 7;
  });

  y += 6;

  // Render each staff member's full deliverable section
  project.results.forEach((res, idx) => {
    const staff = STAFF_MAP[res.staffKey];
    const [r, g, b] = hexToRgb(staff?.accentColor || '#0f766e');

    // Start new page for each major staff section so the PDF reads like a real report
    if (idx > 0 || y > pageHeight - 75) {
      doc.addPage();
      y = margin + 4;
    }

    // Section accent header
    doc.setFillColor(r, g, b);
    doc.rect(margin, y, 2.8, 15, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(r, g, b);
    doc.text(
      sanitizePdfText(
        `BAGIAN ${idx + 3}  |  ${(staff?.name || res.staffKey).toUpperCase()} - ${staff?.role || ''}`,
      ),
      margin + 6,
      y + 4.5,
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(24, 32, 44);
    const sectionTitle = doc.splitTextToSize(
      sanitizePdfText(res.title || DELIVERABLE_META[res.deliverable]?.label || 'Hasil Kerja'),
      contentWidth - 8,
    );
    doc.text(sectionTitle[0], margin + 6, y + 10.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const revText = res.revisionCount > 0 ? `  |  Revisi ke-${res.revisionCount}` : '';
    const aiText = res.aiLabelApplied ? '  |  Berlabel Buatan AI' : '';
    doc.text(
      sanitizePdfText(
        `${DELIVERABLE_META[res.deliverable]?.label || res.deliverable}  |  Model: ${res.modelUsed}  |  ${res.tokensUsed.toLocaleString('id-ID')} token${revText}${aiText}`,
      ),
      margin + 6,
      y + 14.8,
    );

    y += 20;
    doc.setDrawColor(210, 214, 220);
    doc.setLineWidth(0.25);
    doc.line(margin, y, margin + contentWidth, y);
    y += 5;

    // Parse lines cleanly for headings, bullets, and code blocks
    const rawLines = sanitizePdfText(res.content || '(Kosong)').split('\n');
    let inCodeBlock = false;

    for (const rawLine of rawLines) {
      const trimmed = rawLine.trim();

      if (trimmed.startsWith('```')) {
        inCodeBlock = !inCodeBlock;
        y += 1.5;
        continue;
      }

      if (inCodeBlock) {
        doc.setFont('courier', 'normal');
        doc.setFontSize(7.6);
        doc.setTextColor(30, 41, 59);
        const codeWrapped = doc.splitTextToSize(rawLine || ' ', contentWidth - 6);
        for (const cLine of codeWrapped) {
          ensureSpace(4.2);
          doc.setFillColor(244, 245, 247);
          doc.rect(margin, y - 2.8, contentWidth, 4.1, 'F');
          doc.text(cLine, margin + 3, y);
          y += 3.9;
        }
        continue;
      }

      if (!trimmed) {
        y += 2.6;
        continue;
      }

      // Markdown heading
      const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const cleanHeading = headingMatch[2].replace(/\*\*/g, '');
        ensureSpace(9);
        y += 2;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(level === 1 ? 11.5 : level === 2 ? 10.5 : 9.8);
        doc.setTextColor(24, 32, 44);
        const hLines = doc.splitTextToSize(cleanHeading, contentWidth);
        for (const hl of hLines) {
          ensureSpace(5.5);
          doc.text(hl, margin, y);
          y += 5.2;
        }
        y += 1;
        continue;
      }

      // Bullet point
      const bulletMatch = /^[-*]\s+(.+)$/.exec(trimmed);
      const textToRender = (bulletMatch ? `- ${bulletMatch[1]}` : trimmed).replace(/\*\*/g, '');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      doc.setTextColor(38, 45, 61);
      const indent = bulletMatch ? 4 : 0;
      const wrapped = doc.splitTextToSize(textToRender, contentWidth - indent);
      for (const wl of wrapped) {
        ensureSpace(4.8);
        doc.text(wl, margin + indent, y);
        y += 4.55;
      }
    }
  });

  // Footer & page numbers across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(215, 219, 226);
    doc.setLineWidth(0.2);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    const footerLeft = options?.isTrial
      ? 'EasingQuest | Laporan Gabungan oleh Arif (Cache Perangkat)'
      : 'EasingQuest | Laporan Gabungan oleh Arif';
    doc.text(footerLeft, margin, pageHeight - 7.5);
    doc.text(`Halaman ${p} / ${totalPages}`, pageWidth - margin, pageHeight - 7.5, {
      align: 'right',
    });
  }

  const filename = `laporan-arif-${slugifyFilename(project.brief.title)}-ep${project.brief.episodeNumber}.pdf`;
  doc.save(filename);
  return filename;
}
