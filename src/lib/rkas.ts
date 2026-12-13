import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export const STANDAR_SNP = [
  "Standar Kompetensi Lulusan",
  "Standar Isi",
  "Standar Proses",
  "Standar Penilaian Pendidikan",
  "Standar Pendidik dan Tenaga Kependidikan",
  "Standar Sarana dan Prasarana",
  "Standar Pengelolaan",
  "Standar Pembiayaan Pendidikan",
] as const;

export const KOMPONEN_BOSP = [
  "Penyelenggaraan kegiatan pembelajaran dan bermain",
  "Pengadaan buku dan bahan ajar",
  "Kegiatan pengembangan diri dan ekstrakurikuler",
  "Pemeliharaan sarana dan prasarana",
  "Pengadaan alat bermain edukatif",
  "Kegiatan kesehatan dan gizi",
  "Penguatan kapasitas guru dan tenaga kependidikan",
  "Pengelolaan dan administrasi sekolah",
  "Lainnya",
] as const;

export const STATUS_RKAS = ["draft", "diajukan", "disetujui", "ditolak"] as const;
export type RkasStatus = (typeof STATUS_RKAS)[number];

export const STATUS_LABEL: Record<RkasStatus, string> = {
  draft: "Draft",
  diajukan: "Diajukan",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
};

export type Rkas = Database["public"]["Tables"]["rkas"]["Row"];
export type RkasActivity = Database["public"]["Tables"]["rkas_activities"]["Row"];
export type RkasItem = Database["public"]["Tables"]["rkas_items"]["Row"];
export type ActivityWithItems = RkasActivity & { items: RkasItem[] };
export type RkasDetail = Rkas & { activities: ActivityWithItems[] };

export const rkasYearSchema = z.coerce
  .number({ message: "Tahun anggaran harus angka" })
  .int("Tahun anggaran harus bilangan bulat")
  .min(2020, "Tahun anggaran minimal 2020")
  .max(2100, "Tahun anggaran maksimal 2100");

export const activitySchema = z.object({
  nama: z.string().trim().min(3, "Nama kegiatan minimal 3 karakter").max(200, "Nama kegiatan maksimal 200 karakter"),
  standar: z.enum(STANDAR_SNP, { message: "Pilih standar" }),
  komponen: z.enum(KOMPONEN_BOSP, { message: "Pilih komponen" }),
  deskripsi: z.string().trim().max(500, "Deskripsi maksimal 500 karakter"),
});

export const rkasItemSchema = z.object({
  uraian: z.string().trim().min(3, "Uraian minimal 3 karakter").max(300, "Uraian maksimal 300 karakter"),
  volume: z.coerce
    .number({ message: "Volume harus angka" })
    .positive("Volume harus lebih dari 0")
    .max(1_000_000, "Volume terlalu besar"),
  satuan: z.string().trim().min(1, "Satuan wajib diisi").max(30, "Satuan maksimal 30 karakter"),
  harga_satuan: z.coerce
    .number({ message: "Harga satuan harus angka" })
    .min(0, "Harga satuan tidak boleh negatif")
    .max(10_000_000_000, "Harga satuan terlalu besar"),
});

export const reviewSchema = z
  .object({
    status: z.enum(["disetujui", "ditolak"]),
    catatan: z.string().trim().max(2000, "Catatan maksimal 2.000 karakter"),
  })
  .superRefine((value, ctx) => {
    if (value.status === "ditolak" && value.catatan.length < 5) {
      ctx.addIssue({
        code: "custom",
        path: ["catatan"],
        message: "Catatan penolakan wajib diisi minimal 5 karakter",
      });
    }
  });

export function hitungTotalItem(volume: number, hargaSatuan: number) {
  return volume * hargaSatuan;
}

export function totalRencana(items: Array<{ total: number | string | null }>) {
  return items.reduce((sum, item) => sum + Number(item.total ?? 0), 0);
}

export function validateBudget(planned: number, available: number) {
  return planned > available ? "Total rencana melebihi dana tersedia" : null;
}

export function canSubmitRkas(status: string, planned: number, available: number, itemCount: number) {
  return (status === "draft" || status === "ditolak") && itemCount > 0 && planned <= available;
}

export function rkasErrorMessage(message: string) {
  if (message.includes("Total rencana melebihi dana tersedia")) {
    return "Total rencana melebihi dana tersedia. Kurangi rincian atau tambah penerimaan dana.";
  }
  if (message.includes("belum memiliki rincian")) return "Tambahkan minimal satu rincian belanja sebelum mengajukan RKAS.";
  if (message.includes("Catatan penolakan")) return "Catatan penolakan wajib diisi minimal 5 karakter.";
  if (message.includes("duplicate key")) return "RKAS untuk tahun anggaran ini sudah ada.";
  if (message.includes("row-level security")) return "Peran Anda tidak mengizinkan tindakan ini atau status RKAS sudah berubah.";
  return "Tindakan gagal dilakukan. Muat ulang data lalu coba lagi.";
}
