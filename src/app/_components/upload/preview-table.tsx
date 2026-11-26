import type { TransactionInput } from "@/lib/schemas/dataset";
import { formatLongDate } from "@/lib/format/date";
import { EXPENSE_TIER_LABELS } from "@/lib/format/labels";
import { formatRupiah } from "@/lib/format/rupiah";

const TYPE_LABELS = { PEMASUKAN: "Pemasukan", PENGELUARAN: "Pengeluaran" };

/** Pratinjau data, kolom sesuai PRD 5.2 langkah 5. */
export function PreviewTable({ rows }: { rows: readonly TransactionInput[] }) {
  return (
    <div className="border-border overflow-x-auto rounded-lg border">
      <table className="w-full min-w-xl text-left text-sm">
        <thead className="bg-accent text-accent-foreground text-xs">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">
              Tanggal
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              Nama Transaksi
            </th>
            <th scope="col" className="px-4 py-3 text-right font-semibold">
              Nominal
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              Tipe
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              Jenis Pengeluaran
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-border border-t">
              <td className="px-4 py-3 whitespace-nowrap">
                {formatLongDate(row.date)}
              </td>
              <td className="px-4 py-3">{row.label}</td>
              <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                {formatRupiah(row.amount)}
              </td>
              <td className="px-4 py-3">{TYPE_LABELS[row.type]}</td>
              <td className="px-4 py-3">
                {row.expense_tier ? EXPENSE_TIER_LABELS[row.expense_tier] : "-"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
