import { findCorners, rectify } from "./core/physical.mjs";
import { el, drag } from "./shelf-elements.mjs";
export function shelfPhotos({ dlg, button, t, message, nativePick }) {
  async function pickImage(camera, done, grid, label = "Escanear repisa") {
    const accept = async (source) => {
      try {
        if (source.size > 25 * 1024 * 1024) throw Error();
        const image = await createImageBitmap(source);
        if (!grid.isConnected) {
          image.close();
          return;
        }
        done(image);
      } catch {
        message("Usa una foto JPG, PNG o WebP de hasta 25 MB.");
      }
    };
    if (!camera && nativePick) {
      try {
        const data = await nativePick();
        if (!data) return;
        if (
          !/^data:image\/(png|jpeg|webp);base64,/.test(data) ||
          data.length > 34952560
        )
          throw Error();
        const image = new Image();
        image.src = data;
        await image.decode();
        await accept(image);
      } catch {
        message("Usa una foto JPG, PNG o WebP de hasta 25 MB.");
      }
      return;
    }
    const android = /Android/i.test(navigator.userAgent);
    if (camera && !android && navigator.mediaDevices?.getUserMedia) {
      const viewer = el("dialog", "ph ph-crop"),
        video = el("video", "");
      video.muted = true;
      video.playsInline = true;
      const snap = button(
        "Tomar foto",
        async () => {
          const frame = await createImageBitmap(video).catch(() => null);
          if (!viewer.open) {
            frame?.close();
            return;
          }
          viewer.close();
          if (frame) {
            await accept(frame);
            frame.close();
          } else message("Si la cámara no abre, elige una foto guardada.");
        },
        "primary",
      );
      snap.disabled = true;
      video.onplaying = () => (snap.disabled = false);
      const row = el("div", "ph-row");
      row.append(
        button("Cancelar", () => viewer.close()),
        snap,
      );
      viewer.append(el("h3", "", t(label)), video, row);
      let stream;
      const stop = () => stream?.getTracks().forEach((track) => track.stop());
      viewer.onclose = () => {
        stop();
        dlg.removeEventListener("close", stop);
        viewer.remove();
      };
      dlg.addEventListener("close", stop, { once: true });
      dlg.append(viewer);
      viewer.showModal();
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
          },
          audio: false,
        });
        if (!viewer.open || !viewer.isConnected) {
          stop();
          return;
        }
        video.srcObject = stream;
        await video.play();
      } catch {
        if (!viewer.open) return;
        viewer.close();
        message("Si la cámara no abre, elige una foto guardada.");
      }
      return;
    }
    const input = el("input", "");
    input.type = "file";
    input.accept = camera ? "image/*" : "image/jpeg,image/png,image/webp";
    if (camera) input.setAttribute("capture", "environment");
    input.onchange = () => {
      if (input.files[0]) accept(input.files[0]);
    };
    input.click();
  }

  function crop(image, face, apply) {
    const dialog = el("dialog", "ph ph-crop"),
      box = el("div", "ph-photo"),
      canvas = el("canvas", "");
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const pts = [
      [0.04, 0.04],
      [0.96, 0.04],
      [0.96, 0.96],
      [0.04, 0.96],
    ];
    const mask = el("div", "ph-mask"),
      error = el("p", "ph-error");
    error.role = "alert";
    box.append(canvas, mask);
    function layout() {
      box.style.width = `min(100%, ${(canvas.width / canvas.height) * 48}dvh)`;
      mask.style.clipPath = `polygon(${pts.map(([x, y]) => x * 100 + "% " + y * 100 + "%").join(",")})`;
    }
    const handles = [],
      initial = structuredClone(pts),
      status = el("p", "ph-note");
    status.role = "status";
    function detect() {
      error.textContent = "";
      const thumb = el("canvas", ""),
        ratio = Math.min(1, 320 / Math.max(canvas.width, canvas.height));
      thumb.width = Math.max(1, Math.round(canvas.width * ratio));
      thumb.height = Math.max(1, Math.round(canvas.height * ratio));
      const ctx = thumb.getContext("2d");
      ctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);
      const result = findCorners(
        ctx.getImageData(0, 0, thumb.width, thumb.height),
      );
      status.textContent = t(
        result
          ? "Revisa las esquinas detectadas."
          : "No se distinguieron los bordes. Ajusta las esquinas a mano.",
      );
      if (result) result.forEach((p, i) => handles[i](...p));
    }
    pts.forEach((p, i) => {
      const handle = button("", null, "ph-point");
      handle.setAttribute("aria-label", t("Esquina") + " " + (i + 1));
      function update(x, y) {
        p[0] = Math.min(1, Math.max(0, x));
        p[1] = Math.min(1, Math.max(0, y));
        handle.style.left = p[0] * 100 + "%";
        handle.style.top = p[1] * 100 + "%";
        layout();
      }
      drag(
        handle,
        () => {},
        (e) => {
          const r = box.getBoundingClientRect();
          update(
            (e.clientX - r.left) / r.width,
            (e.clientY - r.top) / r.height,
          );
        },
      );
      handle.onkeydown = (e) => {
        const v = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        }[e.key];
        if (v) {
          e.preventDefault();
          update(p[0] + v[0] / 100, p[1] + v[1] / 100);
        }
      };
      handles.push(update);
      update(...p);
      box.append(handle);
    });
    const row = el("div", "ph-row");
    row.append(
      button("Cancelar", () => dialog.close()),
      button("Detectar", detect),
      button("Restablecer", () => {
        initial.forEach((p, i) => handles[i](...p));
        status.textContent = "";
        error.textContent = "";
      }),
      button("Girar foto", () => {
        const temp = el("canvas", "");
        temp.width = canvas.width;
        temp.height = canvas.height;
        temp.getContext("2d").drawImage(canvas, 0, 0);
        canvas.width = temp.height;
        canvas.height = temp.width;
        const ctx = canvas.getContext("2d");
        ctx.translate(canvas.width, 0);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(temp, 0, 0);
        const rotated = pts.map(([x, y]) => [1 - y, x]);
        rotated.unshift(rotated.pop());
        rotated.forEach((p, i) => handles[i](...p));

        layout();
      }),
      button(
        "Usar foto",
        () => {
          try {
            apply(
              rectify(
                canvas,
                pts.map(([x, y]) => [x * canvas.width, y * canvas.height]),
                face,
              ),
            );
            dialog.close();
          } catch {
            error.textContent = t("Separa las esquinas sin cruzarlas.");
          }
        },
        "primary",
      ),
    );
    dialog.append(
      el("h3", "", t("Ajusta las cuatro esquinas")),
      status,
      box,
      error,
      row,
    );
    dlg.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
    detect();
  }
  return { pickImage, crop };
}
