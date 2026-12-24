# Probar el escáner en Android

**Lector Libre Escáner** es una versión de prueba para Android ARM64. Tiene su propia biblioteca y se instala junto a Lector Libre. Si tienes una versión anterior del lector, consérvala. No hace falta borrar datos.

1. Copia la APK y la [foto de ejemplo](../../tests/fixtures/estante-prueba.png) al teléfono. Abre la APK desde Archivos y revisa el nombre que muestra Android. Si Android solicita permiso para instalar desde esa aplicación, puedes retirarlo al terminar. Mantén activado Play Protect.
2. Abre **Lector Libre Escáner**. Pulsa ☰ y entra en **Libros físicos → Escanear repisa**.
3. Pulsa **Elegir foto** y selecciona Estante-prueba.png. Indica **2** en **Filas en la foto**. Cambia de fila con **Ajustar fila** y mueve los separadores si hace falta.
4. Desplázate hacia abajo y pulsa **Leer lomos (6)**. Deberían aparecer EL BOSQUE, LA LUNA, EL CAMINO, MAREA, LA NOCHE y EL FARO. Puedes cerrar sin guardar para mantener vacía tu biblioteca.
5. Repite con **Cámara**. Empieza con tres o cuatro libros verticales, sin reflejos, de frente y a buena luz. Confirma la foto en la cámara de Android. Si la cámara no se abre, toma la foto con la aplicación de cámara de tu teléfono y usa **Elegir foto**.
6. Corrige los títulos y autores, desmarca lo que no quieras importar y pulsa **Guardar selección**. Cierra y vuelve a abrir la app para verificar que los libros siguen ahí.

La lectura del texto funciona sin conexión con un modelo en español. Admite hasta 8 filas y 100 libros por foto. Si los títulos salen pequeños o la lectura tarda demasiado, fotografía una fila a la vez. Usa imágenes JPG, PNG o WebP de hasta 25 MB. El reconocimiento puede fallar con letras decorativas o lomos inclinados.

Usa **Exportar estante** o **Copia cifrada** antes de desinstalar la prueba. Comprueba que el archivo esté guardado fuera de la aplicación. La copia digital del lector no incluye la colección física.

Si algo falla, anota modelo del teléfono, versión de Android, botón que pulsaste, cantidad de libros reales y cuántos detectó. Una captura sin datos privados ayuda a localizar el problema.
