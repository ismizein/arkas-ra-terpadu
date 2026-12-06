import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const roleEnum = z.enum(["operator", "kepala", "bendahara", "pengawas"]);

async function operatorSchool(supabase: { from: (t: "profiles") => any }, userId: string) {
  const { data } = await supabase.from("profiles").select("school_id").eq("id", userId).maybeSingle();
  const schoolId = (data?.school_id as string | null) ?? null;
  if (!schoolId) throw new Error("Anda belum terdaftar di sekolah.");
  return schoolId;
}

export const createSchoolUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        fullName: z.string().trim().min(2, "Nama minimal 2 huruf").max(100),
        email: z.string().trim().email("Email tidak valid").max(255),
        password: z.string().min(8, "Kata sandi minimal 8 karakter").max(72),
        role: roleEnum,
        expiresAt: z.string().datetime().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const schoolId = await operatorSchool(context.supabase, context.userId);
    const { data: isOp } = await context.supabase.rpc("has_school_role", {
      _user_id: context.userId,
      _school_id: schoolId,
      _role: "operator",
    });
    if (!isOp) throw new Error("Hanya Operator yang dapat menambah pengguna.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName },
    });
    if (error || !created.user) {
      return { ok: false as const, error: error?.message.includes("already") ? "Email sudah terdaftar." : "Gagal membuat akun." };
    }
    const uid = created.user.id;
    await supabaseAdmin.from("profiles").update({ school_id: schoolId, full_name: data.fullName }).eq("id", uid);
    await supabaseAdmin.from("user_roles").insert({ user_id: uid, school_id: schoolId, role: data.role, expires_at: data.expiresAt });
    return { ok: true as const };
  });

export const removeSchoolRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ roleId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const schoolId = await operatorSchool(context.supabase, context.userId);
    const { data: isOp } = await context.supabase.rpc("has_school_role", {
      _user_id: context.userId,
      _school_id: schoolId,
      _role: "operator",
    });
    if (!isOp) throw new Error("Hanya Operator yang dapat mencabut akses.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("user_roles").select("user_id, school_id").eq("id", data.roleId).maybeSingle();
    if (!row || row.school_id !== schoolId) return { ok: false as const, error: "Data tidak ditemukan." };
    if (row.user_id === context.userId) return { ok: false as const, error: "Tidak dapat mencabut akses diri sendiri." };
    await supabaseAdmin.from("user_roles").delete().eq("id", data.roleId);
    return { ok: true as const };
  });
