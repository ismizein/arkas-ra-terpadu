import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Landmark, ShieldCheck } from "lucide-react";
import { getSharedReport } from "@/lib/shares.functions";
import { activityRealization } from "@/lib/finance";
import { rupiah, tanggal } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

const sharedQuery = (token: string) => queryOptions({
  queryKey: ["shared-report", token],
  retry: false,
  queryFn: () => getSharedReport({ data: { token } }),
});

export const Route = createFileRoute("/ringkasan/$token")({
  component: SharedReportPage,
  head: () => ({ meta: [
    { title: "Ringkasan Verifikator — ARKAS RA" }, { name: "description", content: "Ringkasan RKAS dan realisasi sekolah melalui tautan berbagi yang aman." },
    { name: "robots", content: "noindex, nofollow" }, { property: "og:title", content: "Ringkasan Verifikator — ARKAS RA" },
    { property: "og:description", content: "Ringkasan keuangan RA baca-saja." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
});

function SharedReportPage() {
  const { token } = Route.useParams();
  const { data: share, isLoading, isError } = useQuery(sharedQuery(token));
  if (isLoading) return <PublicShell><p className="text-center text-sm text-muted-foreground">Memuat ringkasan…</p></PublicShell>;
  if (isError || !share) return <PublicShell><div className="mx-auto max-w-md rounded-2xl border bg-card p-8 text-center"><ShieldCheck className="mx-auto size-9 text-muted-foreground" /><h1 className="mt-4 text-xl font-bold">Tautan tidak aktif</h1><p className="mt-2 text-sm text-muted-foreground">Tautan mungkin sudah dicabut, melewati masa berlaku, atau tidak valid. Minta tautan baru kepada Operator sekolah.</p></div></PublicShell>;
  const { finance } = share;
  const received = finance.receipts.reduce((sum, row) => sum + Number(row.jumlah), 0);
  const realized = finance.transactions.reduce((sum, row) => sum + Number(row.jumlah), 0);
  const activities = activityRealization(finance.plans, finance.transactions);
  const planned = activities.reduce((sum, row) => sum + row.planned, 0);
  return <PublicShell><div className="mx-auto max-w-5xl space-y-6">
    <header className="rounded-3xl bg-primary p-6 text-primary-foreground"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm opacity-80">{share.label}</p><h1 className="mt-1 text-2xl font-bold">{finance.school.nama}</h1><p className="mt-2 max-w-2xl text-sm opacity-90">{finance.school.alamat}</p><p className="mt-1 text-xs opacity-75">NPSN {finance.school.npsn ?? "-"} · Tahun Anggaran {share.tahun}</p></div><Badge variant="secondary" className="shrink-0">Baca-saja</Badge></div></header>
    <div className="grid gap-3 sm:grid-cols-3"><Metric label="Dana diterima" value={received} /><Metric label="RKAS disetujui" value={planned} /><Metric label="Realisasi" value={realized} /></div>
    <section className="rounded-2xl border bg-card p-5"><h2 className="text-lg font-semibold">Realisasi terhadap RKAS</h2><div className="mt-4 space-y-4">{activities.length === 0 && <p className="text-sm text-muted-foreground">Belum ada RKAS disetujui.</p>}{activities.map((row) => <div key={row.id} className="rounded-xl border p-4"><div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-medium">{row.nama}</h3><p className="text-xs text-muted-foreground">{row.komponen}</p></div><Badge variant="secondary">{row.percentage.toFixed(1)}%</Badge></div><div className="mt-3 grid grid-cols-3 gap-2 text-xs sm:text-sm"><span>Rencana<br /><b>{rupiah(row.planned)}</b></span><span>Realisasi<br /><b>{rupiah(row.realized)}</b></span><span>Sisa<br /><b>{rupiah(row.remaining)}</b></span></div></div>)}</div></section>
    <section className="rounded-2xl border bg-card p-5"><h2 className="text-lg font-semibold">Transaksi Belanja</h2><div className="mt-3 divide-y">{finance.transactions.length === 0 && <p className="py-3 text-sm text-muted-foreground">Belum ada transaksi.</p>}{finance.transactions.map((row) => <div key={row.id} className="py-3 text-sm"><div className="flex justify-between gap-3"><span className="font-medium">{row.uraian}</span><b className="shrink-0">{rupiah(Number(row.jumlah))}</b></div><p className="mt-1 text-xs text-muted-foreground">{tanggal(row.tanggal)} · {row.penerima} · {row.activity?.nama}</p></div>)}</div></section>
    <div className="flex items-center justify-center gap-2 text-center text-xs text-muted-foreground"><CheckCircle2 className="size-4 text-primary" /> Data dibuat otomatis dari ARKAS RA. Tidak ada fitur ubah atau hapus pada halaman ini.</div>
  </div></PublicShell>;
}

function PublicShell({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-background"><div className="border-b bg-card"><div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4"><Link to="/" className="flex items-center gap-2 font-bold"><Landmark className="size-5 text-primary" /> ARKAS RA</Link><span className="text-xs text-muted-foreground">Ringkasan Verifikator</span></div></div><main className="p-4 py-6 sm:p-6">{children}</main></div>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-xl font-bold">{rupiah(value)}</p></div>;
}
