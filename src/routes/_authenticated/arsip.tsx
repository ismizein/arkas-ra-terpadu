import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FileText, FolderArchive, Paperclip, Plus, Search, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { logActivity, sessionQuery } from "@/lib/session";
import { documentSchema } from "@/lib/finance";
import { tanggal } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type DocumentRow = Database["public"]["Tables"]["documents"]["Row"];
const documentsQuery = (schoolId: string) => queryOptions({ queryKey: ["documents", schoolId], enabled: Boolean(schoolId), queryFn: async () => {
  const { data, error } = await supabase.from("documents").select("*").eq("school_id", schoolId).order("tanggal", { ascending: false }).limit(500);
  if (error) throw error;
  return data;
} });

export const Route = createFileRoute("/_authenticated/arsip")({ component: ArsipPage, head: () => ({ meta: [
  { title: "Arsip Dokumen — ARKAS RA" }, { name: "description", content: "Unggah, cari, dan kelola SK, kuitansi, nota, serta laporan sekolah." },
  { property: "og:title", content: "Arsip Dokumen — ARKAS RA" }, { property: "og:description", content: "Arsip dokumen keuangan dan sekolah dalam satu tempat." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
] }) });

function ArsipPage() {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const schoolId = ctx?.schoolId ?? "";
  const canEdit = !!ctx && (ctx.roles.includes("operator") || ctx.roles.includes("bendahara"));
  const { data: rows = [], isLoading, isError, refetch } = useQuery(documentsQuery(schoolId));
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("semua");
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<DocumentRow | null>(null);
  const queryClient = useQueryClient();
  const filtered = rows.filter((row) => (category === "semua" || row.kategori === category) && row.judul.toLowerCase().includes(query.toLowerCase()));
  const del = useMutation({ mutationFn: async (row: DocumentRow) => {
    const { error } = await supabase.from("documents").delete().eq("id", row.id); if (error) throw error;
    await supabase.storage.from("dokumen").remove([row.file_path]);
  }, onSuccess: async () => { setDeleting(null); toast.success("Dokumen dihapus"); await queryClient.invalidateQueries({ queryKey: ["documents", schoolId] }); }, onError: () => toast.error("Dokumen gagal dihapus") });

  async function openFile(path: string) {
    const { data, error } = await supabase.storage.from("dokumen").createSignedUrl(path, 300);
    if (error || !data) { toast.error("Dokumen tidak dapat dibuka"); return; }
    window.open(data.signedUrl, "_blank", "noopener");
  }

  return <div className="space-y-6">
    <div className="flex items-start justify-between gap-3"><div><h1 className="text-2xl font-bold">Arsip Dokumen</h1><p className="text-sm text-muted-foreground">SK, kuitansi, nota, laporan, dan dokumen pendukung</p></div>{canEdit && <Button onClick={() => setOpen(true)}><Plus className="size-4" /> Unggah</Button>}</div>
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"><div className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input aria-label="Cari dokumen" className="pl-9" placeholder="Cari judul dokumen…" value={query} onChange={(event) => setQuery(event.target.value)} /></div><select aria-label="Filter kategori" className="h-9 rounded-md border bg-card px-3 text-sm" value={category} onChange={(event) => setCategory(event.target.value)}><option value="semua">Semua kategori</option>{["SK", "Kuitansi", "Nota", "Laporan", "Lainnya"].map((item) => <option key={item}>{item}</option>)}</select></div>
    {isError && <div role="alert" className="rounded-xl border border-destructive p-4 text-sm">Arsip gagal dimuat. <Button variant="link" onClick={() => void refetch()}>Coba lagi</Button></div>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {isLoading && <p className="text-sm text-muted-foreground">Memuat arsip…</p>}
      {!isLoading && filtered.length === 0 && <div className="col-span-full rounded-2xl border border-dashed bg-card p-10 text-center"><FolderArchive className="mx-auto size-9 text-muted-foreground" /><p className="mt-3 text-sm text-muted-foreground">Belum ada dokumen yang cocok.</p></div>}
      {filtered.map((row) => <article key={row.id} className="rounded-2xl border bg-card p-4"><div className="flex items-start justify-between gap-3"><FileText className="size-6 text-primary" /><Badge variant="secondary">{row.kategori}</Badge></div><h2 className="mt-3 font-semibold">{row.judul}</h2><p className="mt-1 text-xs text-muted-foreground">{tanggal(row.tanggal)}</p><div className="mt-4 flex gap-2 border-t pt-3"><Button size="sm" variant="outline" onClick={() => void openFile(row.file_path)}><Paperclip className="size-4" /> Buka</Button>{canEdit && <Button size="sm" variant="outline" aria-label={`Hapus ${row.judul}`} onClick={() => setDeleting(row)}><Trash2 className="size-4 text-destructive" /></Button>}</div></article>)}
    </div>
    {open && <DocumentDialog schoolId={schoolId} onClose={() => setOpen(false)} />}
    <AlertDialog open={!!deleting} onOpenChange={(openState) => !openState && !del.isPending && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Hapus dokumen?</AlertDialogTitle><AlertDialogDescription>{deleting?.judul} dan berkasnya akan dihapus permanen.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={(event) => { event.preventDefault(); if (deleting) del.mutate(deleting); }}>Hapus</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}

function DocumentDialog({ schoolId, onClose }: { schoolId: string; onClose: () => void }) {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!ctx) return;
    const formElement = event.currentTarget; const form = new FormData(formElement);
    const parsed = documentSchema.safeParse({ judul: form.get("judul"), kategori: form.get("kategori"), tanggal: form.get("tanggal") });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Data tidak valid"); return; }
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) { toast.error("Pilih berkas terlebih dahulu"); return; }
    if (file.size > 10 * 1024 * 1024 || (!file.type.startsWith("image/") && file.type !== "application/pdf")) { toast.error("Berkas harus foto/PDF maksimal 10 MB"); return; }
    setBusy(true);
    const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
    const path = `${schoolId}/arsip/${crypto.randomUUID()}.${ext}`;
    const upload = await supabase.storage.from("dokumen").upload(path, file);
    if (upload.error) { setBusy(false); toast.error("Berkas gagal diunggah"); return; }
    const { error } = await supabase.from("documents").insert({ ...parsed.data, school_id: schoolId, file_path: path, created_by: ctx.userId });
    if (error) { await supabase.storage.from("dokumen").remove([path]); setBusy(false); toast.error("Arsip gagal disimpan"); return; }
    await logActivity(ctx, "Mengunggah dokumen", "Arsip", { judul: parsed.data.judul, kategori: parsed.data.kategori });
    await queryClient.invalidateQueries({ queryKey: ["documents", schoolId] });
    toast.success("Dokumen tersimpan"); setBusy(false); onClose();
  }
  return <Dialog open onOpenChange={(open) => !open && !busy && onClose()}><DialogContent><DialogHeader><DialogTitle>Unggah Dokumen</DialogTitle></DialogHeader><form onSubmit={submit} className="space-y-4"><div className="space-y-1.5"><Label htmlFor="d-title">Judul</Label><Input id="d-title" name="judul" required minLength={3} maxLength={200} /></div><div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label htmlFor="d-category">Kategori</Label><select id="d-category" name="kategori" className="h-9 w-full rounded-md border bg-card px-3 text-sm">{["SK", "Kuitansi", "Nota", "Laporan", "Lainnya"].map((item) => <option key={item}>{item}</option>)}</select></div><div className="space-y-1.5"><Label htmlFor="d-date">Tanggal</Label><Input id="d-date" name="tanggal" type="date" required /></div></div><div className="space-y-1.5"><Label htmlFor="d-file">Berkas foto/PDF</Label><Input id="d-file" name="file" type="file" accept="image/*,application/pdf" required /></div><DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Batal</Button><Button type="submit" disabled={busy}>{busy ? "Mengunggah…" : "Simpan Dokumen"}</Button></DialogFooter></form></DialogContent></Dialog>;
}
