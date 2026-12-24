import { shelfPhotos } from "./shelf-photo.mjs";
import { decorate, stylePanel } from "./shelf-decor.mjs";
import { el, drag } from "./shelf-elements.mjs";
import { isbn13, matchKey } from "./core/shelf-scan.mjs";
import { details, localDay } from "./core/catalog.mjs";
import {
  bookTools,
  dashboard,
  field,
  fold,
  shelfPicture,
  askLocal,
} from "./reading-room.mjs";
import {
  mergeBooks,
  secret,
  seal,
  unseal,
  downloadFile,
  exchange,
} from "./shelf-exchange.mjs";
import { scanShelf } from "./shelf-scan.mjs";
import {
  shelfStyle,
  faces,
  openShelf,
  validateShelf,
} from "./core/physical.mjs";
import "./physical.css";

const labels = [
  "Portada",
  "Lomo",
  "Canto",
  "Contraportada",
  "Superior",
  "Inferior",
];
const colors = ["#714538", "#254958", "#465541", "#83422d", "#453851"];
function surface(node, book, face) {
  node.style.backgroundImage = book.photos[face]
    ? `url("${book.photos[face]}")`
    : "";
  node.textContent = book.photos[face]
    ? ""
    : face === "front" || face === "spine"
      ? book.title
      : "";
}
export async function physicalShelf(
  root,
  t,
  nativePick = null,
  digital = [],
  openDigital = null,
  invoke = null,
) {
  const dlg = el("dialog", "ph"),
    q = (s) => dlg.querySelector(s);
  root.append(dlg);
  dlg.setAttribute("aria-label", t("Libros físicos"));
  let profile = "",
    pass = "",
    room = "",
    db,
    decor = shelfStyle(),
    books = [],
    pending = false,
    back = () => dlg.close();
  dlg.onclose = () => {
    pass = "";
    db?.close();
    dlg.remove();
  };
  dlg.oncancel = (e) => {
    e.preventDefault();
    if (!pending) back();
  };
  dlg.showModal();
  function button(label, action, cls = "") {
    const b = el("button", cls, t(label));
    b.type = "button";
    b.onclick = action;
    return b;
  }
  function message(text) {
    q(".ph-error").textContent = t(text);
    dlg.scrollTop = 0;
  }
  function page(title, exit) {
    back = exit;
    dlg.innerHTML =
      '<header><h2></h2></header><p role="alert" class="ph-error"></p>';
    q("h2").textContent = t(title);
    q("header").append(button("Cerrar", exit));
    dlg.scrollTop = 0;
    q("button").focus();
  }
  async function storeShelf(next, style) {
    if (profile) {
      const packet = await seal({ books: next, decor: style || decor }, pass);
      await db.putProfile(profile, packet);
    } else await db.save(next, style);
  }
  async function chooseProfile() {
    page("Perfiles privados", show);
    dlg.append(
      el(
        "p",
        "ph-note",
        t(
          "El estante general es visible. Cada perfil privado empieza vacío y se cifra por separado. Sin la clave no hay recuperación. Cierra el perfil al terminar.",
        ),
      ),
    );
    const name = field(dlg, t("Nombre de perfil"), "", () => {}, "text", 60);
    const unlock = button("Crear o abrir perfil", async () => {
      const key = name.value.trim();
      if (!key || pending) return;
      pending = true;
      try {
        const existing = await db.profile(key);
        const pwd = await secret(
          dlg,
          t(existing ? "Desbloquear" : "Crear clave de 8 caracteres o más"),
          !existing,
        );
        if (!pwd) return;
        const value = existing
          ? await unseal(existing, pwd)
          : { books: [], decor: shelfStyle() };
        const next = validateShelf(value.books),
          style = shelfStyle(value.decor);
        if (!existing) await db.putProfile(key, await seal(value, pwd));
        profile = key;
        pass = pwd;
        books = next;
        decor = style;
        room = "";
        show();
      } catch {
        message("Clave incorrecta o perfil no disponible.");
      } finally {
        pending = false;
      }
    });
    dlg.append(unlock);
  }
  async function commit(list, style) {
    if (pending) return;
    pending = true;
    dlg.inert = true;
    try {
      const next = validateShelf(list);
      await storeShelf(next, style);
      if (style) decor = style;
      books = next;
      show();
    } catch (e) {
      message(
        e.message === "conflict"
          ? "Otra ventana guardó cambios. Cierra y vuelve a abrir el estante."
          : "No se pudo guardar. Comprueba el espacio disponible.",
      );
    } finally {
      pending = false;
      dlg.inert = false;
    }
  }
  const { pickImage, crop } = shelfPhotos({
    dlg,
    button,
    t,
    message,
    nativePick,
  });
  function show() {
    page("Libros físicos", () => dlg.close());
    if (profile) q("h2").textContent += " · " + profile;
    const tools = el("div", "ph-row");
    tools.append(
      button("Añadir libro físico", () => edit()),
      button("Exportar estante", () => {
        if (profile && !confirm(t("Esta copia no estará cifrada. ¿Continuar?")))
          return;

        let batch = [],
          size = 0;
        const savePart = (part) => {
          const a = el("a", "");
          a.href = URL.createObjectURL(
            new Blob(
              [
                JSON.stringify({
                  format: "LL-physical-1",
                  decor,
                  books: batch,
                }),
              ],
              {
                type: "application/json",
              },
            ),
          );
          a.download = "lector-libre-fisicos-" + part + ".json";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        };
        let part = 1;
        for (const b of books) {
          const bytes = new Blob([JSON.stringify(b)]).size + 1;
          if (size + bytes > 95 * 1024 * 1024) {
            savePart(part++);
            batch = [];
            size = 0;
          }
          batch.push(b);
          size += bytes;
        }
        savePart(part);
      }),
      button("Importar estante", () => {
        const file = el("input", "");
        file.type = "file";
        file.accept = ".json";
        file.onchange = async () => {
          try {
            const f = file.files[0];
            if (!f || f.size > 100 * 1024 * 1024) throw Error();
            let data = JSON.parse(await f.text());
            if (data.format === "LL-locked-1") {
              const password = await secret(dlg, t("Desbloquear"));
              if (!password) return;
              data = await unseal(data, password);
            }
            if (data.format !== "LL-physical-1") throw Error();
            const incoming = validateShelf(data.books);
            const style =
              data.decor === undefined ? null : shelfStyle(data.decor);
            const merged = mergeBooks(books, incoming, t);
            if (!merged) return;
            const restore =
              style && confirm(t("¿Usar la decoración de esta copia?"));
            if (
              merged.length === books.length &&
              merged.every((b, i) => b === books[i]) &&
              !restore
            )
              return message("No hay libros nuevos.");
            await commit(merged, restore ? style : null);
          } catch {
            message("Archivo no válido o mayor de 100 MB.");
          }
        };
        file.click();
      }),
    );

    tools.insertBefore(
      button("Decorar", () => {
        page("Decorar", show);
        const preview = shelf.cloneNode(true);
        preview.querySelectorAll(".ph-item").forEach((b) => {
          b.disabled = true;
          b.draggable = false;
        });
        const panel = stylePanel(
          preview,
          decor,
          t,
          button,
          async (style) => {
            if (pending) return;
            pending = true;
            dlg.inert = true;
            try {
              await storeShelf(books, style);
              decor = style;
              show();
            } catch {
              message("No se pudo guardar. Comprueba el espacio disponible.");
            } finally {
              pending = false;
              dlg.inert = false;
            }
          },
          show,
        );
        dlg.append(panel, preview);
      }),
      tools.children[1],
    );
    tools.prepend(
      button(
        "Escanear repisa",
        () =>
          scanShelf({
            dlg,
            page,
            show,
            button,
            el,
            t,
            pick: pickImage,
            books,
            digital,
            commit,
            message,
            drag,
          }),
        "primary",
      ),
    );
    dlg.append(
      tools,
      el(
        "p",
        "ph-note",
        t(
          "Las fotos se guardan aquí. Exporta este estante por separado del ZIP digital.",
        ),
      ),
    );
    const more = fold(dlg, t("Lectura, perfiles y copias"));
    const buttons = el("div", "ph-row");
    more.append(buttons);
    const shelf = el("div", "ph-shelf");
    const filter = el("div", "ph-filters");
    let query = "",
      condition = "";
    const search = field(filter, t("Buscar"), "", (v) => {
      query = matchKey(v);
      applyFilters();
    });
    search.type = "search";
    const rooms = [...new Set(books.map((b) => b.meta?.room).filter(Boolean))];
    if (!rooms.includes(room)) room = "";
    field(
      filter,
      t("Habitación"),
      room,
      (v) => {
        room = v;
        applyFilters();
      },
      [["", t("Todas")], ...rooms.map((r) => [r, r])],
    );
    field(
      filter,
      t("Vista"),
      condition,
      (v) => {
        condition = v;
        applyFilters();
      },
      [
        ["", t("Todos")],
        ["loan", t("Préstamos")],
        ["wish", t("Lista de deseos")],
        ["unfinished", t("Por leer")],
      ],
    );
    const empty = el("p", "ph-note", t("Sin coincidencias"));
    function applyFilters() {
      let count = 0;
      shelf.querySelectorAll(".ph-item").forEach((node, i) => {
        const b = books[i],
          m = b.meta ?? {};
        node.hidden =
          !matchKey(
            [
              b.title,
              b.author,
              m.isbn,
              m.room,
              m.genre,
              m.series,
              m.caseName,
              m.shelf,
              m.loan,
              m.quotes,
              m.diary,
            ].join(" "),
          ).includes(query) ||
          (!!room && m.room !== room) ||
          (condition === "unfinished"
            ? !!b.total && b.page === b.total
            : !!condition && !m[condition]);
        if (!node.hidden) count++;
      });
      empty.hidden = !!count || !books.length;
    }
    if (books.length) dlg.append(filter, empty);
    function eligible() {
      const nodes = shelf.querySelectorAll(".ph-item");
      return books
        .map((b, i) => ({ b, i }))
        .filter(
          ({ b, i }) =>
            !nodes[i].hidden && !b.meta?.wish && (!b.total || b.page < b.total),
        );
    }
    const ai = (fragment, question, previous) =>
      askLocal(fragment, question, previous, invoke);
    buttons.append(
      button("Mi lectura", () => {
        page("Mi lectura", show);
        dashboard({
          download: downloadFile,
          books,
          decor,
          button,
          el,
          t,
          dlg,
          save: (style) => commit(books, style),
        });
      }),
      button("Ruleta", () => {
        const pool = eligible();
        if (pool.length) edit(pool[Math.floor(Math.random() * pool.length)].i);
        else message("Sin coincidencias");
      }),
      button("Recomendación local", async () => {
        const pool = eligible().slice(0, 50);
        if (!pool.length) return message("Sin coincidencias");
        if (
          !confirm(t("¿Enviar títulos, géneros y valoraciones a Ollama local?"))
        )
          return;
        const answer = el("p", "ph-answer", t("Leyendo"));
        more.append(answer);
        try {
          answer.textContent = await ai(
            JSON.stringify({
              favoritos: books
                .filter((b) => b.meta?.rating >= 4)
                .slice(0, 12)
                .map((b) => [b.title, b.meta.genre, b.meta.rating]),
              candidatos: pool.map(({ b }) => [b.title, b.meta?.genre]),
            }),
            "Recomienda solo un candidato de esta lista según mis favoritos. Explica por qué sin spoilers.",
            "",
          );
        } catch {
          answer.textContent = t(
            "No se pudo consultar Ollama local con qwen3:4b.",
          );
        }
      }),
      button("Guardar imagen", () =>
        shelfPicture(shelf, decor, downloadFile).catch(() =>
          message("No se pudo guardar. Comprueba el espacio disponible."),
        ),
      ),
      button("Copia cifrada", async () => {
        const pwd = await secret(
          dlg,
          t("Crear clave de 8 caracteres o más"),
          true,
        );
        if (!pwd) return;
        try {
          const packet = await seal(
            { format: "LL-physical-1", books, decor },
            pwd,
          );
          downloadFile(
            new Blob([JSON.stringify(packet)], { type: "application/json" }),
            "estante-privado.json",
          );
        } catch {
          message("No se pudo cifrar. El máximo es 70 MB.");
        }
      }),
      button("Transferencia local", () =>
        exchange({
          dlg,
          page,
          show,
          button,
          t,
          books,
          decor,
          commit,
          el,
          pick: pickImage,
        }),
      ),
    );
    tools.append(
      button(
        profile ? "Bloquear" : "Perfiles privados",
        profile ? () => dlg.close() : chooseProfile,
      ),
    );

    if (!books.length) {
      const empty = el("div", "ph-empty");
      empty.append(
        el("h3", "", t("Tu primer libro en papel")),
        el(
          "p",
          "",
          t(
            "Añade el título y fotografía la portada o el lomo. Puedes completar las otras caras después.",
          ),
        ),
      );
      shelf.append(empty);
    }
    books.forEach((b, i) => {
      const n = button(
        "",
        () => edit(i),
        "ph-item" + (b.spine ? " narrow" : ""),
      );
      n.setAttribute(
        "aria-label",
        b.title + " " + b.author + " " + b.page + "/" + b.total,
      );
      n.title = [b.title, b.meta?.loan, b.meta?.due]
        .filter(Boolean)
        .join(" · ");
      n.dataset.pose = b.meta?.pose ?? "";
      if (b.meta?.loan || b.meta?.wish)
        n.append(el("small", "ph-tag", b.meta.loan ? "↗" : "♡"));

      const cover = el("span", "ph-cover");
      cover.style.backgroundColor = colors[b.id.charCodeAt(0) % colors.length];
      surface(cover, b, b.spine ? "spine" : "front");
      n.append(cover);
      if (b.total) {
        const meter = el("progress", "");
        meter.max = b.total;
        meter.value = b.page;
        n.append(meter);
      }
      n.draggable = true;
      n.ondragstart = (e) => e.dataTransfer.setData("text/plain", b.id);
      n.ondragover = (e) => e.preventDefault();
      n.ondrop = (e) => {
        e.preventDefault();
        const from = books.findIndex(
          (x) => x.id === e.dataTransfer.getData("text/plain"),
        );
        if (from >= 0) move(from, i);
      };
      shelf.append(n);
    });
    applyFilters();
    decorate(shelf, decor, t, false);
    dlg.append(shelf);
  }
  function move(from, to) {
    const next = [...books];
    next.splice(to, 0, ...next.splice(from, 1));
    return commit(next);
  }
  function edit(index = -1) {
    const book =
      index < 0
        ? {
            id: crypto.randomUUID(),
            title: "",
            author: "",
            page: 0,
            total: 0,
            photos: {},
            spine: false,
          }
        : structuredClone(books[index]);
    if (!book.meta)
      book.meta = details({
        added: index < 0 ? localDay() : "",
        room: index < 0 ? room : "",
      });
    const initial = JSON.stringify(book);
    const leave = () => {
      if (
        (JSON.stringify(book) === initial && !session.pending()) ||
        confirm(t("¿Descartar los cambios?"))
      )
        show();
    };
    page(index < 0 ? "Añadir libro físico" : "Editar libro físico", leave);
    const grid = el("div", "ph-grid"),
      left = el("div", "ph-left"),
      form = el("form", "ph-form");
    grid.append(left, form);
    dlg.append(grid);
    const stage = el("div", "ph-stage"),
      cube = el("div", "ph-book");
    let yaw = 32,
      pitch = -12;
    const rotate = () =>
      (cube.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg)`);
    let sx, sy;
    drag(
      stage,
      (e) => {
        sx = e.clientX - yaw;
        sy = e.clientY + pitch;
      },
      (e) => {
        yaw = e.clientX - sx;
        pitch = sy - e.clientY;
        rotate();
      },
    );
    stage.append(cube);
    rotate();
    const tabs = el("div", "ph-tabs"),
      actions = el("div", "ph-row");
    let selected = 0;
    function refresh() {
      faces.forEach((face, i) => {
        surface(cube.children[i], book, face);
        const tab = tabs.children[i];
        tab.setAttribute("aria-pressed", String(selected === i));
        tab.textContent = (book.photos[face] ? "✓ " : "") + t(labels[i]);
      });
      actions.lastChild.disabled = !book.photos[faces[selected]];
    }
    faces.forEach((face, i) => {
      cube.append(el("div", "ph-face " + face));
      tabs.append(
        button(labels[i], () => {
          selected = i;
          yaw = [0, 90, -90, 180, 0, 0][i];
          pitch = [0, 0, 0, 0, -90, 90][i];
          rotate();
          refresh();
        }),
      );
    });
    function pick(camera) {
      const face = faces[selected];
      return pickImage(
        camera,
        (image) => {
          crop(image, face, (value) => {
            book.photos[face] = value;
            if (face === "spine" && !book.photos.front)
              check.checked = book.spine = true;
            refresh();
          });
        },
        grid,
        labels[selected],
      );
    }
    actions.append(
      button("Cámara", () => pick(true)),
      button("Elegir foto", () => pick(false)),
      button("Quitar foto", () => {
        delete book.photos[faces[selected]];
        refresh();
      }),
    );
    left.append(
      stage,
      el("p", "ph-note", t("Arrastra el libro para girarlo o elige una cara.")),
      tabs,
      actions,
    );
    refresh();
    for (const [key, label, max] of [
      ["title", "Título", 150],
      ["author", "Autor", 120],
      ["total", "Total de páginas", 99999],
      ["page", "Página actual", 99999],
    ]) {
      const wrap = el("label", "", t(label)),
        input = el("input", "");
      input.name = key;
      input.required = key === "title";
      if (max === 99999) {
        input.type = "number";
        input.min = 0;
        input.max = max;
        input.placeholder = "0";
      } else input.maxLength = max;
      input.value = book[key] || "";
      input.oninput = () => {
        book[key] = input.type === "number" ? Number(input.value) : input.value;
        refresh();
      };
      wrap.append(input);
      form.append(wrap);
    }
    const orientation = el(
        "label",
        "ph-check",
        t("Mostrar el lomo en el estante"),
      ),
      check = el("input", "");
    check.type = "checkbox";
    check.checked = book.spine;
    check.onchange = () => (book.spine = check.checked);
    orientation.prepend(check);
    form.append(orientation);
    const session = bookTools({
      books,
      book,
      form,
      button,
      el,
      t,
      pick: pickImage,
      digital,
      openDigital,
      dlg,
      message,
      refresh,
      ai: (fragment, question, previous) =>
        askLocal(fragment, question, previous, invoke),
    });
    const save = button("Guardar libro", null, "primary");
    save.type = "submit";
    form.append(save);
    form.onsubmit = (e) => {
      e.preventDefault();
      saveTo(index);
    };
    function saveTo(target) {
      if (!form.reportValidity() || !session.finish()) return;

      if (!book.title.trim() || book.page > book.total) {
        message("Indica el título y comprueba las páginas.");
        dlg.scrollTop = 0;
        return;
      }
      const duplicate = [
        ...books.filter((_, i) => i !== index),
        ...digital.filter((d) => d.id !== book.meta.link),
      ].some(
        (b) =>
          matchKey(b.title) === matchKey(book.title) ||
          (book.meta.isbn &&
            isbn13(book.meta.isbn) === isbn13(b.meta?.isbn ?? "")),
      );
      if (duplicate && !confirm(t("Hay coincidencias. ¿Guardar otra copia?")))
        return;
      const next = [...books];
      if (index >= 0) next.splice(index, 1);
      next.splice(target < 0 ? next.length : target, 0, book);
      commit(next);
    }
    if (index >= 0) {
      const row = el("div", "ph-row");
      for (const [offset, label] of [
        [-1, "Mover antes"],
        [1, "Mover después"],
      ]) {
        const target = index + offset;
        const btn = button(label, () => saveTo(target));
        btn.disabled = !books[target];
        row.append(btn);
      }
      form.append(
        row,
        button(
          "Eliminar",
          () => {
            if (confirm(t("¿Eliminar el libro y sus fotos?")))
              commit(books.filter((_, i) => i !== index));
          },
          "ph-delete",
        ),
      );
    }
  }
  page("Libros físicos", () => dlg.close());
  try {
    db = await openShelf();
    books = await db.read();
    decor = await db.readStyle();
    if (dlg.open) show();
    else db.close();
  } catch {
    message("No se pudo abrir el almacenamiento local.");
  }
}
