# Privacidad de Lector Libre 0.12.6

La biblioteca, documentos importados, organización, notas, progreso y preferencias se guardan en este dispositivo. El lector conserva los archivos originales. Las copias ZIP se exportan al lugar que elijas.

Google Drive está desactivado en los instaladores públicos y en los comandos de sincronización. Esta entrega no pide iniciar sesión en Google ni sube tu biblioteca a Drive. El código experimental de sincronización se conserva para una versión futura, separado mediante una opción de compilación que está desactivada por defecto.

Los diagnósticos del lector son locales y registran eventos y medidas de rendimiento; no incluyen títulos, rutas, texto de libros ni credenciales, y no se envían automáticamente a un servidor.

En las compilaciones con aviso de actualización, la app consulta el listado público de versiones en GitHub al iniciar o cuando pulsas **Buscar actualizaciones**. La consulta no envía títulos, progreso, archivos, preferencias ni credenciales de Lector libre. Puedes desactivar la consulta al iniciar desde **Actualizaciones de Lector libre**. En la rama de desarrollo, el canal elegido se guarda en el dispositivo y se aplica al listado recibido. No se incluye en la copia de tu biblioteca. El extracto de novedades se muestra como texto y no carga imágenes ni enlaces externos. Para descargar el instalador, la app abre GitHub en tu navegador.

La lectura con voces offline se realiza en el dispositivo mediante el motor instalado. Descargar motores o datos de voz requiere internet y depende de sus proveedores y licencias. No se crean archivos permanentes de audiolibro.

Autorizar una carpeta en Android permite leer esa carpeta y sus subcarpetas. Compartir una tarjeta abre el selector de Android: tú eliges la aplicación y completas el envío. Los reportes y reseñas que publiques en GitHub serán públicos.

Las citas, poemas y fondos personales del creador de imágenes se procesan en este dispositivo. Los 15 fondos fotográficos nuevos vienen incluidos en la aplicación; no se envía tu texto a servicios de inteligencia artificial. Guardar o copiar una imagen no la publica. Al compartir, tú eliges el destino y completas el envío.

Los controles multimedia y las notificaciones de lectura en Android usan el título genérico «Lectura en voz alta». El título del libro se conserva dentro de la aplicación para identificar la lectura y restaurar su posición.

## Biblioteca física local

El OCR en español y el lector ISBN se ejecutan en el dispositivo. La foto del estante se procesa en memoria. Se guardan los recortes seleccionados en IndexedDB junto con los datos que registres. El estante general es visible. El ZIP digital no contiene estos registros. El borrado de datos de la aplicación o del navegador puede perderlos. Exporta una copia antes de cambiar de equipo.

Los perfiles privados nuevos y las copias cifradas usan Web Crypto, PBKDF2-SHA256 con 600 000 iteraciones y AES-GCM de 256 bits. El nombre de perfil es visible. La clave no se recupera. El perfil abierto permanece accesible hasta cerrarlo. El bloqueo se limita al perfil de libros físicos. Las exportaciones normales JSON y PNG no están cifradas.

El envío directo usa un canal WebRTC con intercambio manual de dos códigos. Usa equipos de confianza. Los códigos de conexión pueden contener datos de red. No los publiques. No se configuran servidores STUN ni TURN. El envío incluye toda la biblioteca física abierta y su decoración, incluidas imágenes, citas y nombres de personas. Las conexiones dependen del navegador y la red.

La IA se solicita manualmente. Los fragmentos, preguntas y contexto de la conversación se envían al Ollama local en 127.0.0.1:11434. Las recomendaciones envían títulos, géneros y valoraciones tras confirmar. Las respuestas pueden contener errores o adelantar acontecimientos. El control del fragmento es manual.

## Portadas de libros físicos

La corrección de luz y nitidez y la lectura de texto de una foto funcionan en el dispositivo. Pulsar **Mejorar portada** abre una vista previa local. Solo al pulsar **Buscar en internet** se consulta Open Library. La búsqueda envía el ISBN si está indicado. En su ausencia usa el título y el autor escritos en el panel. Las imágenes se sirven desde Open Library y pueden redirigirse a Internet Archive. Estos servicios reciben los datos de conexión habituales, incluida la dirección IP. La aplicación no sube la foto ni la biblioteca.

Una portada elegida se incorpora a la ficha al guardar el libro. Las copias del estante físico incluyen esa imagen. La vista de portadas, lomos o mixta y el tamaño se recuerdan en este dispositivo para todos los perfiles.

## Ediciones vinculadas y búsqueda por idea

El estante físico guarda el identificador de la edición digital. La copia del estante incluye este identificador y las citas. Para leer el libro en otro dispositivo, necesitas también la edición digital. El vínculo no copia los archivos ni sincroniza las posiciones de lectura.

La búsqueda literal y el cálculo de coincidencias se realizan en el dispositivo. Al pulsar Buscar por idea se puede enviar a Ollama en el mismo dispositivo una instrucción con hasta 400 caracteres de la consulta, incluidos los que se hayan copiado desde una cita. El resto del libro no forma parte de esa petición. Si no hay respuesta útil, se utiliza el buscador temático integrado.

Al usar **Encontrar párrafo por foto**, la aplicación procesa la imagen localmente y no añade la foto ni el texto reconocido a la ficha o a las citas. El fragmento elegido se usa en el buscador del libro vinculado. La búsqueda por foto no consulta a Ollama. El sistema de cámara puede conservar su propia copia de la foto.

La búsqueda en PDF escaneados procesa las páginas en el dispositivo. Hasta 60 páginas de texto reconocido y sus posiciones se mantienen temporalmente en memoria mientras el documento está abierto. Este índice no se añade al PDF, a la biblioteca ni a la sincronización. La posición de lectura se guarda como de costumbre.

Al escuchar una fotografía o un PDF, el texto preparado se entrega al motor de voz seleccionado. La voz del sistema puede requerir red según la configuración del dispositivo. Para lectura sin conexión usa una voz instalada que funcione localmente. La narración de una foto suelta no crea un libro ni una transcripción en la biblioteca. Para un libro digital se conserva la posición de audio y, cuando se conoce, su avance estimado. El traslado de ese avance al ejemplar físico requiere confirmación al guardar la ficha.
