import { isbn13 } from "./shelf-scan.mjs";
export const localDay = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
function number(n, max) {
  if (!Number.isInteger(n) || n < 0 || n > max) throw Error("number");
  return n;
}
export function details(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error();
  const clean = {};
  for (const [key, limit] of Object.entries({
    isbn: 24,
    room: 64,
    caseName: 64,
    shelf: 64,
    loan: 100,
    due: 10,
    genre: 100,
    series: 100,
    link: 150,
    review: 3000,
    diary: 20000,
    quotes: 20000,
    pose: 12,
    added: 10,
  })) {
    const v = raw[key] ?? "";
    if (typeof v !== "string" || v.length > limit) throw Error(key);
    clean[key] = v;
  }
  if (clean.isbn && !isbn13(clean.isbn)) throw Error("ISBN");
  if (!["", "tilt", "flat"].includes(clean.pose)) throw Error("posture");
  clean.wish = raw.wish === true;
  clean.rating = number(raw.rating ?? 0, 5);
  if (!Array.isArray(raw.log ?? []) || (raw.log?.length ?? 0) > 10000)
    throw Error();
  clean.log = (raw.log ?? []).map(({ date, pages, seconds }) => {
    if (
      typeof date !== "string" ||
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date))
    )
      throw Error();
    return {
      date,
      pages: number(pages, 99999),
      seconds: number(seconds, 86400),
    };
  });
  return clean;
}
export function readingStats(books, year, month) {
  const dates = new Map(),
    groups = [new Map(), new Map(), new Map()],
    growth = Array(12).fill(0),
    days = new Set();
  let pages = 0,
    time = 0,
    monthly = 0,
    finished = 0;
  for (const b of books) {
    if (b.total && b.page === b.total) finished++;
    const m = b.meta ?? {};
    if (m.added?.startsWith(year + "-") && Number(m.added.slice(5, 7)) <= 12)
      growth[Number(m.added.slice(5, 7)) - 1]++;
    for (const entry of m.log ?? []) {
      const d = entry.date;
      days.add(d);
      if (!d.startsWith(year + "-")) continue;
      pages += entry.pages;
      time += entry.seconds;
      dates.set(d, (dates.get(d) ?? 0) + entry.pages);
      if (d.startsWith(month + "-")) monthly += entry.pages;
      [b.author, m.genre, m.series].forEach((key, i) => {
        if (key) groups[i].set(key, (groups[i].get(key) ?? 0) + entry.pages);
      });
    }
  }
  let streak = 0;
  const day = new Date();
  if (!days.has(localDay(day))) day.setDate(day.getDate() - 1);
  while (days.has(localDay(day))) {
    streak++;
    day.setDate(day.getDate() - 1);
  }
  return { dates, groups, growth, pages, time, monthly, finished, streak };
}
export function preferences(v = {}) {
  const material = v.material ?? "wood",
    season = v.season ?? "plain",
    background = v.background ?? "";
  if (
    !["wood", "glass", "metal", "vintage"].includes(material) ||
    !["plain", "winter", "autumn", "halloween", "fantasy", "nature"].includes(
      season,
    ) ||
    typeof background !== "string" ||
    background.length > 2000000 ||
    (background &&
      !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(background))
  )
    throw Error();
  return {
    material,
    season,
    background,
    brightness: number(v.brightness ?? 100, 150),
    monthGoal: number(v.monthGoal ?? 0, 999999),
    yearGoal: number(v.yearGoal ?? 0, 999999),
    streak: v.streak === true,
  };
}
