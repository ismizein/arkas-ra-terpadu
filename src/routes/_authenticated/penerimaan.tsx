import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/penerimaan")({
  component: () => <ComingSoon title="Penerimaan Dana" stage={2} items={["Sumber dana BOSP/BOP & lainnya", "Tahap/termin, tanggal, jumlah", "Unggah bukti penerimaan"]} />,
  head: () => ({ meta: [{ title: "Penerimaan Dana — ARKAS RA" }, { name: "description", content: "Penerimaan Dana ARKAS RA" }, { property: "og:title", content: "Penerimaan Dana — ARKAS RA" }, { property: "og:description", content: "Penerimaan Dana ARKAS RA" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
});
