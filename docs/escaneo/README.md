# Lector Libre · Prueba del escáner de estanterías

## Android · Prueba de escaneo del 24 de diciembre de 2026

Se generó [Lector Libre Escáner 0.12.6-scan](https://github.com/darckartss19/lector-libre/releases/download/v0.12.6-scan.1/Lector-Libre-Escaner-0.12.6-arm64.apk) para arm64-v8a con identificador org.lectorlibre.reader.scanpreview, biblioteca independiente y firma de desarrollo. El botón Cámara solicita una captura a la aplicación de cámara del sistema. Elegir foto permite probar una imagen guardada. El reconocimiento se ejecuta en el dispositivo.

Gradle completó el ensamblado. Se verificaron la firma v2, la integridad del archivo, la arquitectura y la alineación de 16 KB. En un navegador con pantalla táctil simulada de 390 × 844 se comprobó la solicitud de captura, se introdujo una imagen sintética y se confirmaron los seis títulos después de recargar. Aún falta instalar y probar en hardware Android.

[Instrucciones](Guia-Android.md) · [Código con prueba móvil](https://github.com/darckartss19/lector-libre/releases/download/v0.12.6-scan.1/Lector-Libre-codigo-Android.zip) · [SHA-256](https://github.com/darckartss19/lector-libre/releases/download/v0.12.6-scan.1/Lector-Libre-Escaner-0.12.6-arm64.apk.sha256)

## Biblioteca física · Vista previa local del 24 de diciembre de 2026

Esta entrega de Windows x64 se desarrolló sobre 26c16e4 con cambios locales. El ejecutable de Windows no tiene firma de distribución.

- El escáner acepta una foto con una a ocho filas y hasta cien libros. El usuario indica las filas, revisa los separadores automáticos y confirma los títulos sugeridos por OCR local en español. Hay avisos de duplicados, ajuste de esquinas, lectura de portadas, captura de citas y validación de ISBN contra el perfil local.
- Cada ficha admite ubicación, préstamos, deseos y enlace con un libro digital. El estante permite personalizar habitaciones, materiales, objetos, iluminación y fondos. Se añadieron diario, temporizador, metas, estadísticas, logros, sorteo de lectura y resumen anual.
- Los perfiles privados usan contraseña. El estante general sigue visible. La copia cifrada de libros físicos es independiente del ZIP digital. El traslado por QR requiere confirmación manual en ambos extremos. La demostración HTML y la aplicación guardan datos por separado.
- El ejecutable abrió y cerró en Windows. En Edge se reconocieron seis de seis títulos de una imagen sintética de dos filas. La transferencia se probó entre dos sesiones del mismo PC. Pasaron 137 pruebas JavaScript, 61 de Rust y 26 suites de navegador. Se omitieron tres pruebas JavaScript.
- Quedan pendientes las fotos de estantes reales, la cámara, el traslado entre dispositivos y las respuestas de Ollama. No se implementaron biometría ni sincronización continua. Falta la prueba en dispositivos Android y macOS.

[Guía de Windows](Guia-Lector-Libre.md) · [Foto de prueba](../../tests/fixtures/estante-prueba.png) · [Windows x64](https://github.com/darckartss19/lector-libre/releases/download/v0.12.6-scan.1/Lector-Libre-Windows-x64.zip) · [Demostración HTML](https://github.com/darckartss19/lector-libre/releases/download/v0.12.6-scan.1/Lector-Libre-Fisicos.html) · [Sumas SHA-256](SHA256SUMS.txt)

Para compilar la variante Android de prueba, define la variable de entorno `LECTOR_SCAN_PREVIEW=1` antes de ejecutar `pnpm build` y `pnpm tauri android build --apk --target aarch64`. La firma de desarrollo solo se usa para pruebas.
