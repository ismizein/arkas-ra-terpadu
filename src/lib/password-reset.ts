import { z } from "zod";

export const passwordSchema = z
  .object({
    password: z.string().min(8, "Sandi baru minimal 8 karakter").max(72, "Sandi maksimal 72 karakter"),
    confirm: z.string(),
  })
  .refine((value) => value.password === value.confirm, {
    message: "Ulangi sandi harus sama",
    path: ["confirm"],
  });
