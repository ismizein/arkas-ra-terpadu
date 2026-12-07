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
  ["nama", "Nama RA"], ["npsn", "NPSN"], ["kepala_nama", "Nama Kepala RA"], ["kepala_nip", "NIP Kepala RA"],
  ["bendahara_nama", "Nama Bendahara"], ["bendahara_nip", "NIP Bendahara"], ["jumlah_siswa", "Jumlah peserta didik"],
  ["tahun_anggaran", "Tahun anggaran aktif"],
] as const;

export function SchoolProfile({ ctx }: { ctx: SessionCtx }) {
  const schoolId = ctx.schoolId ?? "";
  const { data: s } = useQuery(schoolQuery(schoolId));
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const canEdit = ctx.roles.includes("operator");
  if (!s) return null;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const parsed = profileSchema.safeParse(f);
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Data tidak valid"); return; }
    setBusy(true);
    const { error } = await supabase.from("schools").update({ ...parsed.data, updated_at: new Date().toISOString() }).eq("id", schoolId);
    setBusy(false);
    if (error) { toast.error("Gagal menyimpan profil"); return; }
    toast.success("Profil sekolah disimpan");
    await logActivity(ctx, "Mengubah profil sekolah", "Profil Sekolah");
    void qc.invalidateQueries({ queryKey: ["school", schoolId] });
    void qc.invalidateQueries({ queryKey: ["session-ctx"] });
  }

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Profil Sekolah</h2>
      <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2">
        {FIELDS.map(([k, label]) => (
          <div key={k} className="space-y-1.5">
            <Label htmlFor={`p-${k}`}>{label}</Label>
            <Input id={`p-${k}`} name={k} disabled={!canEdit} defaultValue={String(s[k] ?? "")}
              type={k === "jumlah_siswa" || k === "tahun_anggaran" ? "number" : "text"}
              inputMode={k === "npsn" || k === "jumlah_siswa" || k === "tahun_anggaran" ? "numeric" : undefined} />
          </div>
        ))}
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="p-alamat">Alamat</Label>
          <Textarea id="p-alamat" name="alamat" disabled={!canEdit} defaultValue={s.alamat ?? ""} />
        </div>
        {canEdit && <div className="sm:col-span-2"><Button type="submit" disabled={busy}>{busy ? "Menyimpan…" : "Simpan Profil"}</Button></div>}
      </form>
    </section>
  );
}
