# Lector Libre hacia la versión 1.0

La [versión estable 0.12.6](https://github.com/darckartss19/lector-libre/releases/tag/v0.12.6) permite mantener una biblioteca local, enlazar un libro de papel con su copia digital y localizar una página fotografiada. Ya hay reconocimiento de texto en español para PDF escaneados, notas, citas, estanterías físicas y voz en Windows y Android.

Queremos que se pueda abrir un libro, organizarlo y escucharlo sin cuenta ni servidor. El núcleo seguirá siendo gratuito, abierto y sin publicidad. Las consultas externas y la sincronización serán opcionales. Los números de versión que siguen orientan el trabajo y pueden cambiar.

## 0.12.x · Lectura y estabilidad

- Comprobar en equipos reales la narración local en [Mac](MACOS.md) y [Linux](LINUX.md). Probar el temporizador y la pausa al pasar de una página escaneada a otra y al volver de segundo plano.
- Mantener el párrafo visible al desplazarse, cambiar de tamaño o reabrir el libro. Validar memoria y rendimiento en bibliotecas grandes.
- Verificar que la cola de importación se recupera tras un cierre, conserva el progreso y permite reintentar fallos sin duplicados. Probar la restauración de libros, fotos y ajustes.
- Revisar dependencias, firma y distribución por plataforma. Conservar las copias locales y mantener Drive desactivado en la distribución pública hasta validar permisos y conflictos.

## 0.13 · Actualizaciones desde GitHub

**En la rama de desarrollo.** En Ajustes, abre **Actualizaciones de Lector libre** y elige un canal. Solo se muestran versiones posteriores con un paquete para el sistema y la arquitectura del dispositivo.

| Canal | Avisos que incluye |
| --- | --- |
| Estable, predeterminado | Publicaciones finales |
| Estable y beta | También versiones preliminares, beta y candidatas |
| Estable, beta y nocturna | También compilaciones nocturnas |

Al cambiar de canal se borra el aviso anterior. Pulsa **Buscar actualizaciones** para consultar GitHub. Puedes leer un extracto de las novedades antes de abrir la publicación. La preferencia se guarda por dispositivo. La descarga y la instalación siguen siendo manuales.

**Siguiente paso.** Preparar un manifiesto firmado por plataforma. Probar el rechazo de paquetes alterados, la cancelación, el corte de red y la recuperación de una biblioteca tras una migración interrumpida. Solicitar confirmación antes de instalar y respetar el canal de distribución de cada plataforma móvil.

## 0.14 · Fuentes y descargas

1. Probar un catálogo OPDS y una biblioteca personal de Calibre. Evaluar WebDAV y fuentes como Project Gutenberg, Standard Ebooks, Wikisource e Internet Archive para obras cuya descarga esté autorizada.
2. Revisar el gestor existente antes de reutilizarlo. Separar búsqueda, descarga e importación. Incluir cola persistente, reintentos, pausa, cancelación, límites de velocidad y concurrencia, opción de solo Wi-Fi, historial, integridad y deduplicación.
3. Diseñar adaptadores por fuente con permisos limitados. Evaluar Rust y WebAssembly, documentar cómo crear, actualizar y retirar una extensión y comprobar qué ocurre si deja de funcionar. Estudiar compatibilidad con Mihon y el índice de Keiyoushi sin ejecutar paquetes Android en otras plataformas.
4. Verificar por separado la licencia de cada componente y los permisos sobre cada catálogo. BookOrbit es una referencia de interoperabilidad. Mihon, Keiyoushi y Lectulandia son posibles contactos. No hay acuerdos confirmados.

## 0.15 · Biblioteca y lectura

| Área | Próximos objetivos |
| --- | --- |
| Papel y digital | Detectar ISBN con la cámara, mejorar fotos de portada, lomo y contraportada, reconocer esquinas y ofrecer varias coincidencias cuando la edición sea dudosa. |
| Estanterías | Detectar volúmenes faltantes, agrupar ediciones sin perder los ejemplares, mejorar metadatos, filtros, decoraciones y colecciones por reglas. |
| Búsqueda y estudio | Buscar dentro de toda la biblioteca con un índice local que se pueda borrar, ampliar idiomas del OCR, buscar y exportar anotaciones, consultar un diccionario sin conexión y evaluar conversión de formatos. |
| Manga, cómics y manhwa | Lectura de derecha a izquierda, doble página y tira vertical. Seguir capítulos, migrar series entre fuentes y descargar capítulos autorizados. |
| Audio y accesibilidad | Mejorar pronunciación, controles multimedia, continuidad y sincronización entre texto y audiolibro. Mantener un acceso directo al párrafo que se escucha. |
| Hábitos | Estadísticas locales de tiempo, páginas y libros terminados, resumen anual, metas y logros opcionales. Permitir borrar los datos. |
| IA local | Evaluar clasificación, recomendaciones privadas, traducción y preguntas sin revelar capítulos futuros. Estudiar Ollama como opción para equipos compatibles. |
| Dispositivos | Transferencia y sincronización opcionales de progreso y anotaciones. Explorar Kobo, KOReader y envío a Kindle. Mejorar la interfaz de tabletas y la distribución en iPhone y iPad. |

Las cuatro vistas de diseño prioritarias son la biblioteca con filtros, el lector de manga, las estadísticas y el reproductor de voz. Las referencias conceptuales se distinguirán de las capturas de la aplicación.

## Candidata y 1.0

Antes del lanzamiento conjunto, comprobar instalación, actualización y recuperación en cada plataforma, accesibilidad, rendimiento, licencias, privacidad y guías de uso. Resolver los fallos críticos conocidos. Un servidor personal opcional se evaluará después de 1.0.

[Proponer una mejora](https://github.com/darckartss19/lector-libre/issues/new?template=idea.yml) · [Comentar una idea](https://github.com/darckartss19/lector-libre/discussions)
