import test from "node:test";
import assert from "node:assert/strict";
import { project, validateShelf } from "../src/core/physical.mjs";
const book = {
  id: "abc",
  title: "Bosque",
  author: "Ana",
  page: 22,
  total: 300,
  photos: {},
  spine: false,
};
test("maps the whole trapezoid onto the book face", () => {
  const corners = [
    [0, 0],
    [100, 0],
    [80, 80],
    [20, 80],
  ];
  const point = project(corners);
  assert.deepEqual(point(0, 0), [0, 0]);
  assert.ok(Math.abs(point(0.5, 0.5)[1] - 50) < 0.01);
  assert.throws(() => project([...corners].reverse()));
});
test("physical shelf rejects corrupt progress, duplicate records and remote images", () => {
  assert.deepEqual(validateShelf([book]), [book]);
  for (const item of [
    { page: 301 },
    { photos: { front: "https://example.org" } },
    { title: " " },
    { page: -1 },
  ])
    assert.throws(() => validateShelf([{ ...book, ...item }]));
  assert.throws(() => validateShelf([book, book]));
});
import { findCorners, shelfStyle } from "../src/core/physical.mjs";
test("automatic crop handles perspective, narrow spines and low contrast", () => {
  const width = 160,
    height = 200,
    data = new Uint8ClampedArray(width * height * 4);
  assert.equal(findCorners({ data, width, height }), null);
  for (const half of [50, 13]) {
    data.fill(35);
    for (let y = 17; y < 182; y++)
      for (let x = 0; x < width; x++) {
        if (Math.abs(x - 80) < half - y * 0.025)
          data.fill(180, 4 * (y * width + x), 4 * (y * width + x) + 3);
      }
    const points = findCorners({ data, width, height });
    assert.ok(points);
    const expected = [
      [80 - half, 17],
      [80 + half, 17],
      [75 + half, 182],
      [85 - half, 182],
    ];
    points.forEach(([x, y], i) =>
      assert.ok(
        Math.hypot(x * width - expected[i][0], y * height - expected[i][1]) < 5,
      ),
    );
  }
});
test("legacy shelves open with default decor and imports reject invalid decorations", () => {
  assert.deepEqual(shelfStyle().objects, []);
  assert.throws(() =>
    shelfStyle({ ...shelfStyle(), objects: [{ kind: "url", x: 10, row: 1 }] }),
  );
  assert.throws(() => shelfStyle({ ...shelfStyle(), theme: "unknown" }));
});
