import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/realisasi")({
  component: () => <ComingSoon title="Realisasi Belanja" stage={4} items={["Transaksi per kegiatan RKAS", "Pajak PPh/PPN", "Unggah nota (foto/PDF)"]} />,
  head: () => ({ meta: [{ title: "Realisasi Belanja — ARKAS RA" }, { name: "description", content: "Realisasi Belanja ARKAS RA" }, { property: "og:title", content: "Realisasi Belanja — ARKAS RA" }, { property: "og:description", content: "Realisasi Belanja ARKAS RA" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
});
