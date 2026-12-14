import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { BookOpen, Landmark, WalletCards } from "lucide-react";
import { sessionQuery } from "@/lib/session";
import { financeQuery, financeYearsQuery } from "@/lib/finance-queries";
import { accountBalance, buildBku } from "@/lib/finance";
import { rupiah, tanggal } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/bku")({
  component: BkuPage,
  head: () => ({ meta: [
    { title: "Buku Kas Umum — ARKAS RA" },
    { name: "description", content: "BKU otomatis, buku pembantu Kas, Bank, dan Pajak serta saldo terkini." },
    { property: "og:title", content: "Buku Kas Umum — ARKAS RA" },
    { property: "og:description", content: "Pencatatan kas otomatis dari penerimaan dan realisasi belanja." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
});

function BkuPage() {
  const { data: ctx } = useSuspenseQuery(sessionQuery);
  const schoolId = ctx?.schoolId ?? "";
  const { data: years = [new Date().getFullYear()] } = useQuery(financeYearsQuery(schoolId));
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const tahun = selectedYear ?? years[0] ?? new Date().getFullYear();
  const { data, isLoading, isError, refetch } = useQuery(financeQuery(schoolId, tahun));
  const [book, setBook] = useState<"BKU" | "Kas" | "Bank" | "Pajak">("BKU");
  const [page, setPage] = useState(1);
  const rows = useMemo(() => data ? buildBku(data.receipts, data.transactions) : [], [data]);
  const filtered = rows.filter((row) => book === "BKU" || (book === "Pajak" ? row.ppn + row.pph > 0 : row.akun === book));
  const pageCount = Math.max(1, Math.ceil(filtered.length / 20));
  const currentPage = Math.min(page, pageCount);
  const shown = filtered.slice((currentPage - 1) * 20, currentPage * 20);
  const bank = data ? accountBalance(data.receipts, data.transactions, "Bank") : 0;
  const cash = data ? accountBalance(data.receipts, data.transactions, "Kas") : 0;
  const taxes = data?.transactions.reduce((sum, row) => sum + Number(row.ppn) + Number(row.pph), 0) ?? 0;

  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Buku Kas Umum</h1><p className="text-sm text-muted-foreground">Otomatis tersusun dari penerimaan dan transaksi belanja</p></div>
      <select aria-label="Tahun BKU" value={tahun} onChange={(event) => { setSelectedYear(Number(event.target.value)); setPage(1); }} className="h-9 rounded-md border bg-card px-3 text-sm">{years.map((year) => <option key={year}>{year}</option>)}</select>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      <Summary icon={WalletCards} label="Saldo total" value={bank + cash} primary />
      <Summary icon={Landmark} label="Saldo Bank" value={bank} />
      <Summary icon={BookOpen} label="Saldo Kas" value={cash} />
    </div>
    <div className="flex gap-2 overflow-x-auto pb-1">
      {(["BKU", "Kas", "Bank", "Pajak"] as const).map((item) => <Button key={item} variant={book === item ? "default" : "outline"} size="sm" onClick={() => { setBook(item); setPage(1); }}>{item === "BKU" ? "Buku Kas Umum" : item === "Pajak" ? "Pembantu Pajak" : `Pembantu ${item}`}</Button>)}
    </div>
    {book === "Pajak" && <p className="rounded-xl bg-muted p-3 text-sm">Total PPN dan PPh tercatat: <strong>{rupiah(taxes)}</strong></p>}
    {isError && <div role="alert" className="rounded-xl border border-destructive p-4 text-sm">Data kas gagal dimuat. <Button variant="link" onClick={() => void refetch()}>Coba lagi</Button></div>}
    <div className="space-y-3 md:hidden">
      {isLoading && <p className="rounded-xl border bg-card p-4 text-sm">Memuat…</p>}
      {!isLoading && shown.length === 0 && <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Belum ada catatan untuk buku ini.</p>}
      {shown.map((row) => <article key={row.id} className="rounded-xl border bg-card p-4 text-sm">
        <div className="flex justify-between gap-3"><span>{tanggal(row.tanggal)}</span><Badge variant="secondary">{row.akun}</Badge></div>
        <p className="mt-2 font-medium">{row.uraian}</p><p className="text-xs text-muted-foreground">No. BKU: {row.nomor}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs"><span>Masuk: <b>{rupiah(row.penerima)}</b></span><span>Keluar: <b>{rupiah(row.pengeluaran)}</b></span>{book === "Pajak" && <span className="col-span-2">PPN {rupiah(row.ppn)} · PPh {rupiah(row.pph)}</span>}</div>
        <p className="mt-2 text-right font-bold">Saldo {rupiah(row.saldo)}</p>
      </article>)}
    </div>
    <div className="hidden overflow-x-auto rounded-2xl border bg-card md:block"><table className="w-full min-w-[800px] text-sm">
      <thead className="bg-muted text-left text-muted-foreground"><tr><th className="p-3">Tanggal</th><th className="p-3">No.</th><th className="p-3">Uraian</th><th className="p-3">Akun</th><th className="p-3 text-right">Penerimaan</th><th className="p-3 text-right">Pengeluaran</th>{book === "Pajak" && <th className="p-3 text-right">PPN/PPh</th>}<th className="p-3 text-right">Saldo</th></tr></thead>
      <tbody>{shown.map((row) => <tr key={row.id} className="border-t"><td className="p-3 whitespace-nowrap">{tanggal(row.tanggal)}</td><td className="p-3">{row.nomor}</td><td className="p-3">{row.uraian}</td><td className="p-3"><Badge variant="secondary">{row.akun}</Badge></td><td className="p-3 text-right">{rupiah(row.penerima)}</td><td className="p-3 text-right">{rupiah(row.pengeluaran)}</td>{book === "Pajak" && <td className="p-3 text-right">{rupiah(row.ppn)} / {rupiah(row.pph)}</td>}<td className="p-3 text-right font-semibold whitespace-nowrap">{rupiah(row.saldo)}</td></tr>)}</tbody>
    </table></div>
    <div className="flex items-center justify-between text-sm text-muted-foreground"><span>{filtered.length} catatan</span><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Sebelumnya</Button><span>{currentPage}/{pageCount}</span><Button size="sm" variant="outline" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>Berikutnya</Button></div></div>
  </div>;
}

function Summary({ icon: Icon, label, value, primary = false }: { icon: typeof WalletCards; label: string; value: number; primary?: boolean }) {
  return <div className={primary ? "rounded-2xl bg-primary p-4 text-primary-foreground" : "rounded-2xl border bg-card p-4"}><div className={`flex items-center gap-2 text-sm ${primary ? "opacity-90" : "text-muted-foreground"}`}><Icon className="size-4" />{label}</div><div className="mt-1 text-xl font-bold">{rupiah(value)}</div></div>;
}
