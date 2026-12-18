import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { FinanceData } from "@/lib/finance";
import type { RkasDetail } from "@/lib/rkas";

export const financeQuery = (schoolId: string, tahun: number) => queryOptions({
  queryKey: ["finance", schoolId, tahun],
  enabled: Boolean(schoolId && tahun),
  queryFn: async (): Promise<FinanceData> => {
    const [schoolResult, receiptsResult, plansResult, transactionsResult] = await Promise.all([
      supabase.from("schools").select("*").eq("id", schoolId).single(),
      supabase.from("fund_receipts").select("*").eq("school_id", schoolId).eq("tahun", tahun).order("tanggal"),
      supabase.from("rkas").select("*, activities:rkas_activities(*, items:rkas_items(*))").eq("school_id", schoolId).eq("tahun", tahun),
      supabase.from("cash_transactions").select("*, activity:rkas_activities!cash_transactions_activity_fkey(nama, komponen, standar)").eq("school_id", schoolId).eq("tahun", tahun).order("tanggal"),
    ]);
    const error = schoolResult.error ?? receiptsResult.error ?? plansResult.error ?? transactionsResult.error;
    if (error) throw error;
    if (!schoolResult.data) throw new Error("Profil sekolah tidak ditemukan");
    return {
      school: schoolResult.data,
      receipts: receiptsResult.data ?? [],
      plans: (plansResult.data ?? []) as RkasDetail[],
      transactions: (transactionsResult.data ?? []) as FinanceData["transactions"],
    };
  },
});

export const financeYearsQuery = (schoolId: string) => queryOptions({
  queryKey: ["finance-years", schoolId],
  enabled: Boolean(schoolId),
  queryFn: async () => {
    const [school, receipts, plans, transactions] = await Promise.all([
      supabase.from("schools").select("tahun_anggaran").eq("id", schoolId).single(),
      supabase.from("fund_receipts").select("tahun").eq("school_id", schoolId),
      supabase.from("rkas").select("tahun").eq("school_id", schoolId),
      supabase.from("cash_transactions").select("tahun").eq("school_id", schoolId),
    ]);
    const error = school.error ?? receipts.error ?? plans.error ?? transactions.error;
    if (error) throw error;
    return [...new Set([
      school.data?.tahun_anggaran ?? new Date().getFullYear(),
      ...(receipts.data ?? []).map((row) => row.tahun),
      ...(plans.data ?? []).map((row) => row.tahun),
      ...(transactions.data ?? []).map((row) => row.tahun),
    ])].sort((a, b) => b - a);
  },
});
