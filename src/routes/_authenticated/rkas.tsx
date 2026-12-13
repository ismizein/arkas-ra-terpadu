import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Wallet,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { logActivity, sessionQuery } from "@/lib/session";
import { rupiah, tanggal } from "@/lib/format";
import {
  canSubmitRkas,
  rkasErrorMessage,
  STANDAR_SNP,
  STATUS_LABEL,
  totalRencana,
  type ActivityWithItems,
  type RkasActivity,
  type RkasDetail,
  type RkasItem,
  type RkasStatus,
} from "@/lib/rkas";
import { ActivityDialog, ItemDialog, ReviewDialog } from "@/components/app/rkas-dialogs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const ACTIVITIES_PER_PAGE = 5;

type DeleteTarget =
  | { kind: "activity"; id: string; label: string }
  | { kind: "item"; id: string; label: string };

const schoolBudgetQuery = (schoolId: string) => queryOptions({
  queryKey: ["school-budget-year", schoolId],
  enabled: Boolean(schoolId),
  queryFn: async () => {
    const { data, error } = await supabase.from("schools").select("tahun_anggaran").eq("id", schoolId).single();
    if (error) throw error;
    return data;
  },
});

const receiptsForRkasQuery = (schoolId: string) => queryOptions({
  queryKey: ["receipts", schoolId],
  enabled: Boolean(schoolId),
  queryFn: async () => {
    const { data, error } = await supabase.from("fund_receipts").select("id, tahun, jumlah").eq("school_id", schoolId);
    if (error) throw error;
    return data;
  },
});

const rkasYearsQuery = (schoolId: string) => queryOptions({
  queryKey: ["rkas-years", schoolId],
  enabled: Boolean(schoolId),
  queryFn: async () => {
    const { data, error } = await supabase.from("rkas").select("tahun").eq("school_id", schoolId).order("tahun", { ascending: false });
    if (error) throw error;
    return data;
  },
});

const rkasQuery = (schoolId: string, tahun: number) => queryOptions({
  queryKey: ["rkas", schoolId, tahun],
  enabled: Boolean(schoolId && tahun),
  queryFn: async (): Promise<RkasDetail | null> => {
    const { data, error } = await supabase
      .from("rkas")
      .select("*, activities:rkas_activities(*, items:rkas_items(*))")
      .eq("school_id", schoolId)
      .eq("tahun", tahun)
      .maybeSingle();
    if (error) throw error;
    return data as RkasDetail | null;
  },
});

export const Route = createFileRoute("/_authenticated/rkas")({
  component: RkasPage,
  head: () => ({
    meta: [
      { title: "Perencanaan RKAS — ARKAS RA" },
      { name: "description", content: "Susun kegiatan dan rincian RKAS, pantau batas dana, lalu ajukan kepada Kepala RA untuk disetujui." },
      { property: "og:title", content: "Perencanaan RKAS — ARKAS RA" },
      { property: "og:description", content: "Perencanaan dan persetujuan RKAS RA dengan validasi dana tersedia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function RkasPage() {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const schoolId = ctx?.schoolId ?? "";
  const queryClient = useQueryClient();
  const { data: school } = useQuery(schoolBudgetQuery(schoolId));
  const { data: receipts = [], isError: receiptsError, refetch: refetchReceipts } = useQuery(receiptsForRkasQuery(schoolId));
  const { data: savedYears = [] } = useQuery(rkasYearsQuery(schoolId));
  const [chosenYear, setChosenYear] = useState<number | null>(null);
  const tahun = chosenYear ?? school?.tahun_anggaran ?? new Date().getFullYear();
  const { data: rkas, isLoading, isError, refetch } = useQuery(rkasQuery(schoolId, tahun));
  const [query, setQuery] = useState("");
  const [standar, setStandar] = useState("semua");
  const [page, setPage] = useState(1);
  const [editingActivity, setEditingActivity] = useState<RkasActivity | "new" | null>(null);
  const [editingItem, setEditingItem] = useState<{ activity: ActivityWithItems; row: RkasItem | null } | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const canOperate = !!ctx?.roles.includes("operator");
  const canReview = !!ctx?.roles.includes("kepala");
  const editable = canOperate && !!rkas && (rkas.status === "draft" || rk as.status === "ditolak");
  const activities = useMemo<ActivityWithItems[]>(() => {
    return (rkas?.activities ?? [])
      .map((activity) => ({ ...activity, items: [...activity.items].sort((a, b) => a.created_at.localeCompare(b.created_at)) }))
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  }, [rkas]);
  const items = useMemo(() => activities.flatMap((activity) => activity.items), [activities]);
  const planned = totalRencana(items);
  const available = receipts.filter((receipt) => receipt.tahun === tahun).reduce((sum, receipt) => sum + Number(receipt.jumlah), 0);
  const remaining = available - planned;
  const percentage = available > 0 ? Math.min(100, (planned / available) * 100) : 0;
  const years = useMemo(() => {
    return [...new Set([tahun, ...receipts.map((receipt) => receipt.tahun), ...savedYears.map((row) => row.tahun)])].sort((a, b) => b - a);
  }, [tahun, receipts, savedYears]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return activities.filter((activity) => {
      const matchesStandard = standar === "semua" || activity.standar === standar;
      const text = `${activity.nama} ${activity.komponen} ${activity.items.map((item) => item.uraian).join(" ")}`.toLowerCase();
      return matchesStandard && (!needle || text.includes(needle));
    });
  }, [activities, query, standar]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / ACTIVITIES_PER_PAGE));
  const currentPage = Math.min(page, pageCount);
  const shown = filtered.slice((currentPage - 1) * ACTIVITIES_PER_PAGE, currentPage * ACTIVITIES_PER_PAGE);
  const status = (rkas?.status ?? "draft") as RkasStatus;
  const submittable = !!rkas && canSubmitRkas(rkas.status, planned, available, items.length);

  async function invalidateRkas() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["rkas", schoolId, tahun] }),
      queryClient.invalidateQueries({ queryKey: ["rkas-years", schoolId] }),
    ]);
  }

  const createRkas = useMutation({
    mutationFn: async () => {
      if (!ctx?.schoolId) throw new Error("Sekolah tidak ditemukan");
      const { error } = await supabase.from("rkas").insert({ school_id: ctx.schoolId, tahun, status: "draft", created_by: ctx.userId });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(`RKAS ${tahun} dibuat sebagai Draft`);
      if (ctx) await logActivity(ctx, "Membuat RKAS", "RKAS", { tahun });
      await invalidateRkas();
    },
    onError: (error) => toast.error(rkasErrorMessage(error.message)),
  });

  const submitRkas = useMutation({
    mutationFn: async () => {
      if (!rkas) throw new Error("RKAS tidak ditemukan");
      const { error } = await supabase.from("rkas").update({ status: "diajukan" }).eq("id", rkas.id).eq("status", rkas.status);
      if (error) throw error;
    },
    onSuccess: async () => {
      setSubmitOpen(false);
      toast.success("RKAS diajukan kepada Kepala RA");
      if (ctx) await logActivity(ctx, "Mengajukan RKAS", "RKAS", { tahun, total: planned });
      await invalidateRkas();
    },
    onError: (error) => toast.error(rkasErrorMessage(error.message)),
  });

  const deleteTarget = useMutation({
    mutationFn: async (target: DeleteTarget) => {
      const { error } = target.kind === "activity"
        ? await supabase.from("rkas_activities").delete().eq("id", target.id)
        : await supabase.from("rkas_items").delete().eq("id", target.id);
      if (error) throw error;
    },
    onSuccess: async (_, target) => {
      setDeleting(null);
      toast.success(target.kind === "activity" ? "Kegiatan dan seluruh rinciannya dihapus" : "Rincian dihapus");
      if (ctx) await logActivity(ctx, target.kind === "activity" ? "Menghapus kegiatan RKAS" : "Menghapus rincian RKAS", "RKAS", { tahun, nama: target.label });
      await invalidateRkas();
    },
    onError: (error) => toast.error(rkasErrorMessage(error.message)),
  });

  function changeYear(value: string) {
    setChosenYear(Number(value));
    setPage(1);
    setQuery("");
    setStandar("semua");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Perencanaan RKAS</h1>
          <p className="text-sm text-muted-foreground">Rencana Kegiatan dan Anggaran Sekolah berbasis dana yang tersedia</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Tahun anggaran</span>
          <select aria-label="Tahun anggaran RKAS" value={tahun} onChange={(event) => changeYear(event.target.value)} className="h-9 rounded-md border bg-card px-3 text-sm font-medium">
            {years.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>
      </div>

      {(isError || receiptsError) && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive bg-card p-4">
          <p className="text-sm">Data RKAS atau dana gagal dimuat. Periksa koneksi lalu coba lagi.</p>
          <Button variant="outline" size="sm" onClick={() => { void refetch(); void refetchReceipts(); }}>Coba lagi</Button>
        </div>
      )}

      <section aria-label="Ringkasan anggaran" className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-primary p-4 text-primary-foreground">
          <div className="flex items-center gap-2 text-sm opacity-90"><Wallet className="size-4" /> Dana tersedia {tahun}</div>
          <div className="mt-1 text-xl font-bold">{rupiah(available)}</div>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><ClipboardList className="size-4" /> Total rencana</div>
          <div className="mt-1 text-xl font-bold">{rupiah(planned)}</div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percentage}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{percentage.toFixed(1)}% dari dana tersedia</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <div className="text-sm text-muted-foreground">Sisa dana</div>
          <div className={`mt-1 text-xl font-bold ${remaining < 0 ? "text-destructive" : ""}`}>{rupiah(remaining)}</div>
          <p className="mt-1 text-xs text-muted-foreground">Belum termasuk realisasi belanja</p>
        </div>
      </section>

      {remaining < 0 && (
        <div role="alert" className="flex gap-3 rounded-2xl border border-destructive bg-destructive/10 p-4 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <p>Total rencana melebihi dana tersedia sebesar {rupiah(Math.abs(remaining))}. Kurangi rincian atau tambah penerimaan sebelum mengajukan RKAS.</p>
        </div>
      )}

      {isLoading && <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">Memuat RKAS…</div>}

      {!isLoading && !isError && !rkas && (
        <div className="rounded-3xl border border-dashed bg-card px-6 py-12 text-center">
          <ClipboardList className="mx-auto size-10 text-muted-foreground" />
          <h2 className="mt-4 text-lg font-semibold">RKAS {tahun} belum dibuat</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Mulai dengan membuat Draft, lalu tambahkan kegiatan dan rincian belanja sesuai dana yang diterima.</p>
          {canOperate ? (
            <Button className="mt-5" disabled={createRkas.isPending} onClick={() => createRkas.mutate()}>
              <Plus className="size-4" /> {createRkas.isPending ? "Membuat…" : `Buat RKAS ${tahun}`}
            </Button>
          ) : <p className="mt-4 text-sm text-muted-foreground">Operator Sekolah perlu membuat RKAS terlebih dahulu.</p>}
        </div>
      )}

      {rkas && (
        <>
          <section className="rounded-2xl border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">RKAS Tahun {rkas.tahun}</h2>
                  <Badge variant={status === "disetujui" ? "default" : status === "ditolak" ? "destructive" : status === "diajukan" ? "secondary" : "outline"}>
                    {STATUS_LABEL[status]}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{activities.length} kegiatan · {items.length} rincian belanja</p>
                {rkas.submitted_at && <p className="mt-2 text-xs text-muted-foreground">Diajukan {tanggal(rkas.submitted_at)}</p>}
                {rkas.reviewed_at && <p className="mt-1 text-xs text-muted-foreground">Ditinjau {tanggal(rkas.reviewed_at)}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {editable && (
                  <Button variant="outline" onClick={() => setEditingActivity("new")}><Plus className="size-4" /> Tambah Kegiatan</Button>
                )}
                {editable && (
                  <Button disabled={!submittable || submitRkas.isPending} onClick={() => setSubmitOpen(true)}><Send className="size-4" /> Ajukan ke Kepala RA</Button>
                )}
                {canReview && rkas.status === "diajukan" && (
                  <Button onClick={() => setReviewOpen(true)}><ClipboardCheck className="size-4" /> Periksa & Putuskan</Button>
                )}
                {rkas.status === "disetujui" && <span className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="size-5 text-primary" /> RKAS terkunci dan siap untuk realisasi</span>}
              </div>
            </div>
            {editable && items.length === 0 && <p className="mt-3 text-xs text-muted-foreground">Tambahkan kegiatan dan minimal satu rincian untuk dapat mengajukan RKAS.</p>}
            {rkas.catatan_persetujuan && (
              <div className="mt-4 rounded-xl bg-muted p-4 text-sm">
                <strong>Catatan Kepala RA</strong>
                <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{rkas.catatan_persetujuan}</p>
              </div>
            )}
            {!editable && !canReview && rkas.status !== "disetujui" && <p className="mt-3 text-xs text-muted-foreground">Anda dapat melihat RKAS; penyusunan dilakukan Operator dan persetujuan dilakukan Kepala RA.</p>}
          </section>

          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input aria-label="Cari kegiatan atau rincian" placeholder="Cari kegiatan atau rincian…" className="pl-9" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
            </div>
            <select aria-label="Filter standar" value={standar} onChange={(event) => { setStandar(event.target.value); setPage(1); }} className="h-9 rounded-md border bg-card px-3 text-sm">
              <option value="semua">Semua standar</option>
              {STANDAR_SNP.map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>

          <div className="space-y-4">
            {shown.length === 0 && <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">{activities.length === 0 ? "Belum ada kegiatan. Operator dapat menambahkan kegiatan pertama." : "Tidak ada kegiatan yang cocok dengan pencarian atau filter."}</div>}
            {shown.map((activity) => {
              const activityTotal = totalRencana(activity.items);
              return (
                <article key={activity.id} className="overflow-hidden rounded-2xl border bg-card">
                  <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="secondary">{activity.standar}</Badge>
                        <Badge variant="outline">{activity.komponen}</Badge>
                      </div>
                      <h3 className="mt-3 font-semibold">{activity.nama}</h3>
                      {activity.deskripsi && <p className="mt-1 text-sm text-muted-foreground">{activity.deskripsi}</p>}
                      <p className="mt-3 text-lg font-bold">{rupiah(activityTotal)}</p>
                    </div>
                    {editable && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" aria-label={`Ubah kegiatan ${activity.nama}`} onClick={() => setEditingActivity(activity)}><Pencil className="size-4" /></Button>
                        <Button size="icon" variant="ghost" aria-label={`Hapus kegiatan ${activity.nama}`} onClick={() => setDeleting({ kind: "activity", id: activity.id, label: activity.nama })}><Trash2 className="size-4 text-destructive" /></Button>
                      </div>
                    )}
                  </div>

                  <div className="border-t">
                    {activity.items.length === 0 ? (
                      <p className="p-4 text-sm text-muted-foreground">Belum ada rincian belanja.</p>
                    ) : (
                      <>
                        <div className="divide-y md:hidden">
                          {activity.items.map((item) => (
                            <div key={item.id} className="p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="font-medium">{item.uraian}</p>
                                  <p className="mt-1 text-xs text-muted-foreground">{item.volume} {item.satuan} × {rupiah(Number(item.harga_satuan))}</p>
                                  <p className="mt-2 font-semibold">{rupiah(Number(item.total ?? 0))}</p>
                                </div>
                                {editable && <ItemActions activity={activity} item={item} onEdit={() => setEditingItem({ activity, row: item })} onDelete={() => setDeleting({ kind: "item", id: item.id, label: item.uraian })} />}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="hidden overflow-x-auto md:block">
                          <table className="w-full text-sm">
                            <thead className="bg-muted text-left text-muted-foreground">
                              <tr><th className="p-3">Uraian</th><th className="p-3 text-right">Volume</th><th className="p-3">Satuan</th><th className="p-3 text-right">Harga satuan</th><th className="p-3 text-right">Total</th>{editable && <th className="p-3" />}</tr>
                            </thead>
                            <tbody>
                              {activity.items.map((item) => (
                                <tr key={item.id} className="border-t">
                                  <td className="p-3">{item.uraian}</td>
                                  <td className="p-3 text-right">{item.volume}</td>
                                  <td className="p-3">{item.satuan}</td>
                                  <td className="p-3 text-right whitespace-nowrap">{rupiah(Number(item.harga_satuan))}</td>
                                  <td className="p-3 text-right font-medium whitespace-nowrap">{rupiah(Number(item.total ?? 0))}</td>
                                  {editable && <td className="p-3"><ItemActions activity={activity} item={item} onEdit={() => setEditingItem({ activity, row: item })} onDelete={() => setDeleting({ kind: "item", id: item.id, label: item.uraian })} /></td>}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                    {editable && (
                      <div className="border-t p-3">
                        <Button size="sm" variant="ghost" onClick={() => setEditingItem({ activity, row: null })}><Plus className="size-4" /> Tambah Rincian</Button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {filtered.length > ACTIVITIES_PER_PAGE && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{filtered.length} kegiatan</span>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Sebelumnya</Button>
                <span>{currentPage} / {pageCount}</span>
                <Button size="sm" variant="outline" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>Berikutnya <ChevronRight className="size-4" /></Button>
              </div>
            </div>
          )}
        </>
      )}

      {editingActivity && rkas && schoolId && (
        <ActivityDialog key={editingActivity === "new" ? "new" : editingActivity.id} rkasId={rkas.id} schoolId={schoolId} tahun={tahun} row={editingActivity === "new" ? null : editingActivity} onClose={() => setEditingActivity(null)} />
      )}
      {editingItem && <ItemDialog key={editingItem.row?.id ?? `new-${editingItem.activity.id}`} activity={editingItem.activity} row={editingItem.row} planned={planned} available={available} onClose={() => setEditingItem(null)} />}
      {reviewOpen && rkas && <ReviewDialog rkasId={rkas.id} schoolId={schoolId} tahun={tahun} onClose={() => setReviewOpen(false)} />}

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && !deleteTarget.isPending && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleting?.kind === "activity" ? "Hapus kegiatan ini?" : "Hapus rincian ini?"}</AlertDialogTitle>
            <AlertDialogDescription>{deleting?.kind === "activity" ? `${deleting.label} dan seluruh rincian belanjanya akan dihapus permanen.` : `${deleting?.label ?? "Rincian"} akan dihapus permanen dari RKAS.`}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteTarget.isPending}>Batal</AlertDialogCancel>
            <AlertDialogAction disabled={deleteTarget.isPending} onClick={(event) => { event.preventDefault(); if (deleting) deleteTarget.mutate(deleting); }}>{deleteTarget.isPending ? "Menghapus…" : "Hapus"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={submitOpen} onOpenChange={(open) => !open && !submitRkas.isPending && setSubmitOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ajukan RKAS {tahun}?</AlertDialogTitle>
            <AlertDialogDescription>Total rencana {rupiah(planned)} dari dana tersedia {rupiah(available)}. Setelah diajukan, kegiatan dan rincian terkunci sampai Kepala RA memberi keputusan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitRkas.isPending}>Periksa lagi</AlertDialogCancel>
            <AlertDialogAction disabled={submitRkas.isPending} onClick={(event) => { event.preventDefault(); submitRkas.mutate(); }}>{submitRkas.isPending ? "Mengajukan…" : "Ya, Ajukan"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ItemActions({ activity, item, onEdit, onDelete }: { activity: ActivityWithItems; item: RkasItem; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex shrink-0 justify-end gap-1">
      <Button size="icon" variant="ghost" aria-label={`Ubah rincian ${item.uraian} pada ${activity.nama}`} onClick={onEdit}><Pencil className="size-4" /></Button>
      <Button size="icon" variant="ghost" aria-label={`Hapus rincian ${item.uraian} pada ${activity.nama}`} onClick={onDelete}><Trash2 className="size-4 text-destructive" /></Button>
    </div>
  );
}
