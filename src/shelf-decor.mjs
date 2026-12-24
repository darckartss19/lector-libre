import { el, drag } from "./shelf-elements.mjs";
import { roomFinish, roomOptions } from "./reading-room.mjs";
const ornaments = {
  candle:
    '<rect x="15" y="33" width="34" height="55" rx="5" fill="#f6cf92"/><path d="M32 34Q15 29 34 2Q49 24 32 34" fill="#ffb02c"/><path d="M31 30Q25 22 34 15L34 30" fill="white"/>',
  mug: '<path d="M43 52Q71 45 54 72L43 73" fill="none" stroke="#87b1b5" stroke-width="6"/><rect x="4" y="43" width="44" height="44" rx="9" fill="#81a7af"/><path stroke="white" fill="none" d="M20 38Q32 32 20 14M30 36Q42 28 30 8"/>',
  cat: '<ellipse cx="32" cy="66" rx="22" ry="23" fill="#b46432"/><path fill="#d59558" d="M10 10L24 21H40L54 10V42Q32 69 10 42Z"/><path d="M17 33L25 34M39 34L47 33" stroke="#2a1810" stroke-width="4"/><path d="M28 40H36L32 45Z" fill="#863a35"/>',
  figure:
    '<path fill="#b59c80" d="M4 89L30 26L60 89Z"/><circle cx="30" cy="20" r="17" fill="#d7be9b"/><path d="M18 79L30 42L43 79Z" fill="#806953"/>',
  plant: `<path stroke="#749255" stroke-width="3" fill="none" d="M32 61Q35 20 18 11M32 59Q32 29 53 22M32 57L12 36M34 53L51 45"/>
 <path fill="#547c4f" d="M29 26Q8 28 10 4Q32 4 29 26M36 37Q33 12 58 15Q59 35 36 37M24 47Q5 51 3 29Q24 28 24 47"/>
 <path fill="#9cb872" d="M34 28Q23 8 40 1Q51 16 34 28M38 51Q43 34 62 42Q56 57 38 51M24 33Q11 36 6 20Q18 16 24 33"/>
 <path fill="#ac5038" d="M12 57H52L46 85Q32 91 18 85Z"/><path fill="#d77c50" d="M14 58H36L34 87L19 85Z"/><rect x="10" y="53" width="44" height="9" rx="3" fill="#ed9969"/><path d="M19 69L25 75L32 69L39 75L46 69" stroke="#ffe2b9" stroke-width="2" fill="none"/>`,
  lamp: `<path d="M32 35V79M18 85H46" stroke="#b98643" stroke-width="6"/><path fill="#ebbb72" d="M12 86Q32 63 52 86Z"/><path fill="#dda45d" d="M16 8H48L61 44H3Z"/><path fill="#ffe3a2" d="M21 8H39L46 44H12Z"/><ellipse cx="32" cy="44" rx="29" ry="5" fill="#fff3c6"/><path d="M48 46V62" stroke="#bb8e52" stroke-width="2"/><circle cx="48" cy="62" r="3" fill="#f9d67c"/>`,
  glass: `<path d="M13 9Q13 33 29 44Q13 55 13 79H51Q51 55 35 44Q51 33 51 9Z" fill="#c8e6df" fill-opacity=".65" stroke="#f1f6e9" stroke-width="2"/><path fill="#f8ca77" d="M17 22H47Q43 34 32 43Q21 34 17 22M16 77Q32 54 48 77Z"/><path stroke="#f8ca77" d="M32 40V70"/><path stroke="#9e693a" stroke-width="4" d="M8 7V80M56 7V80"/><path stroke="#d8a75f" stroke-width="7" stroke-linecap="round" d="M5 6H59M5 82H59"/>`,
};
export function decorate(shelf, style, t, editing) {
  roomFinish(shelf, style);
  shelf.dataset.theme = style.theme;
  shelf.classList.toggle("lights", style.lights);
  shelf.classList.toggle("greenery", style.greenery);
  shelf.querySelectorAll(".ph-object").forEach((n) => n.remove());
  const rows = Math.max(2, ...style.objects.map((o) => o.row + 1));
  shelf.style.minHeight = rows * 210 + "px";
  style.objects.forEach(({ kind, x, row }, i) => {
    const node = el(editing ? "button" : "span", "ph-object " + kind);
    node.innerHTML = `<svg aria-hidden="true" viewBox="0 0 64 90">${ornaments[kind]}</svg>`;
    node.style.left = `calc(${x}% + ${30 - 0.6 * x}px)`;
    node.style.top = row * 210 + 112 + "px";
    if (editing) {
      node.type = "button";
      node.setAttribute(
        "aria-label",
        t(
          {
            cat: "Gato",
            candle: "Vela",
            mug: "Taza",
            figure: "Figura",
            plant: "Planta",
            lamp: "Lámpara",
            glass: "Reloj de arena",
          }[kind],
        ) +
          " " +
          (i + 1),
      );
    } else node.setAttribute("aria-hidden", "true");
    shelf.append(node);
  });
}
export function stylePanel(shelf, initial, t, button, save, cancel) {
  const draft = structuredClone(initial),
    panel = el("div", "ph-custom");
  const themes = el("div", "ph-row"),
    options = el("div", "ph-row"),
    controls = el("div", "ph-row"),
    end = el("div", "ph-row");
  let selected = -1;
  const themeNames = {
    oak: "Roble",
    forest: "Bosque",
    walnut: "Nogal",
    midnight: "Medianoche",
  };
  for (const [theme, name] of Object.entries(themeNames)) {
    const choice = button(name, () => {
      draft.theme = theme;
      render();
    });
    choice.dataset.theme = theme;
    themes.append(choice);
  }
  for (const [key, name] of [
    ["lights", "Luces"],
    ["greenery", "Guirnalda"],
  ]) {
    const toggle = button(name, () => {
      draft[key] = !draft[key];
      render();
    });
    toggle.dataset.option = key;
    options.append(toggle);
  }
  for (const [kind, name] of [
    ["plant", "Planta"],
    ["lamp", "Lámpara"],
    ["glass", "Reloj de arena"],
    ["cat", "Gato"],
    ["candle", "Vela"],
    ["mug", "Taza"],
    ["figure", "Figura"],
  ]) {
    const add = button(name, () => {
      const n = draft.objects.length;
      if (n >= 32) return;
      const occupied = [...shelf.querySelectorAll(".ph-item,.ph-object")].map(
        (node) => node.getBoundingClientRect(),
      );
      const rect = shelf.getBoundingClientRect();
      let slot;
      for (let row = 0; row < 100 && !slot; row++) {
        for (let x = 98; x >= 0; x -= 2) {
          const cx =
            rect.left +
            shelf.clientLeft +
            30 +
            ((shelf.clientWidth - 60) * x) / 100;
          const cy = rect.top + row * 210 + 150;
          if (
            !occupied.some(
              (r) =>
                cy >= r.top &&
                cy <= r.bottom &&
                cx + 31 > r.left &&
                cx - 31 < r.right,
            )
          ) {
            slot = { kind, x, row };
            break;
          }
        }
      }
      draft.objects.push(slot ?? { kind, x: 50, row: 0 });
      selected = n;
      render();
      shelf
        .querySelectorAll(".ph-object")
        [n].scrollIntoView({ block: "nearest" });
    });
    add.dataset.add = kind;
    options.append(add);
  }
  const arrows = [
    ["←", "Izquierda", -5, 0],
    ["→", "Derecha", 5, 0],
    ["↑", "Subir", 0, -1],
    ["↓", "Bajar", 0, 1],
  ];
  function shift(dx, dy) {
    const item = draft.objects[selected];
    if (!item) return;
    item.x = Math.max(0, Math.min(100, item.x + dx));
    item.row = Math.max(0, Math.min(99, item.row + dy));
    render();
  }
  for (const [arrow, label, dx, dy] of arrows) {
    const b = button(arrow, () => shift(dx, dy));
    b.setAttribute("aria-label", t(label));
    controls.append(b);
  }
  controls.append(
    button("Quitar adorno", () => {
      draft.objects.splice(selected, 1);
      selected = -1;
      render();
    }),
  );
  end.append(
    button("Cancelar", cancel),
    button("Guardar decoración", () => save(draft), "primary"),
  );
  panel.append(
    themes,
    options,
    el(
      "p",
      "ph-note",
      t(
        "Añade un adorno y arrástralo. También puedes seleccionarlo y usar las flechas.",
      ),
    ),
    controls,
    end,
  );
  function render() {
    decorate(shelf, draft, t, true);
    for (const b of themes.children)
      b.setAttribute("aria-pressed", String(b.dataset.theme === draft.theme));
    for (const b of options.children) {
      if (b.dataset.option)
        b.setAttribute("aria-pressed", String(draft[b.dataset.option]));
      else b.disabled = draft.objects.length >= 32;
    }

    const nodes = shelf.querySelectorAll(".ph-object");
    function select(i) {
      selected = i;
      controls.style.visibility = i < 0 ? "hidden" : "visible";
      nodes.forEach((n, k) =>
        n.setAttribute("aria-pressed", String(k === selected)),
      );
    }
    select(selected);

    nodes.forEach((node, i) => {
      node.onclick = () => select(i);
      node.onkeydown = (e) => {
        const dir = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].indexOf(
          e.key,
        );
        if (dir < 0) return;
        e.preventDefault();
        select(i);
        shift(...arrows[dir].slice(2));
        shelf.querySelectorAll(".ph-object")[i].focus();
      };
      drag(
        node,
        () => select(i),
        (e) => {
          const rect = shelf.getBoundingClientRect(),
            item = draft.objects[i];
          item.x = Math.round(
            Math.min(
              100,
              Math.max(
                0,
                ((e.clientX - rect.left - shelf.clientLeft - 30) * 100) /
                  (shelf.clientWidth - 60),
              ),
            ),
          );
          item.row = Math.max(
            0,
            Math.min(
              99,
              Math.floor((e.clientY - rect.top) / 210),
              Math.floor(shelf.clientHeight / 210) - 1,
            ),
          );
          node.style.left = `calc(${item.x}% + ${30 - 0.6 * item.x}px)`;
          node.style.top = item.row * 210 + 112 + "px";
        },
      );
    });
  }
  render();
  roomOptions(panel, draft, render, button, t, el);
  return panel;
}
