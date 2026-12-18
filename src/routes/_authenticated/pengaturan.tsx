import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { sessionQuery, ROLE_LABEL, logActivity, type AppRole } from "@/lib/session";
import { SchoolProfile } from "@/components/app/school-profile";
import { ReportShares } from "@/components/app/report-shares";
import { createSchoolUser, removeSchoolRole } from "@/lib/users.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/pengaturan")({
  component: Pengaturan,
  head: () => ({
    meta: [
      { title: "Pengaturan — ARKAS RA" },
      { name: "description", content: "Kelola pengguna dan log aktivitas" },
      { property: "og:title", content: "Pengaturan — ARKAS RA" },
      { property: "og:description", content: "Kelola pengguna dan log aktivitas" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const usersQuery = (schoolId: string) =>
  queryOptions({
    queryKey: ["school-users", schoolId],
    queryFn: async () => {
      const { data: roles, error } = await supabase
        .from("user_roles")
        .select("id, user_id, role, expires_at")
        .eq("school_id", schoolId);
      if (error) throw error;
      const { data: profiles } = await supabase.from("profiles").select("id, full_name, email").eq("school_id", schoolId);
      const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
      return (roles ?? []).map((r) => ({ ...r, profile: byId.get(r.user_id) }));
    },
  });

const logsQuery = (schoolId: string) =>
  queryOptions({
    queryKey: ["activity-logs", schoolId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activity_logs")
        .select("id, user_name, action, entity, created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

function Pengaturan() {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  if (!ctx?.schoolId) return null;
  const isOp = ctx.roles.includes("operator");
  const canLogs = isOp || ctx.roles.includes("kepala") || ctx.roles.includes("pengawas");
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Pengaturan</h1>
      <SchoolProfile ctx={ctx} />
      {isOp ? <UsersSection schoolId={ctx.schoolId} /> : (
        <p className="text-sm text-muted-foreground">Pengelolaan pengguna hanya untuk Operator Sekolah.</p>
      )}
      {isOp && <ReportShares schoolId={ctx.schoolId} />}
      {canLogs && <LogsSection schoolId={ctx.schoolId} />}
    </div>
  );
}

type CreateInput = { fullName: string; email: string; password: string; role: AppRole; expiresAt: string | null };

function UsersSection({ schoolId }: { schoolId: string }) {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const qc = useQueryClient();
  const { data: users = [] } = useQuery(usersQuery(schoolId));
  const create = useServerFn(createSchoolUser);
  const remove = useServerFn(removeSchoolRole);
  const [role, setRole] = useState<AppRole>("bendahara");

  const createMut = useMutation({
    mutationFn: (input: { data: CreateInput }) => create(input),
    onSuccess: async (res, vars) => {
      if (!res.ok) { toast.error(res.error); return; }
      toast.success("Pengguna berhasil ditambahkan");
      if (ctx) await logActivity(ctx, "Menambah pengguna", "Pengguna", { email: vars.data.email, peran: vars.data.role });
      void qc.invalidateQueries({ queryKey: ["school-users", schoolId] });
      void qc.invalidateQueries({ queryKey: ["activity-logs", schoolId] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Gagal"),
  });
  const removeMut = useMutation({
    mutationFn: (input: { data: { roleId: string } }) => remove(input),
    onSuccess: async (res) => {
      if (!res.ok) { toast.error(res.error); return; }
      toast.success("Akses dicabut");
      if (ctx) await logActivity(ctx, "Mencabut akses pengguna", "Pengguna");
      void qc.invalidateQueries({ queryKey: ["school-users", schoolId] });
      void qc.invalidateQueries({ queryKey: ["activity-logs", schoolId] });
    },
  });

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const exp = String(f.get("expiresAt") ?? "");
    createMut.mutate({
      data: {
        fullName: String(f.get("fullName") ?? ""),
        email: String(f.get("email") ?? ""),
        password: String(f.get("password") ?? ""),
        role,
        expiresAt: exp ? new Date(exp + "T23:59:59").toISOString() : null,
      },
    });
    e.currentTarget.reset();
  }

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Pengguna Sekolah</h2>
      <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="u-name">Nama lengkap</Label><Input id="u-name" name="fullName" required maxLength={100} /></div>
        <div className="space-y-1.5"><Label htmlFor="u-email">Email</Label><Input id="u-email" name="email" type="email" required /></div>
        <div className="space-y-1.5"><Label htmlFor="u-pass">Kata sandi awal (min. 8)</Label><Input id="u-pass" name="password" type="password" required minLength={8} /></div>
        <div className="space-y-1.5">
          <Label>Peran</Label>
          <Select value={role} onValueChange={(v) => setRole(v as AppRole)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(ROLE_LABEL) as AppRole[]).map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="u-exp">Berlaku sampai (opsional, untuk Pengawas)</Label>
          <Input id="u-exp" name="expiresAt" type="date" />
        </div>
        <div className="flex items-end"><Button type="submit" disabled={createMut.isPending} className="w-full">Tambah Pengguna</Button></div>
      </form>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-muted-foreground">
            <tr><th className="p-3">Nama</th><th className="p-3">Email</th><th className="p-3">Peran</th><th className="p-3">Berlaku</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t">
                <td className="p-3 font-medium">{u.profile?.full_name ?? "-"}</td>
                <td className="p-3">{u.profile?.email ?? "-"}</td>
                <td className="p-3"><Badge variant="secondary">{ROLE_LABEL[u.role]}</Badge></td>
                <td className="p-3">{u.expires_at ? new Date(u.expires_at).toLocaleDateString("id-ID") : "Selamanya"}</td>
                <td className="p-3 text-right">
                  {u.user_id !== ctx?.userId && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild><Button size="sm" variant="outline">Cabut</Button></AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Cabut akses pengguna?</AlertDialogTitle>
                          <AlertDialogDescription>{u.profile?.full_name} tidak akan bisa lagi mengakses data sekolah sebagai {ROLE_LABEL[u.role]}.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Batal</AlertDialogCancel>
                          <AlertDialogAction onClick={() => removeMut.mutate({ data: { roleId: u.id } })}>Cabut</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function LogsSection({ schoolId }: { schoolId: string }) {
  const { data: logs = [] } = useQuery(logsQuery(schoolId));
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Log Aktivitas</h2>
      <div className="divide-y rounded-2xl border bg-card">
        {logs.length === 0 && <p className="p-4 text-sm text-muted-foreground">Belum ada aktivitas.</p>}
        {logs.map((l) => (
          <div key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 p-3 text-sm">
            <div className="min-w-0"><b>{l.user_name}</b> — {l.action} <span className="text-muted-foreground">({l.entity})</span></div>
            <div className="shrink-0 text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString("id-ID")}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
