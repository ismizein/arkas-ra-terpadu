import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, FileBarChart, FileSpreadsheet, FileText } from "lucide-react";
import { sessionQuery } from "@/lib/session";
import { financeQuery, financeYearsQuery } from "@/lib/finance-queries";
import { activityRealization, buildBku } from "@/lib/finance";
import { exportReportCsv, exportReportExcel, exportReportPdf, type ExportReport } from "@/lib/report-export";
import { rupiah, tanggal } from "@/lib/format";
import { Button } from "@/components/ui/button";

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
type ReportType = "realisasi" | "bku" | "komponen" | "lpj";

export const Route = createFileRoute("/_authenticated/laporan")({ component: LaporanPage, head: () => ({ meta: [
  { title: "Laporan Keuangan — ARKAS RA" }, { name: "description", content: "Laporan realisasi, BKU, rekap komponen, dan pertanggungjawaban dengan ekspor PDF, Excel, dan CSV." },
  { property: "og:title", content: "Laporan Keuangan — ARKAS RA" }, { property: "og:description", content: "Laporan keuangan RA siap diunduh dengan kop dan tanda tangan." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
] }) });

function LaporanPage() {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const schoolId = ctx?.schoolId ?? "";
  const { data: years = [new Date().getFullYear()] } = useQuery(financeYearsQuery(schoolId));
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const tahun = selectedYear ?? years[0] ?? new Date().getFullYear();
  const { data, isLoading, isError, refetch } = useQuery(financeQuery(schoolId, tahun));
  const [type, setType] = useState<ReportType>("realisasi");
  const [period, setPeriod] = useState("semua");
  const [busy, setBusy] = useState<"pdf" | "excel" | null>(null);
  const periodLabel = period === "semua" ? "Setahun penuh" : period.startsWith("tahap-") ? `Tahap ${period.slice(-1)}` : (MONTHS[Number(period) - 1] ?? "Setahun penuh");
  const filteredTransactions = useMemo(() => (data?.transactions ?? []).filter((row) => {
    const month = Number(row.tanggal.slice(5, 7));
    if (period === "semua") return true;
    if (period.startsWith("tahap-")) return Math.ceil(month / 3) === Number(period.slice(-1));
    return month === Number(period);
  }), [data, period]);
  const filteredReceipts = useMemo(() => (data?.receipts ?? []).filter((row) => {
    const month = Number(row.tanggal.slice(5, 7));
    if (period === "semua") return true;
    if (period.startsWith("tahap-")) return row.tahap === `Tahap ${period.slice(-1)}` || Math.ceil(month / 3) === Number(period.slice(-1));
    return month === Number(period);
  }), [data, period]);
  const activityRows = data ? activityRealization(data.plans, filteredTransactions) : [];
  const componentRows = Object.values(activityRows.reduce<Record<string, { komponen: string; planned: number; realized: number }>>((groups, row) => {
    const group = groups[row.komponen] ?? { komponen: row.komponen, planned: 0, realized: 0 };
    group.planned += row.planned; group.realized += row.realized;
    groups[row.komponen] = group;
    return groups;
  }, {}));
  const bkuRows = data ? buildBku(filteredReceipts, filteredTransactions) : [];
  const planned = activityRows.reduce((sum, row) => sum + row.planned, 0);
  const realized = filteredTransactions.reduce((sum, row) => sum + Number(row.jumlah), 0);
  const received = filteredReceipts.reduce((sum, row) => sum + Number(row.jumlah), 0);
  const titles: Record<ReportType, string> = { realisasi: "Laporan Realisasi terhadap RKAS", bku: "Laporan Buku Kas Umum", komponen: "Rekap per Komponen Penggunaan Dana", lpj: "Laporan Pertanggungjawaban Penggunaan Dana" };

  const report: ExportReport | null = data ? {
    title: titles[type], school: data.school, tahun, period: periodLabel,
    summary: [{ label: "Dana diterima pada periode", value: received }, { label: "Total RKAS disetujui", value: planned }, { label: "Realisasi pada periode", value: realized }],
    headers: type === "realisasi" ? ["Kegiatan", "Komponen", "Rencana", "Realisasi", "Sisa", "Serapan %"]
      : type === "komponen" ? ["Komponen", "Rencana", "Realisasi", "Sisa", "Serapan %"]
      : type === "bku" ? ["Tanggal", "No BKU", "Uraian", "Akun", "Penerimaan", "Pengeluaran", "Saldo"]
      : ["Tanggal", "No BKU", "Kegiatan", "Uraian", "Penerima", "Jumlah", "PPN", "PPh"],
    rows: type === "realisasi" ? activityRows.map((row) => [row.nama, row.komponen, row.planned, row.realized, row.remaining, row.percentage.toFixed(1)])
      : type === "komponen" ? componentRows.map((row) => [row.komponen, row.planned, row.realized, row.planned - row.realized, row.planned > 0 ? (row.realized / row.planned * 100).toFixed(1) : "0"])
      : type === "bku" ? bkuRows.map((row) => [tanggal(row.tanggal), row.nomor, row.uraian, row.akun, row.penerima, row.pengeluaran, row.saldo])
      : filteredTransactions.map((row) => [tanggal(row.tanggal), String(row.nomor_bku ?? "-"), row.activity?.nama ?? "-", row.uraian, row.penerima, Number(row.jumlah), Number(row.ppn), Number(row.pph)]),
  } : null;

  async function download(kind: "pdf" | "excel") {
    if (!report) return;
    if (report.rows.length === 0) { toast.error("Belum ada data untuk diunduh pada periode ini"); return; }
    setBusy(kind);
    try { if (kind === "pdf") await exportReportPdf(report); else await exportReportExcel(report); toast.success(`Laporan ${kind === "pdf" ? "PDF" : "Excel"} diunduh`); }
    catch { toast.error("Laporan gagal dibuat. Coba lagi."); }
    finally { setBusy(null); }
  }

  return <div className="space-y-6">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div className="min-w-0"><h1 className="text-2xl font-bold">Laporan Keuangan</h1><p className="text-sm text-muted-foreground">Realisasi, pertanggungjawaban, dan rekap yang siap diunduh</p></div><select aria-label="Tahun laporan" value={tahun} onChange={(event) => setSelectedYear(Number(event.target.value))} className="h-9 shrink-0 rounded-md border bg-card px-3 text-sm">{years.map((year) => <option key={year}>{year}</option>)}</select></div>
    <div className="flex gap-2 overflow-x-auto pb-1">{([["realisasi", "Rencana vs Realisasi"], ["bku", "BKU"], ["komponen", "Per Komponen"], ["lpj", "Pertanggungjawaban"]] as const).map(([value, label]) => <Button key={value} size="sm" variant={type === value ? "default" : "outline"} onClick={() => setType(value)}>{label}</Button>)}</div>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4"><label className="flex items-center gap-2 text-sm"><span className="text-muted-foreground">Periode</span><select aria-label="Periode laporan" value={period} onChange={(event) => setPeriod(event.target.value)} className="h-9 rounded-md border bg-card px-3 text-sm"><option value="semua">Setahun penuh</option>{[1, 2, 3, 4].map((item) => <option key={item} value={`tahap-${item}`}>Tahap {item} (Triwulan {item})</option>)}{MONTHS.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}</select></label><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={!report || busy !== null} onClick={() => void download("pdf")}><FileText className="size-4" />{busy === "pdf" ? "Membuat…" : "PDF"}</Button><Button variant="outline" size="sm" disabled={!report || busy !== null} onClick={() => void download("excel")}><FileSpreadsheet className="size-4" />{busy === "excel" ? "Membuat…" : "Excel"}</Button><Button variant="outline" size="sm" disabled={!report || report.rows.length === 0} onClick={() => { if (report) { exportReportCsv(report); toast.success("CSV diunduh"); } }}><Download className="size-4" /> CSV</Button></div></div>
    <div className="grid gap-3 sm:grid-cols-3"><Summary label="Dana periode" value={received} /><Summary label="Rencana disetujui" value={planned} /><Summary label="Realisasi periode" value={realized} /></div>
    {isError && <div role="alert" className="rounded-xl border border-destructive p-4 text-sm">Laporan gagal dimuat. <Button variant="link" onClick={() => void refetch()}>Coba lagi</Button></div>}
    <section className="rounded-2xl border bg-card p-4 sm:p-5"><div className="flex items-center gap-3"><FileBarChart className="size-5 text-primary" /><div><h2 className="font-semibold">{titles[type]}</h2><p className="text-xs text-muted-foreground">{data?.school.nama} · {periodLabel} {tahun}</p></div></div><div className="mt-4 overflow-x-auto">{isLoading ? <p className="p-4 text-sm text-muted-foreground">Menyiapkan laporan…</p> : !report || report.rows.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Belum ada data pada periode ini.</p> : <table className="w-full min-w-[700px] text-sm"><thead className="bg-muted text-left text-muted-foreground"><tr>{report.headers.map((header) => <th key={header} className="p-3">{header}</th>)}</tr></thead><tbody>{report.rows.map((row, index) => <tr key={index} className="border-t">{row.map((cell, cellIndex) => <td key={cellIndex} className="p-3">{typeof cell === "number" ? rupiah(cell) : cell}</td>)}</tr>)}</tbody></table>}</div></section>
    <div className="grid gap-8 rounded-2xl border bg-card p-6 text-center text-sm sm:grid-cols-2"><div><p>Mengetahui,<br />Kepala RA</p><p className="mt-16 font-semibold">{data?.school.kepala_nama ?? "-"}</p><p className="text-xs text-muted-foreground">NIP {data?.school.kepala_nip ?? "-"}</p></div><div><p>Bendahara</p><p className="mt-[5.5rem] font-semibold">{data?.school.bendahara_nama ?? "-"}</p><p className="text-xs text-muted-foreground">NIP {data?.school.bendahara_nip ?? "-"}</p></div></div>
  </div>;
}

function Summary({ label, value }: { label: string; value: number }) {
  return <div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-xl font-bold">{rupiah(value)}</p></div>;
}
