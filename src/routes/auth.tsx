import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Landmark } from "lucide-react";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({
    meta: [
      { title: "Masuk — ARKAS RA" },
      { name: "description", content: "Masuk ke aplikasi keuangan ARKAS RA." },
      { property: "og:title", content: "Masuk — ARKAS RA" },
      { property: "og:description", content: "Masuk ke aplikasi keuangan ARKAS RA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const signInSchema = z.object({
  email: z.string().trim().email("Email tidak valid"),
  password: z.string().min(1, "Kata sandi wajib diisi"),
});
const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Nama minimal 2 huruf").max(100),
  email: z.string().trim().email("Email tidak valid").max(255),
  password: z.string().min(8, "Kata sandi minimal 8 karakter").max(72),
});

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotBusy, setForgotBusy] = useState(false);

  async function onForgotPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    const parsed = z.string().trim().email("Email tidak valid").safeParse(email);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Email tidak valid");
      return;
    }
    setForgotBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setForgotBusy(false);
    if (error) {
      toast.error("Tautan gagal dikirim. Periksa email Anda lalu coba kembali.");
      return;
    }
    setForgotOpen(false);
    toast.success("Jika email terdaftar, tautan pengaturan ulang sandi akan dikirim ke email tersebut.");
  }

  async function onSignIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = signInSchema.safeParse({ email: f.get("email"), password: f.get("password") });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Data tidak valid"); return; }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    setBusy(false);
    if (error) { toast.error("Email atau kata sandi salah, atau email belum dikonfirmasi."); return; }
    navigate({ to: "/dashboard", replace: true });
  }

  async function onSignUp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = signUpSchema.safeParse({
      fullName: f.get("fullName"),
      email: f.get("email"),
      password: f.get("password"),
    });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Data tidak valid"); return; }
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: { emailRedirectTo: window.location.origin, data: { full_name: parsed.data.fullName } },
    });
    setBusy(false);
    if (error) { toast.error("Pendaftaran gagal: " + error.message); return; }
    toast.success("Pendaftaran berhasil. Silakan cek email Anda untuk konfirmasi, lalu masuk.");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-linear-to-br from-secondary via-background to-accent px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md">
            <Landmark className="size-7" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">ARKAS RA</h1>
          <p className="text-sm text-muted-foreground">Aplikasi Rencana Kegiatan & Anggaran Raudhatul Athfal</p>
        </div>
        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          <Tabs defaultValue="masuk">
            <TabsList className="mb-4 grid w-full grid-cols-2">
              <TabsTrigger value="masuk">Masuk</TabsTrigger>
              <TabsTrigger value="daftar">Daftar</TabsTrigger>
            </TabsList>
            <TabsContent value="masuk">
              <form onSubmit={onSignIn} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="si-email">Email</Label>
                  <Input id="si-email" name="email" type="email" autoComplete="email" required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="si-pass">Kata sandi</Label>
                  <Input id="si-pass" name="password" type="password" autoComplete="current-password" required />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>Masuk</Button>
                <Button type="button" variant="link" className="h-auto w-full p-0 text-xs" onClick={() => setForgotOpen(true)}>
                  Lupa sandi?
                </Button>
              </form>
            </TabsContent>
            <TabsContent value="daftar">
              <form onSubmit={onSignUp} className="space-y-4">
                <p className="rounded-lg bg-secondary p-3 text-xs text-secondary-foreground">
                  Pendaftar pertama otomatis menjadi <b>Operator</b> sekolah. Akun Kepala RA, Bendahara, dan Pengawas
                  dibuat oleh Operator di menu Pengaturan.
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="su-name">Nama lengkap</Label>
                  <Input id="su-name" name="fullName" required maxLength={100} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="su-email">Email</Label>
                  <Input id="su-email" name="email" type="email" autoComplete="email" required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="su-pass">Kata sandi (min. 8 karakter)</Label>
                  <Input id="su-pass" name="password" type="password" autoComplete="new-password" required minLength={8} />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>Daftar</Button>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </div>
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Lupa sandi</DialogTitle>
            <DialogDescription>
              Masukkan email yang digunakan saat mendaftar. Kami akan mengirim tautan untuk membuat sandi baru.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={onForgotPassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="forgot-email">Email terdaftar</Label>
              <Input id="forgot-email" name="email" type="email" autoComplete="email" required autoFocus />
            </div>
            <Button type="submit" className="w-full" disabled={forgotBusy}>
              {forgotBusy ? "Mengirim…" : "Kirim Tautan ke Email"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
