import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Paperclip, Pencil, Plus, Receipt, Search, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { logActivity, sessionQuery } from "@/lib/session";
import { financeQuery, financeYearsQuery } from "@/lib/finance-queries";
import type { TransactionWithActivity } from "@/lib/finance";
import { rupiah, tanggal } from "@/lib/format";
import { TransactionDialog } from "@/components/app/transaction-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/realisasi")({ component: RealisasiPage, head: () => ({ meta: [
  { title: "Realisasi Belanja — ARKAS RA" }, { name: "description", content: "Catat transaksi per kegiatan RKAS, pajak, bukti belanja, dan nomor BKU otomatis." },
  { property: "og:title", content: "Realisasi Belanja — ARKAS RA" }, { property: "og:description", content: "Penatausahaan belanja RA dengan batas anggaran kegiatan." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
] }) });

function RealisasiPage() {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const schoolId = ctx?.schoolId ?? "";
  const { data: years = [new Date().getFullYear()] } = useQuery(financeYearsQuery(schoolId));
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const tahun = selectedYear ?? years[0] ?? new Date().getFullYear();
  const { data, isLoading, isError, refetch } = useQuery(financeQuery(schoolId, tahun));
  const canEdit = !!ctx && (ctx.roles.includes("operator") || ctx.roles.includes("bendahara"));
  const [query, setQuery] = useState("");
  const [activityFilter, setActivityFilter] = useState("semua");
  const [month, setMonth] = useState("semua");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<TransactionWithActivity | "new" | null>(null);
  const [deleting, setDeleting] = useState<TransactionWithActivity | null>(null);
  const queryClient = useQueryClient();
  const activities = useMemo(() => data?.plans.filter((plan) => plan.status === "disetujui").flatMap((plan) => plan.activities) ?? [], [data]);
  const transactions = data?.transactions ?? [];
  const filtered = transactions.filter((row) => {
    const text = `${row.uraian} ${row.penerima} ${row.activity?.nama ?? ""}`.toLowerCase();
    return (activityFilter === "semua" || row.activity_id === activityFilter) && (month === "semua" || row.tanggal.slice(5, 7) === month) && text.includes(query.toLowerCase());
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / 10));
  const currentPage = Math.min(page, pageCount);
  const shown = filtered.slice((currentPage - 1) * 10, currentPage * 10);
  const total = filtered.reduce((sum, row) => sum + Number(row.jumlah), 0);
  const tax = filtered.reduce((sum, row) => sum + Number(row.ppn) + Number(row.pph), 0);
  const del = useMutation({ mutationFn: async (row: TransactionWithActivity) => {
    const { error } = await supabase.from("cash_transactions").delete().eq("id", row.id); if (error) throw error;
    if (row.bukti_path) await supabase.storage.from("dokumen").remove([row.bukti_path]);
  }, onSuccess: async (_, row) => {
    setDeleting(null); toast.success("Transaksi dihapus");
    if (ctx) await logActivity(ctx, "Menghapus transaksi", "Realisasi", { tahun, uraian: row.uraian, jumlah: Number(row.jumlah) });
    await queryClient.invalidateQueries({ queryKey: ["finance", schoolId, tahun] });
  }, onError: () => toast.error("Transaksi gagal dihapus") });

  async function openEvidence(path: string) {
    const { data: signed, error } = await supabase.storage.from("dokumen").createSignedUrl(path, 300);
    if (error || !signed) { toast.error("Bukti tidak dapat dibuka"); return; }
    window.open(signed.signedUrl, "_blank", "noopener");
  }

  return <div className="space-y-6">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div className="min-w-0"><h1 className="text-2xl font-bold">Realisasi Belanja</h1><p className="text-sm text-muted-foreground">Transaksi, pajak, bukti, dan nomor BKU otomatis</p></div><div className="flex shrink-0 gap-2"><select aria-label="Tahun realisasi" value={tahun} onChange={(event) => { setSelectedYear(Number(event.target.value)); setPage(1); }} className="h-9 rounded-md border bg-card px-2 text-sm">{years.map((year) => <option key={year}>{year}</option>)}</select>{canEdit && <Button disabled={!data || activities.length === 0} onClick={() => setEditing("new")}><Plus className="size-4" /> Tambah</Button>}</div></div>
    <div className="grid gap-3 sm:grid-cols-3"><div className="rounded-2xl bg-primary p-4 text-primary-foreground"><div className="text-sm opacity-90">Realisasi ditampilkan</div><div className="mt-1 text-xl font-bold">{rupiah(total)}</div></div><div className="rounded-2xl border bg-card p-4"><div className="text-sm text-muted-foreground">PPN + PPh tercatat</div><div className="mt-1 text-xl font-bold">{rupiah(tax)}</div></div><div className="rounded-2xl border bg-card p-4"><div className="text-sm text-muted-foreground">Jumlah transaksi</div><div className="mt-1 text-xl font-bold">{filtered.length}</div></div></div>
    {!isLoading && activities.length === 0 && <div className="rounded-2xl border bg-card p-5 text-sm"><p>Belum ada RKAS disetujui pada tahun ini. Transaksi baru dapat dicatat setelah Kepala RA menyetujui RKAS.</p><Link to="/rkas" className="mt-3 inline-flex text-sm font-medium text-primary underline">Buka RKAS</Link></div>}
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]"><div className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input aria-label="Cari transaksi" className="pl-9" placeholder="Cari uraian, penerima, kegiatan…" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></div><select aria-label="Filter kegiatan" value={activityFilter} onChange={(event) => { setActivityFilter(event.target.value); setPage(1); }} className="h-9 rounded-md border bg-card px-3 text-sm"><option value="semua">Semua kegiatan</option>{activities.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}</select><select aria-label="Filter bulan" value={month} onChange={(event) => { setMonth(event.target.value); setPage(1); }} className="h-9 rounded-md border bg-card px-3 text-sm"><option value="semua">Semua bulan</option>{Array.from({ length: 12 }, (_, index) => <option key={index} value={String(index + 1).padStart(2, "0")}>{new Date(2026, index).toLocaleDateString("id-ID", { month: "long" })}</option>)}</select></div>
    {isError && <div role="alert" className="rounded-xl border border-destructive p-4 text-sm">Transaksi gagal dimuat. <Button variant="link" onClick={() => void refetch()}>Coba lagi</Button></div>}
    <div className="space-y-3 md:hidden">{isLoading && <p className="text-sm">Memuat transaksi…</p>}{!isLoading && shown.length === 0 && <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Belum ada transaksi yang cocok.</p>}{shown.map((row) => <article key={row.id} className="rounded-2xl border bg-card p-4"><div className="flex items-start justify-between gap-3"><div><Badge variant="secondary">{row.activity?.nama ?? "Kegiatan"}</Badge><h2 className="mt-2 font-semibold">{row.uraian}</h2></div><span className="text-xs text-muted-foreground">BKU {row.nomor_bku}</span></div><p className="mt-2 text-xs text-muted-foreground">{tanggal(row.tanggal)} · {row.penerima} · {row.metode}</p><p className="mt-3 text-lg font-bold">{rupiah(Number(row.jumlah))}</p><p className="text-xs text-muted-foreground">PPN {rupiah(Number(row.ppn))} · PPh {rupiah(Number(row.pph))}</p><div className="mt-3 flex flex-wrap gap-2 border-t pt-3">{row.bukti_path && <Button size="sm" variant="outline" onClick={() => void openEvidence(row.bukti_path!)}><Paperclip className="size-4" /> Bukti</Button>}{canEdit && <><Button size="sm" variant="outline" onClick={() => setEditing(row)}><Pencil className="size-4" /> Ubah</Button><Button size="sm" variant="outline" onClick={() => setDeleting(row)}><Trash2 className="size-4 text-destructive" /> Hapus</Button></>}</div></article>)}</div>
    <div className="hidden overflow-x-auto rounded-2xl border bg-card md:block"><table className="w-full min-w-[900px] text-sm"><thead className="bg-muted text-left text-muted-foreground"><tr><th className="p-3">Tanggal/BKU</th><th className="p-3">Kegiatan & uraian</th><th className="p-3">Penerima</th><th className="p-3">Akun</th><th className="p-3 text-right">Jumlah</th><th className="p-3 text-right">Pajak</th><th className="p-3" /></tr></thead><tbody>{shown.map((row) => <tr key={row.id} className="border-t"><td className="p-3 whitespace-nowrap">{tanggal(row.tanggal)}<br /><span className="text-xs text-muted-foreground">BKU {row.nomor_bku}</span></td><td className="p-3"><b>{row.uraian}</b><br /><span className="text-xs text-muted-foreground">{row.activity?.nama}</span></td><td className="p-3">{row.penerima}</td><td className="p-3"><Badge variant="secondary">{row.metode}</Badge></td><td className="p-3 text-right font-semibold whitespace-nowrap">{rupiah(Number(row.jumlah))}</td><td className="p-3 text-right text-xs">PPN {rupiah(Number(row.ppn))}<br />PPh {rupiah(Number(row.pph))}</td><td className="p-3"><div className="flex justify-end gap-1">{row.bukti_path && <Button size="icon" variant="ghost" aria-label={`Bukti ${row.uraian}`} onClick={() => void openEvidence(row.bukti_path!)}><Paperclip className="size-4" /></Button>}{canEdit && <><Button size="icon" variant="ghost" aria-label={`Ubah ${row.uraian}`} onClick={() => setEditing(row)}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={`Hapus ${row.uraian}`} onClick={() => setDeleting(row)}><Trash2 className="size-4 text-destructive" /></Button></>}</div></td></tr>)}</tbody></table></div>
    <div className="flex items-center justify-between text-sm text-muted-foreground"><span>{filtered.length} transaksi</span><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Sebelumnya</Button><span>{currentPage}/{pageCount}</span><Button size="sm" variant="outline" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>Berikutnya</Button></div></div>
    {editing && data && <TransactionDialog key={editing === "new" ? "new" : editing.id} data={data} tahun={tahun} activities={activities} row={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    <AlertDialog open={!!deleting} onOpenChange={(open) => !open && !del.isPending && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Hapus transaksi?</AlertDialogTitle><AlertDialogDescription>{deleting?.uraian} sebesar {rupiah(Number(deleting?.jumlah ?? 0))} akan dihapus dari BKU beserta buktinya.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={(event) => { event.preventDefault(); if (deleting) del.mutate(deleting); }}>Hapus</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}
