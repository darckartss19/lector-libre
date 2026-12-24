export function matchKey(s) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}
export function isbn13(s) {
  let raw = s.replace(/[\s-]/g, "").toUpperCase();
  if (/^\d{9}[\dX]$/.test(raw)) {
    if (
      [...raw].reduce(
        (v, c, i) => v + (c === "X" ? 10 : Number(c)) * (10 - i),
        0,
      ) % 11
    )
      return "";
    raw = "978" + raw.slice(0, 9);
  } else if (!/^97[89]\d{10}$/.test(raw)) return "";
  const code = raw.slice(0, 12);
  const digit =
    (10 -
      ([...code].reduce((v, c, i) => v + Number(c) * (i % 2 ? 3 : 1), 0) %
        10)) %
    10;
  return raw.length === 12 || raw === code + digit ? code + digit : "";
}

// A spine boundary persists across the height of the crop. Short edges
// from titles, badges and reflections should not split a book.
export function seams({ data, width: w, height: h }) {
  const peaks = [];
  for (let x = 2; x < w - 2; x++) {
    let strength = 0,
      hits = 0;
    for (let y = 0; y < h; y++) {
      const k = (y * w + x) * 4;
      let delta = 0;
      for (let c = k; c < k + 3; c++)
        delta = Math.max(
          delta,
          Math.abs(data[c - 4] - data[c]),
          0.75 * Math.abs(data[c - 8] - data[c + 4]),
        );
      if (delta > 16) hits++;
      strength += Math.min(64, delta) + delta * 0.05;
    }
    if (hits >= h * 0.46 && strength / h >= 14) peaks.push([x, strength]);
  }
  const cuts = [],
    gap = Math.max(5, h * 0.045, w * 0.012);
  for (const [x] of peaks.sort((a, b) => b[1] - a[1])) {
    if (x < gap || w - x < gap || cuts.some((k) => Math.abs(x - k) < gap))
      continue;
    cuts.push(x);
    if (cuts.length === 39) break;
  }
  return cuts.sort((a, b) => a - b).map((x) => x / w);
}
