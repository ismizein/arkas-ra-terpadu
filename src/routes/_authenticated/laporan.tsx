import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/laporan")({
  component: () => <ComingSoon title="Laporan" stage={5} items={["Realisasi vs rencana", "Pertanggungjawaban", "Rekap per komponen", "Ekspor PDF & Excel dengan kop dan tanda tangan"]} />,
  head: () => ({ meta: [{ title: "Laporan — ARKAS RA" }, { name: "description", content: "Laporan ARKAS RA" }, { property: "og:title", content: "Laporan — ARKAS RA" }, { property: "og:description", content: "Laporan ARKAS RA" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
});
