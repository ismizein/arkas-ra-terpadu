import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { FinanceData } from "@/lib/finance";
import type { RkasDetail } from "@/lib/rkas";

export type SharedReport = {
  label: string;
  tahun: number;
  finance: FinanceData;
};

export const getSharedReport = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ token: z.string().min(32).max(128).regex(/^[a-f0-9]+$/i) }).parse(input))
  .handler(async ({ data }): Promise<SharedReport | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: share, error } = await supabaseAdmin.from("report_shares").select("school_id, tahun, label, expires_at, revoked_at").eq("token", data.token).maybeSingle();
    if (error || !share || share.revoked_at || (share.expires_at && new Date(share.expires_at).getTime() <= Date.now())) return null;
    const [school, receipts, plans, transactions] = await Promise.all([
      supabaseAdmin.from("schools").select("*").eq("id", share.school_id).single(),
      supabaseAdmin.from("fund_receipts").select("*").eq("school_id", share.school_id).eq("tahun", share.tahun).order("tanggal"),
      supabaseAdmin.from("rkas").select("*, activities:rkas_activities(*, items:rkas_items(*))").eq("school_id", share.school_id).eq("tahun", share.tahun),
      supabaseAdmin.from("cash_transactions").select("*, activity:rkas_activities!cash_transactions_activity_fkey(nama, komponen, standar)").eq("school_id", share.school_id).eq("tahun", share.tahun).order("tanggal"),
    ]);
    if (!school.data) return null;
    return {
      label: share.label,
      tahun: share.tahun,
      finance: {
        school: school.data,
        receipts: (receipts.data ?? []).map((row) => ({ ...row, bukti_path: null, created_by: null })),
        plans: ((plans.data ?? []) as RkasDetail[]).map((plan) => ({ ...plan, created_by: null, submitted_by: null, reviewed_by: null })),
        transactions: (transactions.data ?? []).map((row) => ({ ...row, bukti_path: null, created_by: null })) as FinanceData["transactions"],
      },
    };
  });
