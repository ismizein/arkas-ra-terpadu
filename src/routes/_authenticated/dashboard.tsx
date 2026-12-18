import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AlertCircle, ArrowRight, ClipboardCheck, TrendingUp, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { sessionQuery } from "@/lib/session";
import { financeQuery, financeYearsQuery } from "@/lib/finance-queries";
import { activityRealization, monthlyRealization } from "@/lib/finance";
import { rupiah, tanggal } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const Route = createFileRoute("/_authenticated/dashboard")({ component: DashboardPage, head: () => ({ meta: [
  { title: "Dashboard — ARKAS RA" }, { name: "description", content: "Pantau dana, penyerapan, sisa anggaran, realisasi bulanan, dan kegiatan terbesar." },
  { property: "og:title", content: "Dashboard — ARKAS RA" }, { property: "og:description", content: "Ringkasan keuangan dan progres RKAS RA." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
] }) });

function DashboardPage() {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const schoolId = ctx?.schoolId ?? "";
  const { data: years = [new Date().getFullYear()] } = useQuery(financeYearsQuery(schoolId));
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const tahun = selectedYear ?? years[0] ?? new Date().getFullYear();
  const { data, isLoading, isError, refetch } = useQuery(financeQuery(schoolId, tahun));
  const received = data?.receipts.reduce((sum, row) => sum + Number(row.jumlah), 0) ?? 0;
  const realized = data?.transactions.reduce((sum, row) => sum + Number(row.jumlah), 0) ?? 0;
  const activityRows = data ? activityRealization(data.plans, data.transactions) : [];
  const planned = activityRows.reduce((sum, row) => sum + row.planned, 0);
  const absorption = received > 0 ? realized / received * 100 : 0;
  const monthly = monthlyRealization(data?.transactions ?? []).map((row) => ({ ...row, name: MONTH_SHORT[row.month] }));
  const largest = [...activityRows].sort((a, b) => b.planned - a.planned).slice(0, 5);
  const plan = data?.plans[0];
  const now = new Date();
  const quarter = Math.min(3, Math.floor(now.getMonth() / 3));
  const deadline = new Date(tahun, quarter * 3 + 3, 0);

  return <div className="space-y-6">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div className="min-w-0"><p className="text-sm text-muted-foreground">Selamat datang di</p><h1 className="text-2xl font-bold">{ctx?.schoolName}</h1><p className="mt-1 text-sm text-muted-foreground">Ringkasan keuangan Raudhatul Athfal</p></div><select aria-label="Tahun dashboard" value={tahun} onChange={(event) => setSelectedYear(Number(event.target.value))} className="h-9 shrink-0 rounded-md border bg-card px-3 text-sm">{years.map((year) => <option key={year}>{year}</option>)}</select></div>
    {isError && <div role="alert" className="rounded-xl border border-destructive p-4 text-sm">Dashboard gagal dimuat. <Button variant="link" onClick={() => void refetch()}>Coba lagi</Button></div>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Metric icon={Wallet} label="Total dana" value={rupiah(received)} /><Metric icon={ClipboardCheck} label="RKAS disetujui" value={rupiah(planned)} /><Metric icon={TrendingUp} label="Terserap" value={`${absorption.toFixed(1)}%`} detail={rupiah(realized)} /><Metric icon={Wallet} label="Sisa dana" value={rupiah(received - realized)} /></div>
    {plan && plan.status !== "disetujui" && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4"><div className="flex gap-3"><AlertCircle className="size-5 shrink-0 text-primary" /><div><p className="text-sm font-medium">RKAS {tahun} berstatus {plan.status === "diajukan" ? "Diajukan" : plan.status === "ditolak" ? "Ditolak" : "Draft"}</p><p className="text-xs text-muted-foreground">Realisasi dapat dicatat setelah RKAS disetujui Kepala RA.</p></div></div><Link to="/rkas"><Button size="sm" variant="outline">Buka RKAS <ArrowRight className="size-4" /></Button></Link></div>}
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5"><div className="flex items-center justify-between"><div><h2 className="font-semibold">Realisasi Bulanan</h2><p className="text-xs text-muted-foreground">Total belanja per bulan tahun {tahun}</p></div><Link to="/laporan" className="text-xs font-medium text-primary">Laporan</Link></div><div className="mt-4 h-64">{isLoading ? <p className="p-4 text-sm text-muted-foreground">Memuat grafik…</p> : <ResponsiveContainer width="100%" height="100%"><BarChart data={monthly}><CartesianGrid vertical={false} strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={11} /><YAxis fontSize={10} tickFormatter={(value) => `${Number(value) / 1_000_000} jt`} width={42} /><Tooltip formatter={(value) => rupiah(Number(value))} /><Bar dataKey="total" name="Realisasi" fill="var(--color-primary)" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>}</div></section>
      <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5"><h2 className="font-semibold">Kegiatan Terbesar</h2><p className="text-xs text-muted-foreground">Berdasarkan anggaran disetujui</p><div className="mt-4 space-y-4">{largest.length === 0 && <p className="text-sm text-muted-foreground">Belum ada RKAS disetujui.</p>}{largest.map((row) => <div key={row.id}><div className="flex justify-between gap-3 text-sm"><span className="min-w-0 truncate">{row.nama}</span><b className="shrink-0">{rupiah(row.planned)}</b></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${Math.min(100, row.percentage)}%` }} /></div><p className="mt-1 text-xs text-muted-foreground">Realisasi {row.percentage.toFixed(1)}%</p></div>)}</div></section>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-2xl border bg-card p-5"><div className="flex items-center justify-between"><h2 className="font-semibold">Transaksi Terbaru</h2><Link to="/realisasi" className="text-xs font-medium text-primary">Lihat semua</Link></div><div className="mt-3 divide-y">{(data?.transactions ?? []).slice(-5).reverse().map((row) => <div key={row.id} className="py-3 text-sm"><div className="flex justify-between gap-3"><span className="min-w-0 truncate font-medium">{row.uraian}</span><b className="shrink-0">{rupiah(Number(row.jumlah))}</b></div><p className="mt-1 text-xs text-muted-foreground">{tanggal(row.tanggal)} · {row.activity?.nama}</p></div>)}{data?.transactions.length === 0 && <p className="py-4 text-sm text-muted-foreground">Belum ada transaksi.</p>}</div></section>
      <section className="rounded-2xl bg-primary p-5 text-primary-foreground"><div className="flex items-center gap-2"><AlertCircle className="size-5" /><h2 className="font-semibold">Pengingat Pelaporan</h2></div><p className="mt-3 text-sm opacity-90">Siapkan laporan triwulan dan bukti belanja sebelum {tanggal(deadline.toISOString().slice(0, 10))}.</p><p className="mt-2 text-xs opacity-75">Pengingat dihitung per akhir triwulan, bukan tenggat resmi dari instansi tertentu.</p><Link to="/laporan" className="mt-4 inline-flex"><Button size="sm" variant="secondary">Siapkan Laporan <ArrowRight className="size-4" /></Button></Link></section>
    </div>
    {plan && <div className="text-xs text-muted-foreground">Status RKAS: <Badge variant="secondary">{plan.status}</Badge></div>}
  </div>;
}

function Metric({ icon: Icon, label, value, detail }: { icon: typeof Wallet; label: string; value: string; detail?: string }) {
  return <div className="rounded-2xl border bg-card p-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4 text-primary" />{label}</div><p className="mt-2 text-xl font-bold">{value}</p>{detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}</div>;
}
