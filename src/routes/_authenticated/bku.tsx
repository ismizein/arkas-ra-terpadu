import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/bku")({
  component: () => <ComingSoon title="Buku Kas Umum" stage={4} items={["BKU otomatis", "Buku pembantu kas, bank, pajak", "Saldo real-time"]} />,
  head: () => ({ meta: [{ title: "Buku Kas Umum — ARKAS RA" }, { name: "description", content: "Buku Kas Umum ARKAS RA" }, { property: "og:title", content: "Buku Kas Umum — ARKAS RA" }, { property: "og:description", content: "Buku Kas Umum ARKAS RA" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
});
