import { localScript, codeFrom, frame } from "./shelf-scan.mjs";
import { shelfStyle, validateShelf } from "./core/physical.mjs";

function encodeBytes(data) {
  let out = "";
  for (let i = 0; i < data.length; i += 16383)
    out += btoa(String.fromCharCode(...data.subarray(i, i + 16383)));
  return out;
}
const decodeBytes = (value) =>
  Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
async function passKey(password, salt) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function seal(value, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(value));
  if (encoded.length > 70 * 1024 * 1024) throw Error("size");
  const bytes = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await passKey(password, salt),
    encoded,
  );
  return {
    format: "LL-locked-1",
    salt: encodeBytes(salt),
    iv: encodeBytes(iv),
    data: encodeBytes(new Uint8Array(bytes)),
  };
}
export async function unseal(packet, password) {
  if (
    packet.format !== "LL-locked-1" ||
    packet.salt?.length !== 24 ||
    packet.iv?.length !== 16 ||
    typeof packet.data !== "string" ||
    packet.data.length > 100 * 1024 * 1024
  )
    throw Error();
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decodeBytes(packet.iv) },
    await passKey(password, decodeBytes(packet.salt)),
    decodeBytes(packet.data),
  );
  return JSON.parse(new TextDecoder().decode(bytes));
}
export function secret(dlg, label, confirming = false) {
  return new Promise((resolve) => {
    const d = document.createElement("dialog"),
      form = document.createElement("form");
    d.className = "ph ph-secret";
    form.method = "dialog";
    const title = document.createElement("h3");
    title.textContent = label;
    form.append(title);
    const inputs = [];
    for (let i = 0; i < (confirming ? 2 : 1); i++) {
      const input = document.createElement("input");
      input.type = "password";
      input.minLength = confirming ? 8 : 1;
      input.maxLength = 256;
      input.required = true;
      input.placeholder = i ? "Repetir" : "PIN o contraseña";
      input.autocomplete = confirming ? "new-password" : "current-password";
      input.oninput = () => input.setCustomValidity("");
      form.append(input);
      inputs.push(input);
    }
    const cancel = document.createElement("button"),
      ok = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancelar";
    cancel.onclick = () => d.close();
    ok.textContent = "Aceptar";
    ok.className = "primary";
    form.append(cancel, ok);
    form.onsubmit = (e) => {
      if (confirming && inputs[0].value !== inputs[1].value) {
        e.preventDefault();
        inputs[1].setCustomValidity("No coincide");
        inputs[1].reportValidity();
        return;
      }
      d.returnValue = "ok";
    };
    d.append(form);
    dlg.append(d);
    d.onclose = () => {
      resolve(d.returnValue === "ok" ? inputs[0].value : null);
      d.remove();
    };
    d.showModal();
  });
}
export function downloadFile(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export function exchange({
  dlg,
  page,
  show,
  button,
  t,
  books,
  decor,
  commit,
  el,
  pick,
}) {
  let peer,
    channel,
    active = true;
  function close() {
    active = false;
    channel?.close();
    peer?.close();
    dlg.removeEventListener("close", close);
  }
  page("Transferencia local", () => {
    close();
    show();
  });
  dlg.addEventListener("close", close, { once: true });
  const tools = el("div", "ph-row"),
    status = el("p", "ph-note"),
    out = el("div", "ph-code"),
    input = el("textarea", ""),
    actions = el("div", "ph-row");
  input.placeholder = t("Pega el código del otro equipo");
  input.maxLength = 8192;
  dlg.append(
    el(
      "p",
      "ph-note",
      t(
        "Conecta dos equipos de confianza en la misma red. Intercambia los dos códigos en persona. Se enviará el estante físico completo, incluidas fotos, préstamos y notas.",
      ),
    ),
    tools,
    status,
    out,
    input,
    actions,
  );
  if (!globalThis.RTCPeerConnection) {
    status.textContent = t("Este dispositivo no admite conexión directa.");
    return;
  }
  function error() {
    if (active)
      status.textContent = t(
        "No se pudo conectar o transferir. Vuelve a abrir esta pantalla.",
      );
  }
  async function receive(buffer) {
    const data = JSON.parse(new TextDecoder().decode(buffer));
    if (data.format !== "LL-physical-1") throw Error();
    const imported = validateShelf(data.books),
      style = shelfStyle(data.decor);
    if (!active) return;
    const merged = mergeBooks(books, imported, t);
    if (!merged) return;
    const useStyle = confirm(t("¿Usar la decoración de esta copia?"));
    close();
    await commit(merged, useStyle ? style : null);
  }
  function ready(c) {
    channel = c;
    let chunks = [],
      length = 0;
    c.binaryType = "arraybuffer";
    c.onopen = () => {
      if (!active) return;
      out.replaceChildren();
      input.hidden = true;
      actions.replaceChildren();
      status.textContent = t("Conexión directa establecida");
      const send = button(
        "Enviar mi estante",
        async () => {
          if (
            !confirm(
              t(
                "¿Compartir todas las fichas de este perfil con el dispositivo conectado?",
              ),
            )
          )
            return;
          send.disabled = true;
          try {
            const bytes = new TextEncoder().encode(
              JSON.stringify({ format: "LL-physical-1", books, decor }),
            );
            if (bytes.length > 100 * 1024 * 1024) throw Error();
            for (let pos = 0; pos < bytes.length; pos += 16384) {
              while (c.bufferedAmount > 262144 && c.readyState === "open")
                await new Promise((resolve) => setTimeout(resolve, 25));
              c.send(bytes.subarray(pos, pos + 16384));
            }
            c.send("end");
            status.textContent = t(
              "Envío iniciado. Confirma en el otro equipo.",
            );
          } catch {
            error();
          }
        },
        "primary",
      );
      actions.append(send);
    };
    c.onmessage = async (e) => {
      try {
        if (!active) return;
        if (e.data === "end") {
          const data = await new Blob(chunks).arrayBuffer();
          chunks = [];
          length = 0;
          await receive(data);
          return;
        }
        if (
          !(e.data instanceof ArrayBuffer) ||
          !e.data.byteLength ||
          (length += e.data.byteLength) > 100 * 1024 * 1024 ||
          chunks.length > 6500
        )
          throw Error();
        chunks.push(e.data);
      } catch {
        error();
        close();
      }
    };
    c.onerror = error;
  }
  async function publish(description) {
    await peer.setLocalDescription(description);
    if (peer.iceGatheringState !== "complete")
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 5000);
        peer.onicegatheringstatechange = () => {
          if (peer.iceGatheringState === "complete") {
            clearTimeout(timer);
            resolve();
          }
        };
      });
    if (!active) return;
    const code = JSON.stringify(peer.localDescription.toJSON());
    const text = el("textarea", "");
    text.readOnly = true;
    text.value = code;
    text.onclick = () => text.select();
    out.replaceChildren(text);
    const qr = await localScript("qr");
    const matrix = qr(0, "L");
    matrix.addData(code);
    matrix.make();
    const img = el("img", "");
    img.alt = "QR";
    img.src = matrix.createDataURL(5, 4);
    out.prepend(img);
  }
  function connect() {
    peer = new RTCPeerConnection({ iceServers: [] });
    peer.ondatachannel = (e) => {
      if (!channel && e.channel.label === "books") ready(e.channel);
      else e.channel.close();
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "failed") error();
    };
    tools.replaceChildren();
  }
  const create = button("Crear conexión", async () => {
    try {
      connect();
      ready(peer.createDataChannel("books"));
      await publish(await peer.createOffer());
      status.textContent = t("Comparte este QR y lee la respuesta.");
    } catch {
      error();
    }
  });
  const apply = button("Usar código", async () => {
    try {
      const desc = JSON.parse(input.value);
      if (
        desc.type !== (peer ? "answer" : "offer") ||
        typeof desc.sdp !== "string" ||
        desc.sdp.length > 8192 ||
        !/^m=application /m.test(desc.sdp) ||
        /^m=(?!application )/m.test(desc.sdp)
      )
        throw Error();
      if (!peer) connect();
      await peer.setRemoteDescription({ type: desc.type, sdp: desc.sdp });
      if (desc.type === "offer") {
        await publish(await peer.createAnswer());
        status.textContent = t("Muestra esta respuesta al primer equipo.");
      }
    } catch {
      error();
    }
  });
  tools.append(create);
  actions.append(
    button("Leer QR", () =>
      pick(
        true,
        async (image) => {
          try {
            const canvas = frame(image, image.width, image.height);
            image.close();
            input.value = await codeFrom(canvas, true);
          } catch {
            error();
          }
        },
        actions,
        "Leer QR",
      ),
    ),
    apply,
  );
}

export function mergeBooks(existing, incoming, t) {
  const byID = new Map(existing.map((b) => [b.id, b]));
  const conflicts = incoming.filter(
    (b) =>
      byID.has(b.id) && JSON.stringify(byID.get(b.id)) !== JSON.stringify(b),
  );
  const fresh = incoming.filter((b) => !byID.has(b.id));
  if (
    fresh.length &&
    !confirm(
      t("¿Añadir los libros nuevos sin sustituir los existentes?") +
        " (" +
        fresh.length +
        ")",
    )
  )
    return null;
  if (
    conflicts.length &&
    confirm(
      t("¿Sustituir las fichas que difieren por la versión recibida?") +
        " (" +
        conflicts.length +
        ")",
    )
  )
    for (const b of conflicts) byID.set(b.id, b);
  return [...byID.values(), ...fresh];
}
