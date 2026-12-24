import { details, localDay } from "./core/catalog.mjs";
import { isbn13, matchKey, seams } from "./core/shelf-scan.mjs";
export function frame(source, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  if (source)
    canvas
      .getContext("2d")
      .drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}
export function recognition() {
  const url = globalThis.inlineEngine
    ? URL.createObjectURL(
        new Blob([globalThis.inlineEngine], { type: "text/javascript" }),
      )
    : new URL("scan/worker.js", document.baseURI);
  const worker = new Worker(url);
  let rejectActive,
    closed = false;
  function close() {
    closed = true;
    worker.terminate();
    if (typeof url === "string") URL.revokeObjectURL(url);
    rejectActive?.(Error("cancelled"));
  }
  async function read(canvas, mode = 6) {
    if (closed) throw Error();
    const { width, height } = canvas,
      pixels = canvas.getContext("2d").getImageData(0, 0, width, height).data;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(Error("timeout"));
        close();
      }, 30000);
      rejectActive = (e) => {
        clearTimeout(timeout);
        reject(e);
      };
      worker.onerror = rejectActive;
      worker.onmessage = ({ data }) => {
        clearTimeout(timeout);
        rejectActive = null;
        if (data.error) reject(Error(data.error));
        else resolve(data);
      };
      worker.postMessage({ pixels, width, height, mode }, [pixels.buffer]);
    });
  }
  return { read, close };
}
export async function scanText(canvas, engine, vertical) {
  if (!vertical) return (await engine.read(canvas)).text;
  const scale = Math.min(1700 / canvas.height, 3, 480 / canvas.width);
  let best = { text: "", score: -1 };
  for (const dir of [-1, 1]) {
    const plate = frame(
      null,
      canvas.height * scale + 28,
      canvas.width * scale + 28,
    );
    const ctx = plate.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, plate.width, plate.height);
    ctx.translate(plate.width / 2, plate.height / 2);
    ctx.rotate((dir * Math.PI) / 2);
    ctx.drawImage(
      canvas,
      (-canvas.width * scale) / 2,
      (-canvas.height * scale) / 2,
      canvas.width * scale,
      canvas.height * scale,
    );
    const result = await engine.read(plate, 6);
    if (result.text && result.score > best.score) best = result;
  }
  return best.score >= 20 ? best.text : "";
}
export async function localScript(name) {
  const key = name === "qr" ? "qrcode" : "ZXing";
  if (!globalThis[key])
    await new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = new URL("scan/" + name + ".js", document.baseURI);
      s.onload = resolve;
      s.onerror = reject;
      document.head.append(s);
    });
  return globalThis[key];
}
export async function codeFrom(canvas, qr = false) {
  const z = await localScript("zxing");
  const src = new z.HTMLCanvasElementLuminanceSource(canvas);
  const bits = new z.BinaryBitmap(new z.HybridBinarizer(src));
  return (qr ? new z.QRCodeReader() : new z.EAN13Reader())
    .decode(bits)
    .getText();
}
export function scanShelf({
  dlg,
  page,
  show,
  button,
  el,
  t,
  pick,
  books,
  digital,
  commit,
  message,
  drag,
}) {
  let engine,
    rows = [],
    working = false,
    source,
    parts = [],
    active = true;
  const close = () => {
    active = false;
    engine?.close();
    dlg.removeEventListener("close", close);
  };
  dlg.addEventListener("close", close, { once: true });
  const exit = () => {
    if (rows.length && !confirm(t("¿Descartar los cambios?"))) return;
    close();
    show();
  };
  page("Escanear repisa", exit);
  const toolbar = el("div", "ph-row"),
    area = el("section", "scan-area"),
    results = el("div", "scan-results"),
    status = el("p", "ph-note");
  status.role = "status";
  function load(image) {
    if (!active) {
      image.close();
      return;
    }
    if (rows.length && !confirm(t("¿Descartar los cambios?"))) {
      image.close();
      return;
    }
    const k = Math.min(1, 4096 / image.width, 3072 / image.height);
    source = frame(image, image.width * k, image.height * k);
    image.close();
    setup();
  }
  const take = button("Cámara", () => pick(true, load, area)),
    file = button("Elegir foto", () => pick(false, load, area));
  toolbar.append(take, file);
  dlg.append(
    el(
      "p",
      "ph-note",
      t(
        "Fotografía el estante de frente. Indica cuántas filas hay y ajusta el marco de cada una.",
      ),
    ),
    toolbar,
    area,
    status,
    results,
  );
  function setup() {
    rows = [];
    area.replaceChildren();
    results.replaceChildren();
    status.textContent = "";
    const box = el("div", "scan-box"),
      lines = el("div", "scan-lines"),
      frameBox = el("div", "scan-frame");
    box.append(source, frameBox, lines);
    const sliders = el("div", "scan-limits"),
      actions = el("div", "ph-row");
    let bounds = [0, 100, 0, 100];
    let currentRow = 0;
    let shelves = [{ bounds, parts: [] }];
    const countLabel = el("label", "", t("Filas en la foto")),
      count = el("select", ""),
      rowLabel = el("label", "", t("Ajustar fila")),
      rowSelect = el("select", "");
    for (let i = 1; i <= 8; i++) count.add(new Option(i, i));
    countLabel.append(count);
    rowLabel.append(rowSelect);
    rowSelect.add(new Option(1, 0));
    sliders.append(countLabel, rowLabel);
    function switchRow(index) {
      shelves[currentRow] = { bounds, parts };
      currentRow = index;
      rowSelect.value = index;
      bounds = shelves[index].bounds;
      parts = shelves[index].parts;
      Array.from(sliders.querySelectorAll("input")).forEach(
        (input, i) => (input.value = bounds[i]),
      );
      chosen = parts.length - 1;
      display();
    }
    rowSelect.onchange = () => {
      if (clear()) switchRow(+rowSelect.value);
      else rowSelect.value = currentRow;
    };
    count.onchange = () => {
      if (!clear()) {
        count.value = shelves.length;
        return;
      }
      const total = +count.value;
      rowSelect.replaceChildren();
      shelves = [];
      for (let i = 0; i < total; i++) {
        rowSelect.add(new Option(i + 1, i));
        bounds = [
          0,
          100,
          Math.round((i * 100) / total),
          Math.round(((i + 1) * 100) / total),
        ];
        parts = propose();
        shelves.push({ bounds, parts });
      }
      currentRow = total - 1;
      switchRow(0);
    };

    const clear = () => {
      if (rows.length && !confirm(t("¿Descartar los cambios?"))) return false;
      rows = [];
      results.replaceChildren();
      status.textContent = "";
      return true;
    };
    function piece(start = 0, end = 1) {
      const l =
        ((bounds[0] + (bounds[1] - bounds[0]) * start) / 100) * source.width;
      const w = (source.width * (bounds[1] - bounds[0]) * (end - start)) / 100;
      const h = (source.height * (bounds[3] - bounds[2])) / 100;
      const canvas = frame(null, w, h);
      canvas
        .getContext("2d")
        .drawImage(
          source,
          l,
          (bounds[2] * source.height) / 100,
          w,
          h,
          0,
          0,
          canvas.width,
          canvas.height,
        );
      return canvas;
    }
    function display() {
      const inset = `${bounds[2]}% ${100 - bounds[1]}% ${100 - bounds[3]}% ${bounds[0]}%`;
      frameBox.style.inset = lines.style.inset = inset;
      lines.replaceChildren();
      parts.forEach((pos, i) => {
        const line = button(
          "",
          () => {
            if (working) return;
            chosen = i;
            highlight();
          },
          "scan-line",
        );
        line.setAttribute("aria-label", t("Separador") + " " + (i + 1));
        line.style.left = pos * 100 + "%";
        const update = (x) => {
          if (working || !clear()) return;
          parts[i] = Math.max(
            (parts[i - 1] ?? 0) + 0.008,
            Math.min((parts[i + 1] ?? 1) - 0.008, x),
          );
          line.style.left = parts[i] * 100 + "%";
        };
        drag(
          line,
          () => {
            chosen = i;
            highlight();
          },
          (e) => {
            const rect = lines.getBoundingClientRect();
            update((e.clientX - rect.left) / rect.width);
          },
        );
        line.onkeydown = (e) => {
          if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
            e.preventDefault();
            chosen = i;
            update(parts[i] + (e.key === "ArrowRight" ? 0.004 : -0.004));
            highlight();
          }
        };
        lines.append(line);
      });
      highlight();
    }
    let chosen = -1;
    function highlight() {
      Array.from(lines.children).forEach((n, i) =>
        n.setAttribute("aria-pressed", String(i === chosen)),
      );
      remove.disabled = chosen < 0;
      add.disabled = parts.length >= 39;
      shelves[currentRow] = { bounds, parts };
      run.textContent =
        t("Leer lomos") +
        " (" +
        shelves.reduce((n, row) => n + 1 + row.parts.length, 0) +
        ")";
    }
    function propose() {
      const full = piece(),
        k = Math.min(1, 1250 / full.width, 400 / full.height),
        small = frame(full, full.width * k, full.height * k);
      return seams(
        small.getContext("2d").getImageData(0, 0, small.width, small.height),
      );
    }
    function detect() {
      parts = propose();
      chosen = parts.length - 1;
      display();
    }
    ["Izquierda", "Derecha", "Superior", "Inferior"].forEach((name, i) => {
      const label = el("label", "", t(name)),
        range = el("input", "");
      range.type = "range";
      range.min = 0;
      range.max = 100;
      range.value = bounds[i];
      range.oninput = () => {
        if (!clear()) {
          range.value = bounds[i];
          return;
        }
        bounds[i] =
          i % 2
            ? Math.max(bounds[i - 1] + 4, +range.value)
            : Math.min(bounds[i + 1] - 4, +range.value);
        range.value = bounds[i];
        detect();
      };
      label.append(range);
      sliders.append(label);
    });
    const add = button("Dividir", () => {
      if (!clear()) return;
      const cuts = [0, ...parts, 1];
      const gaps = cuts.slice(1).map((x, i) => x - cuts[i]);
      chosen = gaps.indexOf(Math.max(...gaps));
      parts.splice(chosen, 0, cuts[chosen] + gaps[chosen] / 2);
      display();
    });
    const remove = button("Quitar separador", () => {
      if (chosen < 0 || !clear()) return;
      parts.splice(chosen, 1);
      chosen = Math.min(chosen, parts.length - 1);
      display();
    });
    const stop = button("Detener", () => {
      engine?.close();
    });
    stop.hidden = true;
    const run = button(
      "Leer lomos",
      async () => {
        if (working || !clear()) return;
        working = true;
        actions.inert = box.inert = toolbar.inert = sliders.inert = true;
        stop.hidden = false;
        const tasks = shelves.flatMap((s, row) => {
          const cuts = [0, ...s.parts, 1];
          return cuts
            .slice(1)
            .map((end, i) => ({ row, from: cuts[i], end, bounds: s.bounds }));
        });
        const sampleAt = (i) => {
          const task = tasks[i],
            previous = bounds;
          bounds = task.bounds;
          const sample = piece(task.from, task.end);
          bounds = previous;
          return sample;
        };
        if (tasks.length > 100) {
          message("Hasta 100 libros por foto. Ajusta los separadores.");
          working = false;
          actions.inert = box.inert = toolbar.inert = sliders.inert = false;
          stop.hidden = true;
          return;
        }
        let failed = false;
        try {
          engine = recognition();
          for (let i = 0; i < tasks.length; i++) {
            status.textContent =
              t("Leyendo") + " " + (i + 1) + " / " + tasks.length;
            const sample = sampleAt(i);
            const text = await scanText(sample, engine, true);
            if (!active) return;
            rows.push(record(sample, text, tasks[i].row));
          }
        } catch {
          failed = true;
        } finally {
          engine?.close();
          engine = null;
          working = false;
          actions.inert = box.inert = toolbar.inert = sliders.inert = false;
          stop.hidden = true;
        }
        if (!active) return;
        for (let i = rows.length; i < tasks.length; i++)
          rows.push(record(sampleAt(i), "", tasks[i].row));
        status.textContent = t(
          failed
            ? "Lectura interrumpida. Completa los títulos a mano."
            : "Revisa los títulos y desmarca los que no quieras guardar.",
        );
        review();
      },
      "primary",
    );
    actions.append(
      button("Girar foto", () => {
        if (!clear()) return;
        const turned = frame(null, source.height, source.width),
          ctx = turned.getContext("2d");
        ctx.translate(turned.width, 0);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(source, 0, 0);
        source = turned;
        setup();
      }),
      button("Detectar", () => {
        if (clear()) detect();
      }),
      add,
      remove,
      run,
    );
    area.append(
      box,
      sliders,
      el(
        "p",
        "ph-note",
        t(
          "Arrastra las líneas para separar los libros. Dividir corta el espacio más ancho.",
        ),
      ),
      actions,
      stop,
    );
    detect();
  }
  function record(canvas, text, row) {
    const [title = "", ...rest] = text
      .split(/\n+/)
      .map((x) => x.trim())
      .filter(Boolean);
    return {
      id: crypto.randomUUID(),
      meta: details({ added: localDay(), shelf: String(row + 1) }),
      title: title.slice(0, 150),
      author: rest.join(" ").slice(0, 120),
      page: 0,
      total: 0,
      spine: true,
      photos: { spine: frame(canvas, 144, 720).toDataURL("image/jpeg", 0.86) },
    };
  }
  function review() {
    const checks = [],
      labels = [],
      known = new Set([...books, ...digital].map((b) => matchKey(b.title))),
      counts = new Map();
    const save = button(
      "Guardar selección",
      async () => {
        const selected = rows.filter((_, i) => checks[i].checked);
        if (!selected.length || selected.some((b) => !b.title.trim())) {
          message("Indica el título y comprueba las páginas.");
          return;
        }
        if (
          selected.some((b) => duplicate(b)) &&
          !confirm(t("Hay coincidencias. ¿Guardar otra copia?"))
        )
          return;
        await commit([...books, ...selected]);
        if (!results.isConnected) close();
      },
      "primary",
    );
    function duplicate(b) {
      const key = matchKey(b.title);
      return (
        key &&
        (known.has(key) ||
          (counts.get(key) ?? 0) > (checks[rows.indexOf(b)]?.checked ? 1 : 0))
      );
    }
    function refresh() {
      counts.clear();
      rows.forEach((b, i) => {
        if (checks[i].checked) {
          const k = matchKey(b.title);
          counts.set(k, (counts.get(k) ?? 0) + 1);
        }
      });
      labels.forEach(
        (label, i) =>
          (label.textContent = duplicate(rows[i])
            ? t("Posible duplicado")
            : ""),
      );
      save.disabled = !checks.some((c) => c.checked);
    }
    rows.forEach((book, i) => {
      if (!i || rows[i - 1].meta.shelf !== book.meta.shelf)
        results.append(el("h3", "", t("Repisa") + " " + book.meta.shelf));
      const line = el("div", "scan-record"),
        img = el("img", ""),
        check = el("input", ""),
        fields = el("div", ""),
        note = el("small", "");
      img.src = book.photos.spine;
      img.alt = t("Lomo") + " " + (i + 1);
      check.type = "checkbox";
      check.setAttribute("aria-label", t("Añadir") + " " + (i + 1));
      check.checked = !duplicate(book);
      if (check.checked) counts.set(matchKey(book.title), 1);
      check.onchange = refresh;
      checks.push(check);
      labels.push(note);
      for (const [key, name] of [
        ["title", "Título"],
        ["author", "Autor"],
      ]) {
        const input = el("input", "");
        input.placeholder = t(name);
        input.setAttribute("aria-label", t(name) + " " + (i + 1));
        input.maxLength = key === "title" ? 150 : 120;
        input.value = book[key];
        input.oninput = () => {
          book[key] = input.value;
          refresh();
        };
        fields.append(input);
      }
      fields.append(note);
      line.append(check, img, fields);
      results.append(line);
    });
    results.append(save);
    refresh();
    status.scrollIntoView({ block: "start" });
  }
}
