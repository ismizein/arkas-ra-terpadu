import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Search, Paperclip, Trash2, Pencil, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { sessionQuery, logActivity } from "@/lib/session";
import { receiptSchema, SUMBER, TAHAP, AKUN } from "@/lib/receipts";
import { rupiah, tanggal } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Receipt = Database["public"]["Tables"]["fund_receipts"]["Row"];
const PAGE = 10;

export const Route = createFileRoute("/_authenticated/penerimaan")({
  component: Penerimaan,
  head: () => ({
    meta: [
      { title: "Penerimaan Dana — ARKAS RA" },
      { name: "description", content: "Catat penerimaan dana BOP/BOSP dan dana lain" },
      { property: "og:title", content: "Penerimaan Dana — ARKAS RA" },
      { property: "og:description", content: "Catat penerimaan dana BOP/BOSP dan dana lain" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const receiptsQuery = (schoolId: string) =>
  queryOptions({
    queryKey: ["receipts", schoolId],
    enabled: Boolean(schoolId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fund_receipts").select("*").eq("school_id", schoolId).order("tanggal", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

function Penerimaan() {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const schoolId = ctx?.schoolId ?? "";
  const canEdit = !!ctx && (ctx.roles.includes("operator") || ctx.roles.includes("bendahara"));
  const { data: rows = [], isLoading, isError, refetch } = useQuery(receiptsQuery(schoolId));
  const qc = useQueryClient();

  const years = useMemo(() => [...new Set(rows.map((r) => r.tahun))].sort((a, b) => b - a), [rows]);
  const [tahun, setTahun] = useState<string>("semua");
  const [sumber, setSumber] = useState<string>("semua");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Receipt | "new" | null>(null);
  const [deleting, setDeleting] = useState<Receipt | null>(null);

  const filtered = rows.filter(
    (r) =>
      (tahun === "semua" || String(r.tahun) === tahun) &&
      (sumber === "semua" || r.sumber === sumber) &&
      (q === "" || `${r.keterangan ?? ""} ${r.tahap} ${r.sumber}`.toLowerCase().includes(q.toLowerCase())),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const cur = Math.min(page, pages);
  const shown = filtered.slice((cur - 1) * PAGE, cur * PAGE);
  const total = filtered.reduce((s, r) => s + Number(r.jumlah), 0);
  const perSumber = SUMBER.map((s) => ({ s, t: filtered.filter((r) => r.sumber === s).reduce((a, r) => a + Number(r.jumlah), 0) })).filter((x) => x.t > 0);

  const del = useMutation({
    mutationFn: async (r: Receipt) => {
      const { error } = await supabase.from("fund_receipts").delete().eq("id", r.id);
      if (error) throw error;
      if (r.bukti_path) await supabase.storage.from("dokumen").remove([r.bukti_path]);
      return r;
    },
    onSuccess: async (r) => {
      setDeleting(null);
      toast.success("Penerimaan dihapus");
      if (ctx) await logActivity(ctx, "Menghapus penerimaan", "Penerimaan Dana", { sumber: r.sumber, jumlah: Number(r.jumlah) });
      void qc.invalidateQueries({ queryKey: ["receipts", schoolId] });
    },
    onError: () => toast.error("Penerimaan gagal dihapus. Data dan buktinya tetap tersimpan."),
  });

  async function openBukti(path: string) {
    const { data, error } = await supabase.storage.from("dokumen").createSignedUrl(path, 300);
    if (error || !data) { toast.error("Bukti tidak dapat dibuka"); return; }
    window.open(data.signedUrl, "_blank", "noopener");
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Penerimaan Dana</h1>
          <p className="text-sm text-muted-foreground">Dana BOP/BOSP dan sumber lain yang diterima sekolah</p>
        </div>
        {canEdit && <Button onClick={() => setEditing("new")}><Plus className="size-4" /> Tambah</Button>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-primary p-4 text-primary-foreground">
          <div className="flex items-center gap-2 text-sm opacity-90"><Wallet className="size-4" /> Total diterima</div>
          <div className="mt-1 text-xl font-bold">{rupiah(total)}</div>
        </div>
        {perSumber.map((x) => (
          <div key={x.s} className="rounded-2xl border bg-card p-4">
            <div className="text-sm text-muted-foreground">{x.s}</div>
            <div className="mt-1 text-lg font-semibold">{rupiah(x.t)}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="relative">
          <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
          <Input placeholder="Cari keterangan…" className="pl-9" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        </div>
        <select aria-label="Filter tahun" className="h-9 rounded-md border bg-card px-3 text-sm" value={tahun} onChange={(e) => { setTahun(e.target.value); setPage(1); }}>
          <option value="semua">Semua tahun</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select aria-label="Filter sumber" className="h-9 rounded-md border bg-card px-3 text-sm" value={sumber} onChange={(e) => { setSumber(e.target.value); setPage(1); }}>
          <option value="semua">Semua sumber</option>
          {SUMBER.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {isError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
          <p className="text-sm">Data penerimaan gagal dimuat. Periksa koneksi lalu coba lagi.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>Coba lagi</Button>
        </div>
      )}

      <div className="space-y-3 md:hidden">
        {isLoading && <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">Memuat…</p>}
        {!isLoading && !isError && shown.length === 0 && (
          <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">Belum ada data penerimaan.</p>
        )}
        {shown.map((r) => (
          <article key={r.id} className="rounded-2xl border bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">{tanggal(r.tanggal)}</span>
              <Badge variant="secondary">{r.sumber}</Badge>
            </div>
            <p className="mt-3 text-sm font-medium">{r.keterangan || "Tanpa keterangan"}</p>
            <p className="mt-1 text-xs text-muted-foreground">{r.tahap}</p>
            <p className="mt-3 text-lg font-bold">{rupiah(Number(r.jumlah))}</p>
            {(r.bukti_path || canEdit) && (
              <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
                {r.bukti_path && (
                  <Button size="sm" variant="outline" onClick={() => void openBukti(r.bukti_path!)}>
                    <Paperclip className="size-4" /> Lihat bukti
                  </Button>
                )}
                {canEdit && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setEditing(r)}>
                      <Pencil className="size-4" /> Ubah
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setDeleting(r)}>
                      <Trash2 className="size-4 text-destructive" /> Hapus
                    </Button>
                  </>
                )}
              </div>
            )}
          </article>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-2xl border bg-card md:block">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted text-left text-muted-foreground">
            <tr><th className="p-3">Tanggal</th><th className="p-3">Sumber</th><th className="p-3">Tahap</th><th className="p-3">Keterangan</th><th className="p-3 text-right">Jumlah</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="p-4 text-muted-foreground">Memuat…</td></tr>}
            {!isLoading && !isError && shown.length === 0 && <tr><td colSpan={6} className="p-4 text-muted-foreground">Belum ada data penerimaan.</td></tr>}
            {shown.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-3 whitespace-nowrap">{tanggal(r.tanggal)}</td>
                <td className="p-3"><Badge variant="secondary">{r.sumber}</Badge></td>
                <td className="p-3 whitespace-nowrap">{r.tahap}</td>
                <td className="p-3">{r.keterangan}</td>
                <td className="p-3 text-right font-medium whitespace-nowrap">{rupiah(Number(r.jumlah))}</td>
                <td className="p-3">
                  <div className="flex justify-end gap-1">
                    {r.bukti_path && <Button size="icon" variant="ghost" aria-label="Lihat bukti" onClick={() => void openBukti(r.bukti_path!)}><Paperclip className="size-4" /></Button>}
                    {canEdit && <>
                      <Button size="icon" variant="ghost" aria-label="Ubah" onClick={() => setEditing(r)}><Pencil className="size-4" /></Button>
                      <Button size="icon" variant="ghost" aria-label="Hapus" onClick={() => setDeleting(r)}><Trash2 className="size-4 text-destructive" /></Button>
                    </>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{filtered.length} data</span>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>Sebelumnya</Button>
          <span>{cur} / {pages}</span>
          <Button size="sm" variant="outline" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>Berikutnya</Button>
        </div>
      </div>

      {editing && ctx?.schoolId && (
        <ReceiptDialog key={editing === "new" ? "new" : editing.id} row={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && !del.isPending && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus penerimaan ini?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && `${deleting.sumber} ${deleting.tahap} sebesar ${rupiah(Number(deleting.jumlah))} akan dihapus permanen beserta buktinya.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={del.isPending}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={del.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (deleting) del.mutate(deleting);
              }}
            >
              {del.isPending ? "Menghapus…" : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ReceiptDialog({ row, onClose }: { row: Receipt | null; onClose: () => void }) {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ctx?.schoolId) return;
    const f = new FormData(e.currentTarget);
    const parsed = receiptSchema.safeParse({
      sumber: f.get("sumber"), tahap: f.get("tahap"), tanggal: f.get("tanggal"), akun: f.get("akun"),
      jumlah: f.get("jumlah"), keterangan: f.get("keterangan") ?? "",
    });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Data tidak valid"); return; }
    const file = f.get("bukti");
    setBusy(true);
    let bukti_path = row?.bukti_path ?? null;
    let uploadedPath: string | null = null;
    if (file instanceof File && file.size > 0) {
      if (file.size > 10 * 1024 * 1024) {
        setBusy(false);
        toast.error("Ukuran bukti maksimal 10 MB");
        return;
      }
      if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
        setBusy(false);
        toast.error("Bukti harus berupa foto atau PDF");
        return;
      }
      const rawExt = file.name.split(".").pop() ?? "";
      const ext = rawExt.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
      const path = `${ctx.schoolId}/penerimaan/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("dokumen").upload(path, file);
      if (error) {
        setBusy(false);
        toast.error("Gagal mengunggah bukti. Data penerimaan belum disimpan.");
        return;
      }
      uploadedPath = path;
      bukti_path = path;
    }
    const values = { ...parsed.data, keterangan: parsed.data.keterangan || null, tahun: Number(parsed.data.tanggal.slice(0, 4)), bukti_path };
    const { error } = row
      ? await supabase.from("fund_receipts").update(values).eq("id", row.id)
      : await supabase.from("fund_receipts").insert({ ...values, school_id: ctx.schoolId, created_by: ctx.userId });
    if (error) {
      if (uploadedPath) await supabase.storage.from("dokumen").remove([uploadedPath]);
      setBusy(false);
      toast.error("Penerimaan gagal disimpan. Periksa koneksi lalu coba lagi.");
      return;
    }
    if (row?.bukti_path && uploadedPath) await supabase.storage.from("dokumen").remove([row.bukti_path]);
    setBusy(false);
    toast.success(row ? "Penerimaan diperbarui" : "Penerimaan ditambahkan");
    await logActivity(ctx, row ? "Mengubah penerimaan" : "Menambah penerimaan", "Penerimaan Dana", { sumber: values.sumber, tahap: values.tahap, jumlah: values.jumlah });
    void qc.invalidateQueries({ queryKey: ["receipts", ctx.schoolId] });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{row ? "Ubah Penerimaan" : "Tambah Penerimaan"}</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="r-sumber">Sumber dana</Label>
              <select id="r-sumber" name="sumber" defaultValue={row?.sumber ?? "BOP"} className="h-9 w-full rounded-md border bg-card px-3 text-sm">
                {SUMBER.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="r-tahap">Tahap/termin</Label>
              <select id="r-tahap" name="tahap" defaultValue={row?.tahap ?? "Tahap 1"} className="h-9 w-full rounded-md border bg-card px-3 text-sm">
                {TAHAP.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="r-tgl">Tanggal</Label><Input id="r-tgl" name="tanggal" type="date" required defaultValue={row?.tanggal ?? today} /></div>
            <div className="space-y-1.5"><Label htmlFor="r-jml">Jumlah (Rp)</Label><Input id="r-jml" name="jumlah" type="number" inputMode="numeric" min={1} step={1} required defaultValue={row ? Number(row.jumlah) : ""} /></div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="r-akun">Masuk ke</Label>
            <select id="r-akun" name="akun" defaultValue={row?.akun ?? "Bank"} className="h-9 w-full rounded-md border bg-card px-3 text-sm">
              {AKUN.map((akun) => <option key={akun}>{akun}</option>)}
            </select>
          </div>
          <div className="space-y-1.5"><Label htmlFor="r-ket">Keterangan</Label><Textarea id="r-ket" name="keterangan" maxLength={500} defaultValue={row?.keterangan ?? ""} /></div>
          <div className="space-y-1.5">
            <Label htmlFor="r-bukti">Bukti (foto/PDF, maks. 10 MB){row?.bukti_path ? " — kosongkan jika tidak diganti" : ""}</Label>
            <Input id="r-bukti" name="bukti" type="file" accept="image/*,application/pdf" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Batal</Button>
            <Button type="submit" disabled={busy}>{busy ? "Menyimpan…" : "Simpan"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
