import { splitHighlightedValues } from "@/lib/format/highlight-values";

/**
 * Teks narasi dengan nilai uang dan persen disorot (K31): warna token
 * `chart-1` dan tebal, sehingga warna bukan satu-satunya penanda. Hanya
 * `span` tanpa peran, jadi pembaca layar membaca kalimat apa adanya. Isi
 * teks tidak diubah.
 */
export function NarrativeText({ text }: { text: string }) {
  return (
    <>
      {splitHighlightedValues(text).map((segment, i) =>
        segment.highlight ? (
          <span key={i} className="text-chart-1 font-semibold">
            {segment.text}
          </span>
        ) : (
          segment.text
        ),
      )}
    </>
  );
}
