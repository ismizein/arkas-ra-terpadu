import { describe, expect, it } from "vitest";
import { receiptSchema, profileSchema } from "@/lib/receipts";

const ok = { sumber: "BOP", tahap: "Tahap 1", tanggal: "2026-02-12", jumlah: "19200000", keterangan: "" };

describe("Penerimaan dana", () => {
  it("menerima data valid", () => expect(receiptSchema.safeParse(ok).success).toBe(true));
  it("menerima sumber dana BOSP", () => expect(receiptSchema.safeParse({ ...ok, sumber: "BOSP" }).success).toBe(true));
  it("menolak jumlah 0 atau negatif", () => {
    expect(receiptSchema.safeParse({ ...ok, jumlah: "0" }).success).toBe(false);
    expect(receiptSchema.safeParse({ ...ok, jumlah: "-5" }).success).toBe(false);
  });
  it("menolak tanggal kosong", () => expect(receiptSchema.safeParse({ ...ok, tanggal: "" }).success).toBe(false));
  it("menolak tanggal yang tidak ada di kalender", () => {
    expect(receiptSchema.safeParse({ ...ok, tanggal: "2026-02-30" }).success).toBe(false);
    expect(receiptSchema.safeParse({ ...ok, tanggal: "2028-02-29" }).success).toBe(true);
  });
});

describe("Profil sekolah", () => {
  it("NPSN harus 8 digit", () => {
    const base = { nama: "RA Test", alamat: "Jl. Test 1", kepala_nama: "A B", kepala_nip: "", bendahara_nama: "C D", bendahara_nip: "", jumlah_siswa: "10", tahun_anggaran: "2026" };
    expect(profileSchema.safeParse({ ...base, npsn: "69912345" }).success).toBe(true);
    expect(profileSchema.safeParse({ ...base, npsn: "123" }).success).toBe(false);
  });
});
