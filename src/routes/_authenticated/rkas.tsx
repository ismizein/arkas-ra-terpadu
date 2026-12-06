import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/rkas")({
  component: () => <ComingSoon title="RKAS" stage={3} items={["Kegiatan per komponen penggunaan dana", "Rincian volume × harga satuan otomatis", "Peringatan jika melebihi dana", "Alur Draft → Diajukan → Disetujui/Ditolak"]} />,
  head: () => ({ meta: [{ title: "RKAS — ARKAS RA" }, { name: "description", content: "RKAS ARKAS RA" }, { property: "og:title", content: "RKAS — ARKAS RA" }, { property: "og:description", content: "RKAS ARKAS RA" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
});
