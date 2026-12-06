import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "ARKAS RA" },
      { name: "description", content: "Aplikasi keuangan RA: RKAS, realisasi, BKU, dan laporan BOSP/BOP." },
      { property: "og:title", content: "ARKAS RA" },
      { property: "og:description", content: "Aplikasi keuangan RA: RKAS, realisasi, BKU, dan laporan BOSP/BOP." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
