import { Construction } from "lucide-react";

export function ComingSoon({ title, stage, items }: { title: string; stage: number; items: string[] }) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="rounded-2xl border border-dashed bg-card p-6">
        <div className="mb-3 flex items-center gap-2 text-primary">
          <Construction className="size-5" />
          <span className="font-semibold">Dibangun pada Tahap {stage}</span>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
