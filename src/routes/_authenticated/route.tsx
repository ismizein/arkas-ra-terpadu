import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  LayoutDashboard, Wallet, ClipboardList, Receipt, BookOpen, FileBarChart, FolderArchive, Settings,
  LogOut, Menu, Landmark, X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { sessionQuery, ROLE_LABEL } from "@/lib/session";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(sessionQuery),
  component: AppLayout,
});

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/penerimaan", label: "Penerimaan", icon: Wallet },
  { to: "/rkas", label: "RKAS", icon: ClipboardList },
  { to: "/realisasi", label: "Realisasi", icon: Receipt },
  { to: "/bku", label: "BKU", icon: BookOpen },
  { to: "/laporan", label: "Laporan", icon: FileBarChart },
  { to: "/arsip", label: "Arsip", icon: FolderArchive },
  { to: "/pengaturan", label: "Pengaturan", icon: Settings },
] as const;

function AppLayout() {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (!ctx || ctx.roles.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md rounded-2xl border bg-card p-6 text-center">
          <h1 className="text-lg font-semibold">Akun menunggu akses</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Akun Anda belum memiliki peran di sekolah mana pun, atau masa berlakunya sudah habis. Hubungi Operator
            sekolah untuk mendapatkan akses.
          </p>
          <Button className="mt-4" variant="outline" onClick={signOut}>Keluar</Button>
        </div>
      </div>
    );
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-3 border-b border-sidebar-border px-5 py-5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
          <Landmark className="size-5" />
        </div>
        <div className="min-w-0">
          <div className="font-bold leading-tight">ARKAS RA</div>
          <div className="truncate text-xs opacity-75">{ctx.schoolName}</div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-sidebar-accent"
            activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }}
          >
            <n.icon className="size-4.5 shrink-0" />
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="border-t border-sidebar-border p-4">
        <div className="truncate text-sm font-semibold">{ctx.fullName || ctx.email}</div>
        <div className="mb-3 text-xs opacity-75">{ctx.roles.map((r) => ROLE_LABEL[r]).join(", ")}</div>
        <button
          onClick={signOut}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent"
        >
          <LogOut className="size-4" /> Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72">{sidebar}</div>
          <button aria-label="Tutup menu" onClick={() => setOpen(false)} className="absolute top-4 left-74 rounded-full bg-card p-2">
            <X className="size-4" />
          </button>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-card/90 px-4 py-3 backdrop-blur lg:hidden">
          <Button variant="ghost" size="icon" aria-label="Buka menu" onClick={() => setOpen(true)}>
            <Menu className="size-5" />
          </Button>
          <span className="font-bold">ARKAS RA</span>
        </header>
        <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
