import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/arsip")({
  component: () => <ComingSoon title="Arsip Dokumen" stage={5} items={["Unggah SK, kuitansi, nota, laporan", "Pencarian & filter"]} />,
  head: () => ({ meta: [{ title: "Arsip Dokumen — ARKAS RA" }, { name: "description", content: "Arsip Dokumen ARKAS RA" }, { property: "og:title", content: "Arsip Dokumen — ARKAS RA" }, { property: "og:description", content: "Arsip Dokumen ARKAS RA" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
});
