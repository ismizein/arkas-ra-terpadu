import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Landmark } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { passwordSchema } from "@/lib/password-reset";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
  head: () => ({
    meta: [
      { title: "Sandi Baru — ARKAS RA" },
      { name: "description", content: "Buat sandi baru untuk akun ARKAS RA." },
      { property: "og:title", content: "Sandi Baru — ARKAS RA" },
      { property: "og:description", content: "Buat sandi baru untuk akun ARKAS RA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"checking" | "ready" | "invalid">("checking");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get("type") !== "recovery") {
      setStatus("invalid");
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setStatus(data.session ? "ready" : "invalid");
    });
    return () => {
      active = false;
    };
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = passwordSchema.safeParse({ password: form.get("password"), confirm: form.get("confirm") });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Sandi tidak valid");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    setBusy(false);
    if (error) {
      toast.error("Sandi gagal diubah. Minta tautan baru lalu coba kembali.");
      return;
    }
    toast.success("Sandi baru berhasil disimpan");
    navigate({ to: "/dashboard", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-linear-to-br from-secondary via-background to-accent px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md">
            <Landmark className="size-7" />
          </div>
          <h1 className="text-2xl font-bold">Sandi Baru</h1>
          <p className="text-sm text-muted-foreground">Amankan kembali akun ARKAS RA Anda</p>
        </div>
        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          {status === "checking" && <p className="text-center text-sm text-muted-foreground">Memeriksa tautan…</p>}
          {status === "invalid" && (
            <div className="space-y-4 text-center">
              <p className="text-sm text-muted-foreground">
                Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru melalui menu Lupa sandi.
              </p>
              <Button asChild className="w-full">
                <Link to="/auth">Kembali ke halaman masuk</Link>
              </Button>
            </div>
          )}
          {status === "ready" && (
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="new-password">Sandi baru</Label>
                <Input id="new-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Ulangi sandi baru</Label>
                <Input id="confirm-password" name="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Menyimpan…" : "Simpan Sandi Baru"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
