import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Copy, ExternalLink, Link2, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { logActivity, sessionQuery } from "@/lib/session";
import { tanggal } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type Share = Database["public"]["Tables"]["report_shares"]["Row"];
const sharesQuery = (schoolId: string) => queryOptions({ queryKey: ["report-shares", schoolId], enabled: Boolean(schoolId), queryFn: async () => {
  const { data, error } = await supabase.from("report_shares").select("*").eq("school_id", schoolId).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return data;
} });

export function ReportShares({ schoolId }: { schoolId: string }) {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const queryClient = useQueryClient();
  const { data: school } = useQuery({
    queryKey: ["school-budget-year", schoolId],
    queryFn: async () => {
      const { data, error } = await supabase.from("schools").select("tahun_anggaran").eq("id", schoolId).single();
      if (error) throw error;
      return data;
    },
  });
  const tahun = school?.tahun_anggaran ?? new Date().getFullYear();
  const { data: shares = [], isLoading } = useQuery(sharesQuery(schoolId));
  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState<Share | null>(null);
  const revoke = useMutation({ mutationFn: async (share: Share) => {
    const { error } = await supabase.from("report_shares").update({ revoked_at: new Date().toISOString() }).eq("id", share.id).is("revoked_at", null); if (error) throw error;
  }, onSuccess: async (_, share) => {
    setRevoking(null); toast.success("Tautan berbagi dicabut");
    if (ctx) await logActivity(ctx, "Mencabut tautan laporan", "Akses Eksternal", { tahun: share.tahun });
    await queryClient.invalidateQueries({ queryKey: ["report-shares", schoolId] });
  }, onError: () => toast.error("Tautan gagal dicabut") });

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!ctx) return;
    const form = new FormData(event.currentTarget);
    const label = String(form.get("label") ?? "").trim();
    const expiry = String(form.get("expiresAt") ?? "");
    if (label.length < 3) { toast.error("Nama penerima minimal 3 karakter"); return; }
    setBusy(true);
    const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll("-", "");
    const { error } = await supabase.from("report_shares").insert({ school_id: schoolId, tahun, label, token, expires_at: expiry ? new Date(`${expiry}T23:59:59`).toISOString() : null, created_by: ctx.userId });
    if (error) { setBusy(false); toast.error("Tautan gagal dibuat"); return; }
    await logActivity(ctx, "Membuat tautan laporan", "Akses Eksternal", { tahun, penerima: label });
    await queryClient.invalidateQueries({ queryKey: ["report-shares", schoolId] });
    setBusy(false); toast.success("Tautan verifikator dibuat"); event.currentTarget.reset();
  }

  async function copy(token: string) {
    await navigator.clipboard.writeText(`${window.location.origin}/ringkasan/${token}`);
    toast.success("Tautan disalin");
  }

  return <section className="space-y-4"><div><h2 className="text-lg font-semibold">Bagikan Ringkasan Verifikator</h2><p className="text-sm text-muted-foreground">Pihak eksternal dapat membaca tanpa login. Cabut tautan kapan saja untuk menghentikan akses.</p></div>
    <form onSubmit={create} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-3"><div className="space-y-1.5"><Label htmlFor="share-label">Nama penerima/keperluan</Label><Input id="share-label" name="label" defaultValue="Verifikator Kemenag" required minLength={3} maxLength={150} /></div><div className="space-y-1.5"><Label htmlFor="share-expiry">Berlaku sampai (opsional)</Label><Input id="share-expiry" name="expiresAt" type="date" /></div><div className="flex items-end"><Button className="w-full" disabled={busy}><Plus className="size-4" />{busy ? "Membuat…" : `Buat Tautan ${tahun}`}</Button></div></form>
    <div className="space-y-3">{isLoading && <p className="text-sm text-muted-foreground">Memuat tautan…</p>}{!isLoading && shares.length === 0 && <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Belum ada tautan berbagi.</p>}{shares.map((share) => {
      const expired = !!share.expires_at && new Date(share.expires_at).getTime() <= Date.now();
      const active = !share.revoked_at && !expired;
      return <article key={share.id} className="rounded-2xl border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Link2 className="size-4 text-primary" /><h3 className="font-medium">{share.label}</h3><Badge variant={active ? "secondary" : "outline"}>{share.revoked_at ? "Dicabut" : expired ? "Kedaluwarsa" : "Aktif"}</Badge></div><p className="mt-1 text-xs text-muted-foreground">Tahun {share.tahun} · {share.expires_at ? `Berlaku sampai ${tanggal(share.expires_at)}` : "Tanpa batas waktu"}</p></div><div className="flex flex-wrap gap-2">{active && <><Button size="sm" variant="outline" onClick={() => void copy(share.token)}><Copy className="size-4" /> Salin</Button><Link to="/ringkasan/$token" params={{ token: share.token }} target="_blank"><Button size="sm" variant="outline"><ExternalLink className="size-4" /> Buka</Button></Link><Button size="sm" variant="outline" onClick={() => setRevoking(share)}><Trash2 className="size-4 text-destructive" /> Cabut</Button></>}</div></div></article>;
    })}</div>
    <AlertDialog open={!!revoking} onOpenChange={(open) => !open && !revoke.isPending && setRevoking(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Cabut tautan ini?</AlertDialogTitle><AlertDialogDescription>Penerima {revoking?.label} tidak akan lagi dapat membuka ringkasan melalui tautan tersebut.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel><AlertDialogAction disabled={revoke.isPending} onClick={(event) => { event.preventDefault(); if (revoking) revoke.mutate(revoking); }}>Cabut Tautan</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
