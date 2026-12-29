# Lector Libre para Mac

En el menú Apple, abre **Acerca de este Mac** para identificar el procesador. Necesitas macOS 12 o posterior.

- [Apple Silicon, M1 o posterior · 0.12.6](https://github.com/darckartss19/lector-libre/releases/download/v0.12.6/Lector-Libre-0.12.6-macOS-Apple-Silicon.dmg)
- [Intel · 0.12.6](https://github.com/darckartss19/lector-libre/releases/download/v0.12.6/Lector-Libre-0.12.6-macOS-Intel.dmg)

La versión 0.12.6 incorpora la estantería física, la búsqueda en páginas escaneadas y el enlace de ejemplares de papel con archivos digitales. La lectura en voz alta y la sincronización con Drive siguen desactivadas en Mac. [Guía de uso](escaneo/Portadas-y-estantes.md) · [Sumas SHA-256](https://github.com/darckartss19/lector-libre/releases/tag/v0.12.6)

## Lectura en voz alta en desarrollo

La [rama de voz](https://github.com/darckartss19/lector-libre/tree/feat/voz-mac-linux) añade lectura local. Los instaladores 0.12.6 enlazados arriba son anteriores a este cambio.

macOS usa las voces instaladas del sistema mediante `say`. Para añadir otra, busca las voces en **Ajustes del Sistema → Accesibilidad** y espera a que termine la descarga.

En los ajustes de Lector Libre pulsa **Actualizar voces**, elige una voz del idioma del libro y prueba una frase. Abre un libro y pulsa **Escuchar**. Al reanudar, puede repetirse el fragmento breve que se estaba leyendo al pausar. El texto se procesa en el equipo.

Para verificar la reproducción, desconecta la red y escucha dos páginas, pausa a mitad de una frase, cambia la velocidad y detén la lectura. Repite con un PDF escaneado y comprueba que al cerrar el libro no quede audio sonando.

## Instalar

Descarga el `.dmg` de tu arquitectura, ábrelo y arrastra Lector libre a Aplicaciones.
La firma es ad hoc: comprueba la integridad del paquete, pero no identifica al
desarrollador ante Apple. La aplicación no está notarizada. macOS puede pedir que
autorices esta aplicación concreta desde Privacidad y seguridad. No desactives
Gatekeeper ni otras protecciones del equipo.

El instalador de Mac no sirve en iPhone o iPad. Esas versiones requieren el proyecto
iOS y la firma y el aprovisionamiento de Apple; todavía no se distribuyen.

## Construir

Con Xcode, sus herramientas, Node 24, pnpm 11.25.0 y Rust 1.99 instalados:

```sh
bash scripts/build-macos.sh aarch64-apple-darwin
# En una Mac Intel:
bash scripts/build-macos.sh x86_64-apple-darwin
```

El workflow `macos-preview.yml` ejecuta las pruebas de JavaScript y Rust, construye
el frontend y ambos instaladores en máquinas de GitHub, verifica su firma ad hoc
y la integridad de los DMG, y comprueba el arranque nativo y del frontend en cada
arquitectura. Conserva los instaladores y sus SHA256 como artefactos durante 14 días.
No usa certificados privados ni publica releases automáticamente.

La suite de estabilidad de navegador de 0.12.6 tiene un
fallo de desplazamiento ya registrado; este workflow de empaquetado no lo corrige
ni declara que toda la auditoría esté aprobada.

Referencias: [distribución con GitHub](https://v2.tauri.app/distribute/pipelines/github/)
y [firma ad hoc](https://v2.tauri.app/distribute/sign/macos/#ad-hoc-signing).
