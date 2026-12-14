import { useState, type FormEvent } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { logActivity, sessionQuery } from "@/lib/session";
import { rupiah } from "@/lib/format";
import { transactionSchema, type FinanceData, type TransactionWithActivity } from "@/lib/finance";
import type { ActivityWithItems } from "@/lib/rkas";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function TransactionDialog({ data, tahun, activities, row, onClose }: {
  data: FinanceData;
  tahun: number;
  activities: ActivityWithItems[];
  row: TransactionWithActivity | null;
  onClose: () => void;
}) {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [activityId, setActivityId] = useState(row?.activity_id ?? activities[0]?.id ?? "");
  const [jumlah, setJumlah] = useState(row ? String(row.jumlah) : "");
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const activity = activities.find((item) => item.id === activityId);
  const planned = activity?.items.reduce((sum, item) => sum + Number(item.total ?? 0), 0) ?? 0;
  const used = data.transactions.filter((item) => item.activity_id === activityId && item.id !== row?.id).reduce((sum, item) => sum + Number(item.jumlah), 0);
  const remaining = planned - used;
  const overBudget = Number(jumlah) > remaining;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ctx?.schoolId) return;
    const form = new FormData(event.currentTarget);
    const parsed = transactionSchema.safeParse({
      activity_id: form.get("activity_id"), tanggal: form.get("tanggal"), uraian: form.get("uraian"),
      penerima: form.get("penerima"), jumlah: form.get("jumlah"), ppn: form.get("ppn") || 0,
      pph: form.get("pph") || 0, metode: form.get("metode"), nomor_bukti: form.get("nomor_bukti") ?? "",
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Transaksi tidak valid");
      return;
    }
    if (Number(parsed.data.tanggal.slice(0, 4)) !== tahun) {
      toast.error(`Tanggal transaksi harus berada dalam tahun anggaran ${tahun}`);
      return;
    }
    if (parsed.data.jumlah > remaining) {
      toast.error("Realisasi melebihi sisa anggaran kegiatan");
      return;
    }
    setBusy(true);
    const file = form.get("bukti");
    let buktiPath = row?.bukti_path ?? null;
    let uploadedPath: string | null = null;
    if (file instanceof File && file.size > 0) {
      if (file.size > 10 * 1024 * 1024 || (!file.type.startsWith("image/") && file.type !== "application/pdf")) {
        setBusy(false);
        toast.error("Bukti harus berupa foto/PDF dengan ukuran maksimal 10 MB");
        return;
      }
      const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
      uploadedPath = `${ctx.schoolId}/realisasi/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("dokumen").upload(uploadedPath, file);
      if (error) {
        setBusy(false);
        toast.error("Bukti gagal diunggah. Transaksi belum disimpan.");
        return;
      }
      buktiPath = uploadedPath;
    }
    const values = {
      ...parsed.data,
      nomor_bukti: parsed.data.nomor_bukti || null,
      tahun,
      school_id: ctx.schoolId,
      bukti_path: buktiPath,
    };
    const { error } = row
      ? await supabase.from("cash_transactions").update(values).eq("id", row.id)
      : await supabase.from("cash_transactions").insert({ ...values, created_by: ctx.userId });
    if (error) {
      if (uploadedPath) await supabase.storage.from("dokumen").remove([uploadedPath]);
      setBusy(false);
      toast.error(error.message.includes("melebihi total RKAS") ? "Realisasi melebihi sisa anggaran kegiatan." : "Transaksi gagal disimpan. Periksa status RKAS dan coba lagi.");
      return;
    }
    if (row?.bukti_path && uploadedPath) await supabase.storage.from("dokumen").remove([row.bukti_path]);
    toast.success(row ? "Transaksi diperbarui" : "Transaksi dicatat dan nomor BKU dibuat otomatis");
    await logActivity(ctx, row ? "Mengubah transaksi" : "Menambah transaksi", "Realisasi", { tahun, uraian: values.uraian, jumlah: values.jumlah });
    await queryClient.invalidateQueries({ queryKey: ["finance", ctx.schoolId, tahun] });
    setBusy(false);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{row ? "Ubah Transaksi" : "Catat Realisasi Belanja"}</DialogTitle>
          <DialogDescription>Nomor BKU dibuat otomatis. Pajak dicatat pada buku pembantu, bukan menambah nominal belanja.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="t-activity">Kegiatan RKAS disetujui</Label>
            <select id="t-activity" name="activity_id" value={activityId} onChange={(event) => setActivityId(event.target.value)} className="h-9 w-full rounded-md border bg-card px-3 text-sm" required>
              {activities.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}
            </select>
            <p className="text-xs text-muted-foreground">Sisa anggaran kegiatan: {rupiah(remaining)}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="t-date">Tanggal</Label><Input id="t-date" name="tanggal" type="date" min={`${tahun}-01-01`} max={`${tahun}-12-31`} required defaultValue={row?.tanggal ?? today} /></div>
            <div className="space-y-1.5"><Label htmlFor="t-method">Dibayar dari</Label><select id="t-method" name="metode" defaultValue={row?.metode ?? "Bank"} className="h-9 w-full rounded-md border bg-card px-3 text-sm"><option>Bank</option><option>Kas</option></select></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="t-description">Uraian belanja</Label><Input id="t-description" name="uraian" required minLength={3} maxLength={300} defaultValue={row?.uraian ?? ""} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="t-recipient">Penerima/toko</Label><Input id="t-recipient" name="penerima" required minLength={2} maxLength={150} defaultValue={row?.penerima ?? ""} /></div>
            <div className="space-y-1.5"><Label htmlFor="t-number">Nomor nota/kuitansi</Label><Input id="t-number" name="nomor_bukti" maxLength={100} defaultValue={row?.nomor_bukti ?? ""} /></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5"><Label htmlFor="t-amount">Jumlah belanja (Rp)</Label><Input id="t-amount" name="jumlah" type="number" min="1" step="1" required value={jumlah} onChange={(event) => setJumlah(event.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="t-ppn">PPN (Rp)</Label><Input id="t-ppn" name="ppn" type="number" min="0" step="1" defaultValue={row?.ppn ?? 0} /></div>
            <div className="space-y-1.5"><Label htmlFor="t-pph">PPh (Rp)</Label><Input id="t-pph" name="pph" type="number" min="0" step="1" defaultValue={row?.pph ?? 0} /></div>
          </div>
          {overBudget && <p role="alert" className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive">Jumlah melebihi sisa anggaran kegiatan sebesar {rupiah(Number(jumlah) - remaining)}.</p>}
          <div className="space-y-1.5"><Label htmlFor="t-file">Bukti foto/PDF (maks. 10 MB){row?.bukti_path ? " — kosongkan jika tidak diganti" : ""}</Label><Input id="t-file" name="bukti" type="file" accept="image/*,application/pdf" /></div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Batal</Button>
            <Button type="submit" disabled={busy || overBudget || !activity}>{busy ? "Menyimpan…" : "Simpan Transaksi"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
