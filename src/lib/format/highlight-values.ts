// Pemecah teks narasi menjadi segmen biasa dan segmen nilai (K31). Hanya untuk
// tampilan: teks tidak diubah, gabungan semua segmen sama persis dengan
// masukan. Yang disorot: nominal Rupiah (penuh dan ringkas, boleh negatif) dan
// persen. Satuan sesudahnya ("per hari"), jumlah hari, tanggal, dan angka lain
// tidak disorot. Titik atau koma penutup kalimat tidak ikut.

export type TextSegment = { text: string; highlight: boolean };

// Rupiah: "-Rp1.371.996", "Rp3.879", "Rp4,7jt", "Rp768rb". Pemisah hanya
// diikuti digit, jadi titik akhir kalimat tidak ikut. Persen: "25,0%", "-5%".
const VALUE_PATTERN =
  /-?Rp ?\d+(?:[.,]\d+)*(?:jt|rb)?(?![\p{L}\d])|-?(?<![\p{L}\d.,])\d+(?:[.,]\d+)?%/gu;

export function splitHighlightedValues(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(VALUE_PATTERN)) {
    const start = match.index;
    if (start > last) {
      segments.push({ text: text.slice(last, start), highlight: false });
    }
    segments.push({ text: match[0], highlight: true });
    last = start + match[0].length;
  }
  if (last < text.length) {
    segments.push({ text: text.slice(last), highlight: false });
  }
  return segments;
}
