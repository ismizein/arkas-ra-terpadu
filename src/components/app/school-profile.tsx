import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { profileSchema } from "@/lib/receipts";
import { logActivity, type SessionCtx } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const schoolQuery = (id: string) =>
  queryOptions({
    queryKey: ["school", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data, error } = await supabase.from("schools").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

const FIELDS = [
  ["nama", "Nama RA"],
  ["npsn", "NPSN"],
  ["kepala_nama", "Nama Kepala RA"],
  ["kepala_nip", "NIP Kepala RA"],
  ["bendahara_nama", "Nama Bendahara"],
  ["bendahara_nip", "NIP Bendahara"],
  ["jumlah_siswa", "Jumlah peserta didik"],
  ["tahun_anggaran", "Tahun anggaran aktif"],
] as const;

export function SchoolProfile({ ctx }: { ctx: SessionCtx }) {
  const schoolId = ctx.schoolId ?? "";
  const { data: s, isLoading, isError, refetch } = useQuery(schoolQuery(schoolId));
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const canEdit = ctx.roles.includes("operator");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const parsed = profileSchema.safeParse(f);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Data tidak valid");
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("schools")
      .update({ ...parsed.data, updated_at: new Date().toISOString() })
      .eq("id", schoolId);
    setBusy(false);
    if (error) {
      toast.error("Gagal menyimpan profil. Periksa koneksi lalu coba lagi.");
      return;
    }
    toast.success("Profil sekolah disimpan");
    await logActivity(ctx, "Mengubah profil sekolah", "Profil Sekolah");
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["school", schoolId] }),
      qc.invalidateQueries({ queryKey: ["session-ctx"] }),
    ]);
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Profil Sekolah</h2>
        <p className="text-sm text-muted-foreground">Identitas RA dan penanggung jawab keuangan sekolah.</p>
      </div>
      {isLoading && <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">Memuat profil sekolah…</p>}
      {isError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
          <p className="text-sm">Profil sekolah gagal dimuat.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>Coba lagi</Button>
        </div>
      )}
      {s && (
        <>
          {!canEdit && <p className="text-sm text-muted-foreground">Hanya Operator Sekolah yang dapat mengubah profil.</p>}
          <form key={s.updated_at} onSubmit={onSubmit} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2">
            {FIELDS.map(([k, label]) => {
              const numeric = k === "jumlah_siswa" || k === "tahun_anggaran";
              const optional = k === "kepala_nip" || k === "bendahara_nip";
              return (
                <div key={k} className="space-y-1.5">
                  <Label htmlFor={`p-${k}`}>{label}{optional && " (opsional)"}</Label>
                  <Input
                    id={`p-${k}`}
                    name={k}
                    disabled={!canEdit || busy}
                    defaultValue={String(s[k] ?? "")}
                    type={numeric ? "number" : "text"}
                    required={!optional}
                    inputMode={k === "npsn" || numeric ? "numeric" : undefined}
                    pattern={k === "npsn" ? "[0-9]{8}" : undefined}
                    maxLength={k === "npsn" ? 8 : k.includes("nip") ? 30 : k === "nama" ? 150 : 100}
                    min={k === "jumlah_siswa" ? 0 : k === "tahun_anggaran" ? 2020 : undefined}
                    max={k === "jumlah_siswa" ? 10000 : k === "tahun_anggaran" ? 2100 : undefined}
                  />
                </div>
              );
            })}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="p-alamat">Alamat</Label>
              <Textarea id="p-alamat" name="alamat" disabled={!canEdit || busy} required minLength={5} maxLength={500} defaultValue={s.alamat ?? ""} />
            </div>
            {canEdit && (
              <div className="sm:col-span-2">
                <Button type="submit" disabled={busy}>{busy ? "Menyimpan…" : "Simpan Profil"}</Button>
              </div>
            )}
          </form>
        </>
      )}
    </section>
  );
}
