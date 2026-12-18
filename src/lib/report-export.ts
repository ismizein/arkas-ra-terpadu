import type { School } from "@/lib/finance";
import { rupiah } from "@/lib/format";

export type ExportReport = {
  title: string;
  school: School;
  tahun: number;
  period: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  summary: Array<{ label: string; value: number }>;
};

function fileStem(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export async function exportReportPdf(report: ExportReport) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ orientation: report.headers.length > 6 ? "landscape" : "portrait" });
  const width = doc.internal.pageSize.getWidth();
  doc.setFontSize(16); doc.text(report.school.nama, width / 2, 16, { align: "center" });
  doc.setFontSize(9); doc.text(`${report.school.alamat ?? "-"} · NPSN ${report.school.npsn ?? "-"}`, width / 2, 22, { align: "center", maxWidth: width - 30 });
  doc.line(14, 27, width - 14, 27);
  doc.setFontSize(13); doc.text(report.title, 14, 36);
  doc.setFontSize(10); doc.text(`Tahun Anggaran ${report.tahun} · ${report.period}`, 14, 43);
  autoTable(doc, {
    startY: 49,
    head: [report.headers],
    body: report.rows.map((row) => row.map((value) => typeof value === "number" ? rupiah(value) : value)),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [25, 125, 115] },
    margin: { left: 14, right: 14 },
  });
  const finalY = (doc as typeof doc & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 49;
  let y = finalY + 10;
  report.summary.forEach((item) => { doc.text(`${item.label}: ${rupiah(item.value)}`, 14, y); y += 6; });
  if (y > 230) { doc.addPage(); y = 25; }
  doc.text(`Mengetahui,\nKepala RA\n\n\n\n${report.school.kepala_nama ?? "-"}\nNIP ${report.school.kepala_nip ?? "-"}`, 14, y + 10);
  doc.text(`Bendahara\n\n\n\n\n${report.school.bendahara_nama ?? "-"}\nNIP ${report.school.bendahara_nip ?? "-"}`, width - 14, y + 10, { align: "right" });
  doc.save(`${fileStem(report.title)}-${report.tahun}.pdf`);
}

export async function exportReportExcel(report: ExportReport) {
  const XLSX = await import("xlsx");
  const data: Array<Array<string | number>> = [
    [report.school.nama],
    [`NPSN: ${report.school.npsn ?? "-"}`],
    [report.school.alamat ?? "-"],
    [],
    [report.title],
    [`Tahun Anggaran ${report.tahun} · ${report.period}`],
    [],
    report.headers,
    ...report.rows,
    [],
    ...report.summary.map((item) => [item.label, item.value]),
    [],
    ["Mengetahui, Kepala RA", "", "Bendahara"],
    [], [], [],
    [report.school.kepala_nama ?? "-", "", report.school.bendahara_nama ?? "-"],
    [`NIP ${report.school.kepala_nip ?? "-"}`, "", `NIP ${report.school.bendahara_nip ?? "-"}`],
  ];
  const sheet = XLSX.utils.aoa_to_sheet(data);
  sheet["!cols"] = report.headers.map((header, index) => ({ wch: Math.min(45, Math.max(14, header.length + 4, ...report.rows.map((row) => String(row[index] ?? "").length + 2))) }));
  sheet["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(0, report.headers.length - 1) } }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Laporan");
  XLSX.writeFile(book, `${fileStem(report.title)}-${report.tahun}.xlsx`);
}

export function exportReportCsv(report: ExportReport) {
  const escape = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
  const lines = [report.headers, ...report.rows].map((row) => row.map(escape).join(","));
  const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = `${fileStem(report.title)}-${report.tahun}.csv`; anchor.click();
  URL.revokeObjectURL(url);
}
