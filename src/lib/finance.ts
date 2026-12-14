import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { RkasDetail } from "@/lib/rkas";

export type School = Database["public"]["Tables"]["schools"]["Row"];
export type FundReceipt = Database["public"]["Tables"]["fund_receipts"]["Row"];
export type CashTransaction = Database["public"]["Tables"]["cash_transactions"]["Row"];
export type TransactionWithActivity = CashTransaction & {
  activity: { nama: string; komponen: string; standar: string } | null;
};
export type FinanceData = {
  school: School;
  receipts: FundReceipt[];
  plans: RkasDetail[];
  transactions: TransactionWithActivity[];
};

export const transactionSchema = z.object({
  activity_id: z.string().uuid("Pilih kegiatan RKAS"),
  tanggal: z.iso.date("Tanggal tidak valid"),
  uraian: z.string().trim().min(3, "Uraian minimal 3 karakter").max(300),
  penerima: z.string().trim().min(2, "Penerima minimal 2 karakter").max(150),
  jumlah: z.coerce.number({ message: "Jumlah harus angka" }).positive("Jumlah harus lebih dari 0").max(10_000_000_000),
  ppn: z.coerce.number({ message: "PPN harus angka" }).min(0, "PPN tidak boleh negatif").max(10_000_000_000),
  pph: z.coerce.number({ message: "PPh harus angka" }).min(0, "PPh tidak boleh negatif").max(10_000_000_000),
  metode: z.enum(["Kas", "Bank"], { message: "Pilih Kas atau Bank" }),
  nomor_bukti: z.string().trim().max(100),
}).superRefine((value, ctx) => {
  if (value.ppn + value.pph > value.jumlah) {
    ctx.addIssue({ code: "custom", path: ["ppn"], message: "Total pajak tidak boleh melebihi jumlah transaksi" });
  }
});

export const documentSchema = z.object({
  judul: z.string().trim().min(3, "Judul minimal 3 karakter").max(200),
  kategori: z.enum(["SK", "Kuitansi", "Nota", "Laporan", "Lainnya"]),
  tanggal: z.iso.date("Tanggal tidak valid"),
});

export type BkuRow = {
  id: string;
  tanggal: string;
  nomor: string;
  uraian: string;
  penerima: number;
  pengeluaran: number;
  saldo: number;
  akun: "Kas" | "Bank";
  ppn: number;
  pph: number;
};

export function buildBku(receipts: FundReceipt[], transactions: CashTransaction[]): BkuRow[] {
  const rows: Array<Omit<BkuRow, "saldo"> & { order: string }> = [
    ...receipts.map((row) => ({
      id: `receipt-${row.id}`,
      tanggal: row.tanggal,
      nomor: "-",
      uraian: `Penerimaan ${row.sumber} ${row.tahap}`,
      penerima: Number(row.jumlah),
      pengeluaran: 0,
      akun: row.akun as "Kas" | "Bank",
      ppn: 0,
      pph: 0,
      order: `${row.tanggal}-r-${row.created_at}`,
    })),
    ...transactions.map((row) => ({
      id: `transaction-${row.id}`,
      tanggal: row.tanggal,
      nomor: String(row.nomor_bku ?? "-"),
      uraian: row.uraian,
      penerima: 0,
      pengeluaran: Number(row.jumlah),
      akun: row.metode as "Kas" | "Bank",
      ppn: Number(row.ppn),
      pph: Number(row.pph),
      order: `${row.tanggal}-t-${String(row.nomor_bku ?? 0).padStart(8, "0")}`,
    })),
  ];
  let saldo = 0;
  return rows.sort((a, b) => a.order.localeCompare(b.order)).map(({ order: _order, ...row }) => {
    saldo += row.penerima - row.pengeluaran;
    return { ...row, saldo };
  });
}

export function accountBalance(receipts: FundReceipt[], transactions: CashTransaction[], account: "Kas" | "Bank") {
  const incoming = receipts.filter((row) => row.akun === account).reduce((sum, row) => sum + Number(row.jumlah), 0);
  const outgoing = transactions.filter((row) => row.metode === account).reduce((sum, row) => sum + Number(row.jumlah), 0);
  return incoming - outgoing;
}

export function monthlyRealization(transactions: CashTransaction[]) {
  return Array.from({ length: 12 }, (_, month) => ({
    month,
    total: transactions.filter((row) => Number(row.tanggal.slice(5, 7)) === month + 1).reduce((sum, row) => sum + Number(row.jumlah), 0),
  }));
}

export function activityRealization(plans: RkasDetail[], transactions: TransactionWithActivity[]) {
  return plans.filter((plan) => plan.status === "disetujui").flatMap((plan) => plan.activities.map((activity) => {
    const planned = activity.items.reduce((sum, item) => sum + Number(item.total ?? 0), 0);
    const realized = transactions.filter((row) => row.activity_id === activity.id).reduce((sum, row) => sum + Number(row.jumlah), 0);
    return {
      id: activity.id,
      nama: activity.nama,
      komponen: activity.komponen,
      standar: activity.standar,
      planned,
      realized,
      remaining: planned - realized,
      percentage: planned > 0 ? (realized / planned) * 100 : 0,
    };
  }));
}
