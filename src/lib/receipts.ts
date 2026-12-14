import { z } from "zod";

export const SUMBER = ["BOP", "BOSP", "Komite", "Pemda", "Lainnya"] as const;
export const TAHAP = ["Tahap 1", "Tahap 2", "Tahap 3", "Tahap 4"] as const;
export const AKUN = ["Bank", "Kas"] as const;

export const receiptSchema = z.object({
  sumber: z.enum(SUMBER, { message: "Pilih sumber dana" }),
  tahap: z.enum(TAHAP, { message: "Pilih tahap" }),
  tanggal: z.iso.date("Tanggal tidak valid"),
  akun: z.enum(AKUN, { message: "Pilih Kas atau Bank" }).default("Bank"),
  jumlah: z.coerce.number({ message: "Jumlah harus angka" }).positive("Jumlah harus lebih dari 0").max(10_000_000_000, "Jumlah terlalu besar"),
  keterangan: z.string().trim().max(500, "Keterangan maksimal 500 karakter"),
});

export const profileSchema = z.object({
  nama: z.string().trim().min(3, "Nama RA wajib diisi").max(150),
  npsn: z.string().trim().regex(/^\d{8}$/, "NPSN harus 8 digit angka"),
  alamat: z.string().trim().min(5, "Alamat wajib diisi").max(500),
  kepala_nama: z.string().trim().min(2, "Nama Kepala RA wajib diisi").max(100),
  kepala_nip: z.string().trim().max(30),
  bendahara_nama: z.string().trim().min(2, "Nama Bendahara wajib diisi").max(100),
  bendahara_nip: z.string().trim().max(30),
  jumlah_siswa: z.coerce.number().int("Harus bilangan bulat").min(0, "Tidak boleh negatif").max(10000),
  tahun_anggaran: z.coerce.number().int().min(2020, "Tahun tidak valid").max(2100, "Tahun tidak valid"),
});
