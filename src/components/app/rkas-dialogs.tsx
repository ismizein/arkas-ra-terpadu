import { useState, type FormEvent } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { logActivity, sessionQuery } from "@/lib/session";
import { rupiah } from "@/lib/format";
import {
  activitySchema,
  hitungTotalItem,
  KOMPONEN_BOSP,
  reviewSchema,
  rkasErrorMessage,
  rkasItemSchema,
  STANDAR_SNP,
  validateBudget,
  type ActivityWithItems,
  type RkasActivity,
  type RkasItem,
} from "@/lib/rkas";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type ActivityDialogProps = {
  rkasId: string;
  schoolId: string;
  tahun: number;
  row: RkasActivity | null;
  onClose: () => void;
};

export function ActivityDialog({ rkasId, schoolId, tahun, row, onClose }: ActivityDialogProps) {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ctx) return;
    const form = new FormData(event.currentTarget);
    const parsed = activitySchema.safeParse({
      nama: form.get("nama"),
      standar: form.get("standar"),
      komponen: form.get("komponen"),
      deskripsi: form.get("deskripsi") ?? "",
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Data kegiatan tidak valid");
      return;
    }
    setBusy(true);
    const values = { ...parsed.data, deskripsi: parsed.data.deskripsi || null };
    const { error } = row
      ? await supabase.from("rkas_activities").update(values).eq("id", row.id)
      : await supabase.from("rkas_activities").insert({ ...values, rkas_id: rkasId, school_id: schoolId, tahun });
    if (error) {
      setBusy(false);
      toast.error(rkasErrorMessage(error.message));
      return;
    }
    toast.success(row ? "Kegiatan diperbarui" : "Kegiatan ditambahkan");
    await logActivity(ctx, row ? "Mengubah kegiatan RKAS" : "Menambah kegiatan RKAS", "RKAS", {
      tahun,
      kegiatan: values.nama,
    });
    await queryClient.invalidateQueries({ queryKey: ["rkas", schoolId, tahun] });
    setBusy(false);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{row ? "Ubah Kegiatan" : "Tambah Kegiatan"}</DialogTitle>
          <DialogDescription>Kelompokkan kegiatan berdasarkan standar dan komponen penggunaan dana.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="activity-name">Nama kegiatan</Label>
            <Input id="activity-name" name="nama" required minLength={3} maxLength={200} defaultValue={row?.nama ?? ""} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity-standard">Standar</Label>
            <select id="activity-standard" name="standar" defaultValue={row?.standar ?? STANDAR_SNP[1]} className="h-9 w-full rounded-md border bg-card px-3 text-sm">
              {STANDAR_SNP.map((standar) => <option key={standar}>{standar}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity-component">Komponen penggunaan dana</Label>
            <select id="activity-component" name="komponen" defaultValue={row?.komponen ?? KOMPONEN_BOSP[0]} className="h-9 w-full rounded-md border bg-card px-3 text-sm">
              {KOMPONEN_BOSP.map((komponen) => <option key={komponen}>{komponen}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity-description">Deskripsi (opsional)</Label>
            <Textarea id="activity-description" name="deskripsi" maxLength={500} defaultValue={row?.deskripsi ?? ""} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Batal</Button>
            <Button type="submit" disabled={busy}>{busy ? "Menyimpan…" : "Simpan Kegiatan"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type ItemDialogProps = {
  activity: ActivityWithItems;
  row: RkasItem | null;
  planned: number;
  available: number;
  onClose: () => void;
};

export function ItemDialog({ activity, row, planned, available, onClose }: ItemDialogProps) {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [volume, setVolume] = useState(row ? String(row.volume) : "");
  const [harga, setHarga] = useState(row ? String(row.harga_satuan) : "");
  const total = hitungTotalItem(Number(volume) || 0, Number(harga) || 0);
  const projected = planned - Number(row?.total ?? 0) + total;
  const budgetError = validateBudget(projected, available);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ctx) return;
    const form = new FormData(event.currentTarget);
    const parsed = rkasItemSchema.safeParse({
      uraian: form.get("uraian"),
      volume: form.get("volume"),
      satuan: form.get("satuan"),
      harga_satuan: form.get("harga_satuan"),
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Rincian tidak valid");
      return;
    }
    const newTotal = hitungTotalItem(parsed.data.volume, parsed.data.harga_satuan);
    const newPlanned = planned - Number(row?.total ?? 0) + newTotal;
    if (validateBudget(newPlanned, available)) {
      toast.error("Total rencana melebihi dana tersedia. Kurangi rincian atau tambah penerimaan dana.");
      return;
    }
    setBusy(true);
    const values = {
      ...parsed.data,
      activity_id: activity.id,
      school_id: activity.school_id,
      tahun: activity.tahun,
    };
    const { error } = row
      ? await supabase.from("rkas_items").update(values).eq("id", row.id)
      : await supabase.from("rkas_items").insert(values);
    if (error) {
      setBusy(false);
      toast.error(rkasErrorMessage(error.message));
      return;
    }
    toast.success(row ? "Rincian diperbarui" : "Rincian ditambahkan");
    await logActivity(ctx, row ? "Mengubah rincian RKAS" : "Menambah rincian RKAS", "RKAS", {
      tahun: activity.tahun,
      kegiatan: activity.nama,
      uraian: values.uraian,
      total: newTotal,
    });
    await queryClient.invalidateQueries({ queryKey: ["rkas", activity.school_id, activity.tahun] });
    setBusy(false);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{row ? "Ubah Rincian Belanja" : "Tambah Rincian Belanja"}</DialogTitle>
          <DialogDescription>{activity.nama}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="item-description">Uraian belanja</Label>
            <Input id="item-description" name="uraian" required minLength={3} maxLength={300} defaultValue={row?.uraian ?? ""} placeholder="Contoh: Buku bacaan tematik" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="item-volume">Volume</Label>
              <Input id="item-volume" name="volume" type="number" inputMode="decimal" min="0.01" step="any" required value={volume} onChange={(event) => setVolume(event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-unit">Satuan</Label>
              <Input id="item-unit" name="satuan" required maxLength={30} defaultValue={row?.satuan ?? ""} placeholder="eksemplar" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="item-price">Harga satuan (Rp)</Label>
            <Input id="item-price" name="harga_satuan" type="number" inputMode="numeric" min="0" step="1" required value={harga} onChange={(event) => setHarga(event.target.value)} />
          </div>
          <div className="rounded-xl bg-muted p-4">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">Total rincian (otomatis)</span>
              <strong>{rupiah(total)}</strong>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">Proyeksi total RKAS</span>
              <span>{rupiah(projected)}</span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">Dana tersedia</span>
              <span>{rupiah(available)}</span>
            </div>
          </div>
          {budgetError && <p role="alert" className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive">{budgetError}. Sisa dana tidak mencukupi.</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Batal</Button>
            <Button type="submit" disabled={busy || !!budgetError}>{busy ? "Menyimpan…" : "Simpan Rincian"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type ReviewDialogProps = {
  rkasId: string;
  schoolId: string;
  tahun: number;
  onClose: () => void;
};

export function ReviewDialog({ rkasId, schoolId, tahun, onClose }: ReviewDialogProps) {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"disetujui" | "ditolak">("disetujui");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ctx) return;
    const form = new FormData(event.currentTarget);
    const parsed = reviewSchema.safeParse({ status, catatan: form.get("catatan") ?? "" });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Keputusan tidak valid");
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("rkas")
      .update({ status: parsed.data.status, catatan_persetujuan: parsed.data.catatan || null })
      .eq("id", rkasId)
      .eq("status", "diajukan");
    if (error) {
      setBusy(false);
      toast.error(rkasErrorMessage(error.message));
      return;
    }
    toast.success(parsed.data.status === "disetujui" ? "RKAS disetujui" : "RKAS ditolak dan dikembalikan ke Operator");
    await logActivity(ctx, parsed.data.status === "disetujui" ? "Menyetujui RKAS" : "Menolak RKAS", "RKAS", {
      tahun,
      catatan: parsed.data.catatan || null,
    });
    await queryClient.invalidateQueries({ queryKey: ["rkas", schoolId, tahun] });
    setBusy(false);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Periksa RKAS {tahun}</DialogTitle>
          <DialogDescription>Keputusan dan catatan akan tersimpan serta terlihat oleh Operator.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="review-status">Keputusan</Label>
            <select id="review-status" name="status" value={status} onChange={(event) => setStatus(event.target.value as "disetujui" | "ditolak")} className="h-9 w-full rounded-md border bg-card px-3 text-sm">
              <option value="disetujui">Setujui RKAS</option>
              <option value="ditolak">Tolak dan minta perbaikan</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="review-note">Catatan {status === "ditolak" ? "(wajib)" : "(opsional)"}</Label>
            <Textarea id="review-note" name="catatan" maxLength={2000} placeholder={status === "ditolak" ? "Jelaskan bagian yang perlu diperbaiki…" : "Tambahkan catatan persetujuan bila perlu…"} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Batal</Button>
            <Button type="submit" variant={status === "ditolak" ? "destructive" : "default"} disabled={busy}>
              {busy ? "Menyimpan…" : status === "ditolak" ? "Tolak RKAS" : "Setujui RKAS"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
