import { describe, expect, it } from "vitest";
import {
  activitySchema,
  canSubmitRkas,
  hitungTotalItem,
  reviewSchema,
  rkasItemSchema,
  totalRencana,
  validateBudget,
} from "@/lib/rkas";

describe("perhitungan dan batas RKAS", () => {
  it("menghitung total rincian dari volume dikali harga satuan", () => {
    expect(hitungTotalItem(20, 75_000)).toBe(1_500_000);
  });

  it("menjumlahkan seluruh rincian kegiatan", () => {
    expect(totalRencana([{ total: 1_500_000 }, { total: 900_000 }])).toBe(2_400_000);
  });

  it("menolak total rencana yang melebihi dana tersedia", () => {
    expect(validateBudget(56_200_001, 56_200_000)).toBe("Total rencana melebihi dana tersedia");
    expect(validateBudget(56_200_000, 56_200_000)).toBeNull();
  });

  it("tidak mengizinkan pengajuan RKAS kosong atau melebihi dana", () => {
    expect(canSubmitRkas("draft", 0, 56_200_000, 0)).toBe(false);
    expect(canSubmitRkas("draft", 56_200_001, 56_200_000, 1)).toBe(false);
    expect(canSubmitRkas("draft", 7_400_000, 56_200_000, 6)).toBe(true);
    expect(canSubmitRkas("disetujui", 7_400_000, 56_200_000, 6)).toBe(false);
  });
});

describe("validasi formulir RKAS", () => {
  it("menolak volume nol dan harga negatif", () => {
    expect(
      rkasItemSchema.safeParse({ uraian: "Buku bacaan", volume: 0, satuan: "eksemplar", harga_satuan: 75_000 }).success,
    ).toBe(false);
    expect(
      rkasItemSchema.safeParse({ uraian: "Buku bacaan", volume: 1, satuan: "eksemplar", harga_satuan: -1 }).success,
    ).toBe(false);
  });

  it("menerima kegiatan dengan standar dan komponen umum", () => {
    expect(
      activitySchema.safeParse({
        nama: "Pengadaan buku bacaan",
        standar: "Standar Isi",
        komponen: "Pengadaan buku dan bahan ajar",
        deskripsi: "Untuk sudut baca kelas",
      }).success,
    ).toBe(true);
  });

  it("mewajibkan catatan saat Kepala RA menolak RKAS", () => {
    expect(reviewSchema.safeParse({ status: "ditolak", catatan: "" }).success).toBe(false);
    expect(reviewSchema.safeParse({ status: "ditolak", catatan: "Perbaiki harga satuan" }).success).toBe(true);
    expect(reviewSchema.safeParse({ status: "disetujui", catatan: "" }).success).toBe(true);
  });
});
