# Cambios

## Próxima versión

- Los avisos de GitHub usan el canal estable de forma predeterminada. Puedes incluir versiones beta o nocturnas en cada dispositivo y leer las novedades antes de abrir GitHub.
- Lectura local en Mac y Linux. Se desactivan los controles de voz en cómics CBZ sin texto y se mantiene la posición al actualizar la vista sin cambios de tamaño.

- El aviso de actualizaciones de Windows x64 también reconoce el paquete portátil terminado en `-Windows-x64.zip`. Los archivos de código y simulador quedan excluidos.

## 0.12.6 · Versión estable

[Descargas verificadas](https://github.com/darckartss19/lector-libre/releases/tag/v0.12.6) · [Registro de validación](VALIDACION.md)

- Estanterías por autor, género, saga y ubicación. Vista de contraportadas y ajustes de luz y nitidez en las seis caras del ejemplar.
- Enlace entre libro físico y digital, búsqueda de frases por idea o foto y reconocimiento de texto en PDF escaneados.
- En Android y Windows, lectura de una foto y narración desde el pasaje elegido. El reconocimiento continúa mientras suena la primera página legible.
- [Descargas por plataforma](README.md#descargas) y [guía de uso](docs/escaneo/Portadas-y-estantes.md).

## 0.12.6 — selección visual de fondos

- Retirado el selector de Fondo duplicado: colores y fotografías se eligen desde las miniaturas, con categorías y selección por teclado.
- Se conserva Elegir mi imagen, el texto libre fuera del libro y las citas seleccionadas dentro de la lectura, con atribución opcional.
- Pruebas del editor adaptadas a la galería: selección, cancelación de imagen propia, fondos incluidos y cambios durante la carga.
- El usuario confirmó el 16 de octubre de 2026 que completó las pruebas de la entrega anterior en PC y celular. Esa confirmación no sustituye las comprobaciones de esta revisión.
- Drive y OmniRoute continúan desactivados. Esta preparación no publica ni instala la actualización automáticamente.

## 0.12.5 — creador de imágenes y protecciones de lectura

- Crear imagen desde la biblioteca, con texto libre y sin asociarla a un libro; el acceso desde una lectura conserva el fragmento y su atribución opcional.
- Editor compartido para PC y teléfonos: vista previa, pestañas de fondo/texto/estilo, miniaturas por categoría y acciones de exportación visibles.
- Quince fondos fotográficos nuevos incluidos sin conexión, junto con los ocho estilos de color. Conservación de párrafos y bloqueo de exportación si el texto no cabe completo.
- Protección durante la descompresión de documentos, con presupuesto compartido por operación y conservación de la carga por capítulos y páginas.
- Límite acumulado de texto, nodos y profundidad al convertir ODT; manifiestos de copias acotados antes de restaurar y al exportar.
- Título genérico en las notificaciones y metadatos multimedia de Android. La comprobación visual de la pantalla de bloqueo en un teléfono queda pendiente.
- Drive continúa desactivado en la versión pública.

## 0.12.4 — paletas, movimiento y estabilidad

- Diez paletas de interfaz revisadas y colores de lectura propios para cada tema; nombres y preferencias compatibles.
- Texto de lectura con contraste mínimo de 7:1, enlaces y selección adaptados al color de página.
- Contraste de botones principales al pasar el cursor, estados seleccionados y avisos de error corregido.
- Muestras de tema que muestran los colores de página, tinta y barra lateral.
- Movimiento de portada más corto, con retorno suave y limitado al ratón; se respeta reducir movimiento.
- Menú móvil sin transición al usar teclado y con reducción de movimiento también en pantallas táctiles horizontales.
- Pruebas de las cien combinaciones entre tema de interfaz y página, más estados de movimiento en escritorio y móvil.

## 0.12.3 — correcciones previas incluidas en 0.12.4

- Recuperación y guardado de la biblioteca conservando el último checkpoint válido, incluso si el principal se corrompe durante una sesión.
- Escrituras mediante archivos temporales únicos y reemplazo del destino sin borrarlo primero.
- Aviso y rechazo de respaldos incompletos cuando falta un libro sin fuente remota; información explícita para libros que solo conservan su referencia de Drive.
- Conservación de la posición vertical durante redimensionado y carga pendiente.
- Manejo protegido de errores de voz desde la notificación y los controles multimedia de Android.
- Objetivos táctiles de 48 píxeles CSS en botones móviles y comprobación en pantalla estrecha.
- Comando verify para las pruebas del proyecto y paquete de fuente que usa la documentación de la raíz.

## 0.12.2 — búsqueda de documentos en Android

- Solicita autorizar una carpeta cuando Android limita la búsqueda general.
- Busca automáticamente después de autorizar una carpeta, incluidas sus subcarpetas.
- Detecta permisos retirados y explica las cancelaciones, denegaciones y carpetas ilegibles.
- Conserva los resultados accesibles cuando otra carpeta falla.
- Corrección de finalización de búsquedas consecutivas y comparación de extensiones independiente del idioma del dispositivo.
- Android antiguo solicita almacenamiento solo cuando sea necesario. Drive continúa desactivado.
- Flujo confirmado en Redmi Note 15 Pro; Windows conserva 0.12.1.

## 0.12.1 — primera vista previa pública

- Instaladores de Windows y Android y código propio bajo MIT.
- Google Drive desactivado por defecto y anunciado como función futura; bloqueo también en los comandos nativos.
- Biblioteca local, nueve formatos, personalización, voz, citas y copias ZIP.
- Android incluye búsqueda de documentos, carpetas con subcarpetas, voz en segundo plano y compartir tarjetas.
- Formularios para reseñas, errores e ideas de la comunidad.
