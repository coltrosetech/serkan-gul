import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import { DOCX_PALETTE } from "@/lib/domain/constants";
import { formatDate, formatMoney } from "@/lib/domain/format";

type ReportDocxInput = {
  reportNo: string;
  period: string;
  reportDate: Date | string;
  customer: { companyName: string; contactName?: string | null };
  earnings: Array<{ programName: string; approvalStatus: string; amount: string | number | null; description?: string | null }>;
  categories: Array<{
    label: string;
    items: Array<{ title: string; status: string; description?: string | null }>;
  }>;
  nextSteps: Array<{ description: string; dueDate?: Date | string | null }>;
  advisorNote?: string | null;
};

const cellBorder = { style: BorderStyle.SINGLE, size: 1, color: "D7DEEA" };

function text(value: string, options: { bold?: boolean; color?: string; size?: number } = {}) {
  return new TextRun({ text: value, bold: options.bold, color: options.color, size: options.size ?? 22 });
}

function paragraph(value: string, options: { bold?: boolean; color?: string; size?: number; alignment?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {}) {
  return new Paragraph({ alignment: options.alignment, children: [text(value, options)] });
}

function heading(value: string) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 360, after: 160 },
    children: [text(value, { bold: true, color: DOCX_PALETTE.navy, size: 28 })],
  });
}

function tableCell(value: string, options: { header?: boolean; alignRight?: boolean; fill?: string } = {}) {
  return new TableCell({
    verticalAlign: VerticalAlign.CENTER,
    shading: options.fill ? { fill: options.fill } : undefined,
    borders: { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder },
    children: [paragraph(value, { bold: options.header, color: options.header ? DOCX_PALETTE.white : undefined, alignment: options.alignRight ? AlignmentType.RIGHT : undefined })],
  });
}

function table(headers: string[], rows: string[][]) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((header) => tableCell(header, { header: true, fill: DOCX_PALETTE.navy })) }),
      ...rows.map(
        (row, index) =>
          new TableRow({
            children: row.map((value, cellIndex) => tableCell(value, { alignRight: cellIndex === row.length - 1 && headers[cellIndex] === "Tutar", fill: index % 2 === 0 ? DOCX_PALETTE.white : DOCX_PALETTE.altRow })),
          }),
      ),
    ],
  });
}

export async function buildReportDocx(input: ReportDocxInput) {
  const categories = input.categories.filter((category) => category.items.length > 0);
  const children: Array<Paragraph | Table> = [
    new Paragraph({
      spacing: { after: 120 },
      children: [text("Serkan Gül", { bold: true, color: DOCX_PALETTE.navy, size: 32 })],
    }),
    paragraph("Teşvik ve Destek Danışmanlığı", { color: DOCX_PALETTE.grayText }),
    new Paragraph({ spacing: { before: 280, after: 80 }, children: [text("Aylık İlerleme Raporu", { bold: true, color: DOCX_PALETTE.navy, size: 42 })] }),
    paragraph(input.customer.companyName, { bold: true, color: DOCX_PALETTE.navyLight, size: 30 }),
    paragraph(`Rapor No: ${input.reportNo}`),
    paragraph(`Dönem: ${input.period}`),
    paragraph(`Rapor Tarihi: ${formatDate(input.reportDate)}`),
    paragraph(`İlgili Kişi: ${input.customer.contactName || "-"}`),
    heading("Şimdiye Kadar Sağlanan Kazanımlar"),
    table(
      ["Program", "Durum", "Açıklama", "Tutar"],
      input.earnings.length > 0
        ? input.earnings.map((earning) => [earning.programName, earning.approvalStatus, earning.description || "-", formatMoney(earning.amount)])
        : [["Kayıt yok", "-", "-", "-"]],
    ),
  ];

  for (const category of categories) {
    children.push(
      heading(category.label),
      table(
        ["Başlık", "Durum", "Açıklama"],
        category.items.map((item) => [item.title, item.status, item.description || "-"]),
      ),
    );
  }

  children.push(
    heading("Sonraki Adımlar"),
    table(
      ["Aksiyon", "Termin"],
      input.nextSteps.length > 0 ? input.nextSteps.map((step) => [step.description, step.dueDate ? formatDate(step.dueDate) : "-"]) : [["Kayıt yok", "-"]],
    ),
  );

  if (input.advisorNote) {
    children.push(heading("Danışman Notu"), paragraph(input.advisorNote));
  }

  const doc = new Document({
    creator: "Serkan Gül",
    title: `${input.customer.companyName} ${input.period} İlerleme Raporu`,
    description: "Aylık ilerleme raporu",
    sections: [{ children }],
  });

  return Packer.toBuffer(doc);
}
