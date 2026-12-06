import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type AppRole = Database["public"]["Enums"]["app_role"];

export const ROLE_LABEL: Record<AppRole, string> = {
  operator: "Operator Sekolah",
  kepala: "Kepala RA",
  bendahara: "Bendahara",
  pengawas: "Pengawas/Verifikator",
};

export type SessionCtx = {
  userId: string;
  email: string;
  fullName: string;
  schoolId: string | null;
  schoolName: string | null;
  roles: AppRole[];
};

export const sessionQuery = queryOptions({
  queryKey: ["session-ctx"],
  queryFn: async (): Promise<SessionCtx | null> => {
    const { data: u } = await supabase.auth.getUser();
    const user = u.user;
    if (!user) return null;
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, school_id")
      .eq("id", user.id)
      .maybeSingle();
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role, school_id, expires_at")
      .eq("user_id", user.id);
    const now = Date.now();
    const active = (roles ?? []).filter(
      (r) => r.school_id === profile?.school_id && (!r.expires_at || new Date(r.expires_at).getTime() > now),
    );
    let schoolName: string | null = null;
    if (profile?.school_id) {
      const { data: s } = await supabase.from("schools").select("nama").eq("id", profile.school_id).maybeSingle();
      schoolName = s?.nama ?? null;
    }
    return {
      userId: user.id,
      email: user.email ?? "",
      fullName: profile?.full_name ?? "",
      schoolId: profile?.school_id ?? null,
      schoolName,
      roles: active.map((r) => r.role),
    };
  },
});

export async function logActivity(
  ctx: SessionCtx,
  action: string,
  entity: string,
  details: Record<string, string | number | boolean | null> = {},
) {
  if (!ctx.schoolId) return;
  await supabase.from("activity_logs").insert({
    school_id: ctx.schoolId,
    user_id: ctx.userId,
    user_name: ctx.fullName || ctx.email,
    action,
    entity,
    details,
  });
}
