import { describe, expect, it } from "vitest";
import { accountBalance, buildBku, monthlyRealization, transactionSchema } from "@/lib/finance";
import type { FundReceipt, CashTransaction } from "@/lib/finance";

const receipt = (id: string, jumlah: number, akun: "Kas" | "Bank") => ({
  id, school_id: "s", tahun: 2026, sumber: "BOP", tahap: "Tahap 1", tanggal: "2026-01-10",
  jumlah, keterangan: null, bukti_path: null, created_by: null, created_at: "2026-01-10T00:00:00Z", akun,
}) satisfies FundReceipt;

const transaction = (id: string, jumlah: number, metode: "Kas" | "Bank") => ({
  id, school_id: "s", activity_id: "a", tahun: 2026, tanggal: "2026-02-10", uraian: "Belanja uji",
  penerima: "Toko Uji", jumlah, ppn: 1000, pph: 500, metode, nomor_bukti: null, bukti_path: null,
  nomor_bku: 1, created_by: null, created_at: "2026-02-10T00:00:00Z", updated_at: "2026-02-10T00:00:00Z",
}) satisfies CashTransaction;

describe("BKU dan saldo", () => {
  it("menghitung saldo berjalan dari penerimaan dan pengeluaran", () => {
    const rows = buildBku([receipt("r", 1_000_000, "Bank")], [transaction("t", 250_000, "Bank")]);
    expect(rows.map((row) => row.saldo)).toEqual([1_000_000, 750_000]);
  });

  it("memisahkan saldo Kas dan Bank secara nyata", () => {
    const receipts = [receipt("r1", 1_000_000, "Bank"), receipt("r2", 200_000, "Kas")];
    const transactions = [transaction("t1", 250_000, "Bank"), transaction("t2", 50_000, "Kas")];
    expect(accountBalance(receipts, transactions, "Bank")).toBe(750_000);
    expect(accountBalance(receipts, transactions, "Kas")).toBe(150_000);
  });

  it("merekap realisasi per bulan", () => {
    expect(monthlyRealization([transaction("t", 250_000, "Bank")])[1]?.total).toBe(250_000);
  });
});

describe("validasi transaksi", () => {
  it("menolak pajak yang melebihi jumlah transaksi", () => {
    const result = transactionSchema.safeParse({
      activity_id: "11111111-1111-1111-1111-111111111111", tanggal: "2026-02-10", uraian: "Belanja buku",
      penerima: "Toko Buku", jumlah: 100_000, ppn: 60_000, pph: 50_000, metode: "Bank", nomor_bukti: "",
    });
    expect(result.success).toBe(false);
  });
});
