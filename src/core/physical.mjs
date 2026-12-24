import { details, preferences } from "./catalog.mjs";
export const faces = ["front", "spine", "edge", "back", "top", "bottom"];
export function validateShelf(items) {
  const ids = new Set();
  if (!Array.isArray(items)) throw Error();
  return items.map(
    ({ id, title, author, page, total, photos, spine, meta }) => {
      if (
        typeof id !== "string" ||
        !/^[a-z0-9-]{1,64}$/i.test(id) ||
        ids.has(id) ||
        typeof title !== "string" ||
        !title.trim() ||
        title.length > 150 ||
        typeof author !== "string" ||
        author.length > 120 ||
        typeof spine !== "boolean" ||
        !Number.isInteger(page) ||
        !Number.isInteger(total) ||
        page < 0 ||
        total < page ||
        total > 99999 ||
        !photos ||
        typeof photos !== "object" ||
        Array.isArray(photos)
      )
        throw Error();
      ids.add(id);
      for (const [key, value] of Object.entries(photos)) {
        if (
          !faces.includes(key) ||
          typeof value !== "string" ||
          value.length > 1200000 ||
          !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(value)
        )
          throw Error();
      }
      return {
        id,
        title: title.trim(),
        author,
        page,
        total,
        photos,
        spine,
        ...(meta === undefined ? {} : { meta: details(meta) }),
      };
    },
  );
}

// Map the unit square to a convex quadrilateral in source pixels.
export function project(points) {
  for (let i = 0; i < 4; i++) {
    const [x, y] = points[i],
      [u, v] = points[(i + 1) % 4],
      [s, t] = points[(i + 2) % 4];
    if ((u - x) * (t - y) - (v - y) * (s - x) < 1) throw Error();
  }
  const [[x, y], [a, b], [c, d], [e, f]] = points;
  const dx = a - c,
    dy = b - d,
    ex = e - c,
    ey = f - d,
    s = x - a + c - e,
    t = y - b + d - f;
  const det = dx * ey - ex * dy,
    g = (s * ey - ex * t) / det,
    h = (dx * t - s * dy) / det;
  return (u, v) => {
    const w = 1 + g * u + h * v;
    return [
      (x + (a - x + g * a) * u + (e - x + h * e) * v) / w,
      (y + (b - y + g * b) * u + (f - y + h * f) * v) / w,
    ];
  };
}

export function rectify(canvas, points, face) {
  const map = project(points),
    output = document.createElement("canvas");
  const w = (output.width = ["spine", "edge"].includes(face) ? 144 : 480);
  const h = (output.height = ["top", "bottom"].includes(face) ? 144 : 720);
  const ctx = output.getContext("2d"),
    img = ctx.createImageData(w, h);
  const source = canvas
    .getContext("2d")
    .getImageData(0, 0, canvas.width, canvas.height).data;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const [x, y] = map((i + 0.5) / w, (j + 0.5) / h);
      const p = (Math.floor(y) * canvas.width + Math.floor(x)) * 4;
      img.data.set(source.subarray(p, p + 4), (j * w + i) * 4);
    }
  ctx.putImageData(img, 0, 0);
  return output.toDataURL("image/jpeg", 0.86);
}

export async function openShelf() {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open("lector-libre-physical", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("books");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  // Compare the revision and update both records in the same IndexedDB transaction.
  const revisions = new Map();
  function transaction(key, write, decor) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("books", write ? "readwrite" : "readonly"),
        store = tx.objectStore("books");
      const revisionKey = "version:" + key;
      const check = store.get(revisionKey);
      let result, current;
      check.onsuccess = () => {
        current = check.result ?? 0;
        if (write) {
          if (revisions.get(key) !== current) {
            reject(Error("conflict"));
            tx.abort();
            return;
          }
          if (
            !current &&
            key.startsWith("profile-") &&
            revisions.get(key) === 0
          )
            store.add(write, key);
          else store.put(write, key);
          if (decor) store.put(decor, "decor");
          store.put(++current, revisionKey);
        } else {
          const req = store.get(key);
          req.onsuccess = () => (result = req.result);
        }
      };
      tx.oncomplete = () => {
        revisions.set(key, current);
        resolve(result);
      };
      tx.onabort = () => reject(tx.error);
    });
  }
  return {
    read: async () => validateShelf((await transaction("shelf")) ?? []),
    profile: (key) => transaction("profile-" + key),
    putProfile: (key, data) => transaction("profile-" + key, data),
    readStyle: async () => shelfStyle(await transaction("decor")),
    save: (books, decor) => transaction("shelf", books, decor),
    close: () => db.close(),
  };
}

export function shelfStyle(
  style = { theme: "oak", lights: false, greenery: false, objects: [] },
) {
  const { theme, lights, greenery, objects } = style;
  if (
    !["oak", "forest", "walnut", "midnight"].includes(theme) ||
    typeof lights !== "boolean" ||
    typeof greenery !== "boolean" ||
    !Array.isArray(objects) ||
    objects.length > 32
  )
    throw Error();
  return {
    settings: preferences(style.settings),
    theme,
    lights,
    greenery,
    objects: objects.map(({ kind, x, row }) => {
      if (
        !["plant", "lamp", "glass", "candle", "cat", "mug", "figure"].includes(
          kind,
        ) ||
        !Number.isFinite(x) ||
        x < 0 ||
        x > 100 ||
        !Number.isInteger(row) ||
        row < 0 ||
        row > 99
      )
        throw Error();
      return { kind, x, row };
    }),
  };
}
function triangle(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}
function quadrilateral(points) {
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  function chain(list) {
    const hull = [];
    for (const p of list) {
      while (hull.length > 1 && triangle(hull.at(-2), hull.at(-1), p) <= 0)
        hull.pop();
      hull.push(p);
    }
    return hull.slice(0, -1);
  }
  const hull = chain(points).concat(chain(points.reverse()));
  // Remove the vertex that loses the least enclosed area at each step.
  while (hull.length > 4) {
    let best = Infinity,
      index = 0;
    hull.forEach((p, i) => {
      const loss = triangle(hull.at(i - 1), p, hull[(i + 1) % hull.length]);
      if (loss < best) {
        best = loss;
        index = i;
      }
    });
    hull.splice(index, 1);
  }
  if (hull.length !== 4) return null;
  const sums = hull.map(([x, y]) => x + y),
    start = sums.indexOf(Math.min(...sums));
  return hull.slice(start).concat(hull.slice(0, start));
}

export function findCorners({ width: w, height: h, data }) {
  const n = w * h,
    gradient = new Uint8Array(n);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      for (let c = i * 4; c < i * 4 + 3; c++)
        gradient[i] = Math.max(
          gradient[i],
          Math.abs(data[c - 4] - data[c + 4]),
          Math.abs(data[c - w * 4] - data[c + w * 4]),
        );
    }
  let best = null,
    score = 0;
  for (const threshold of [74, 36, 18]) {
    const seen = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (seen[i] || gradient[i] < threshold) continue;
      const queue = [i];
      seen[i] = 1;
      for (let j = 0; j < queue.length; j++) {
        const k = queue[j];
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const next = k + dy * w + dx;
            if (!seen[next] && gradient[next] >= threshold) {
              queue.push(next);
              seen[next] = 1;
            }
          }
      }
      if (queue.length < Math.max(w, h) * 0.6) continue;
      const quad = quadrilateral(queue.map((k) => [k % w, Math.floor(k / w)]));
      if (!quad) continue;
      const area =
        (triangle(quad[0], quad[1], quad[2]) +
          triangle(quad[0], quad[2], quad[3])) /
        (2 * n);
      if (area < 0.035 || area > 0.96) continue;
      // Require support along all four edges, including short spine ends.
      let support = 1;
      for (let j = 0; j < 4; j++) {
        const [x, y] = quad[j],
          [u, v] = quad[(j + 1) % 4];
        if (Math.hypot(x - u, y - v) < 6) {
          support = 0;
          break;
        }
        let hits = 0;
        for (let s = 0; s < 32; s++) {
          const a = Math.round(x + ((u - x) * s) / 32),
            b = Math.round(y + ((v - y) * s) / 32);
          let strength = 0;
          for (let dy = -2; dy <= 2; dy++)
            for (let dx = -2; dx <= 2; dx++) {
              if (a + dx >= 0 && a + dx < w && b + dy >= 0 && b + dy < h)
                strength = Math.max(strength, gradient[(b + dy) * w + a + dx]);
            }
          if (strength >= threshold) hits++;
        }
        support = Math.min(support, hits / 32);
      }
      const rank = area * support * support;
      if (support >= 0.66 && rank > score) {
        score = rank;
        best = quad.map(([x, y]) => [(x + 0.5) / w, (y + 0.5) / h]);
      }
    }
  }
  return best ?? framedEdges(w, h, data);
}

// When texture joins a book to its background, look for sustained edges
// on opposite sides of the center instead of a closed contour.
function framedEdges(w, h, data) {
  if (Math.min(w, h) < 40) return null;
  function edge(vertical, side, start, end) {
    const extent = vertical ? w : h,
      length = vertical ? h : w,
      step = vertical ? 4 : w * 4;
    let best = 0,
      line = null;
    for (let center = 3; center < extent - 3; center++) {
      if ((center - extent / 2) * side < 4) continue;
      for (let drift = -12; drift <= 12; drift++) {
        const slope = drift / 80;
        let sum = 0,
          votes = 0;
        for (let j = start; j < end; j++) {
          const at = Math.round(center + (j - length / 2) * slope);
          if (at < 2 || at >= extent - 2) continue;
          const offset = (vertical ? j * w + at : at * w + j) * 4;
          let contrast = 0;
          for (let k = offset; k < offset + 3; k++)
            contrast = Math.max(
              contrast,
              Math.abs(data[k - step] - data[k + step]),
            );
          sum += Math.min(50, contrast);
          if (contrast >= 18) votes++;
        }
        const strength = sum / (end - start);
        if (votes < (end - start) * 0.48 || strength < 17) continue;
        const score =
          strength *
          (vertical
            ? 1 + 0.35 * Math.abs(center / extent - 0.5)
            : 0.7 + Math.abs(center / extent - 0.5));
        if (score > best) {
          best = score;
          line = { slope, origin: center - (slope * length) / 2 };
        }
      }
    }
    return line;
  }
  const sides = [-1, 1].map((dir) =>
    edge(true, dir, Math.floor(h * 0.07), Math.floor(h * 0.84)),
  );
  if (!sides.every(Boolean)) return null;
  const [l, r] = sides.map((line) =>
    Math.round(line.origin + (line.slope * h) / 2),
  );
  if (r - l < 9) return null;
  const ends = [-1, 1].map((dir) => edge(false, dir, l + 1, r - 1));
  if (!ends.every(Boolean)) return null;
  const points = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ].map(([i, j]) => {
    const a = sides[i],
      b = ends[j],
      x = (a.origin + a.slope * b.origin) / (1 - a.slope * b.slope);
    return [x / w, (b.origin + b.slope * x) / h];
  });
  if (
    points.flat().some((v) => v < 0 || v > 1) ||
    points[3][1] - points[0][1] < 0.35
  )
    return null;
  try {
    project(points.map(([x, y]) => [x * w, y * h]));
    return points;
  } catch {
    return null;
  }
}
