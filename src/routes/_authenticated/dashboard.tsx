import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: () => <ComingSoon title="Dashboard" stage={6} items={["Total dana, terserap, sisa", "Grafik realisasi bulanan", "Notifikasi tenggat laporan"]} />,
  head: () => ({ meta: [{ title: "Dashboard — ARKAS RA" }, { name: "description", content: "Dashboard ARKAS RA" }, { property: "og:title", content: "Dashboard — ARKAS RA" }, { property: "og:description", content: "Dashboard ARKAS RA" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
});
