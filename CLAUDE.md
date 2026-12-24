# LoboLector: guía para Claude

Editor de PDF en un solo HTML, empaquetado con Electron. Responde en español de España.

## Mapa
- `app/index.src.html`: estructura y estilos. `app/app.js`: toda la lógica (secciones con comentarios).
- `build.mjs`: incrusta librerías (gzip+base64), fuentes y logo en `desktop/index.html` (generado, no editar).
- `desktop/main.js`, `preload.js`: ventana, abrir y guardar. `test/e2e.py`: prueba completa.

- `desktop/autofirma.js`: firma con certificado llamando a `AutofirmaCommandLine.exe`; `test/firma.cjs` la prueba en Windows (GitHub Actions) con un certificado de mentira.
- Impresión: `app/impresion.js` (menú, vista previa y composición de hojas; se inserta en `app.js` al compilar), `desktop/impresion.js` y `impresion.ps1` (consulta e imprime con .NET). Las opciones salen de PrintCapabilities; la configuración elegida es un PrintTicket completo. `test/impresion.py` usa una impresora simulada; `test/impresion.cjs`, las de Windows.

## Reglas
- Nunca pedir, leer ni guardar certificados o contraseñas: eso lo hace Autofirma. Un PDF sin cambios se entrega byte a byte para no romper firmas.
- Nada de red: la CSP y Electron bloquean toda conexión. No añadir CDN ni telemetría.
- Coordenadas de `S.edits`: puntos, origen arriba a la izquierda, en la página vista con el giro `rot` que tenía al crear la edición. `vpOf(pg,rot)` convierte a coordenadas PDF.
- `build()` es la única salida. «Ocultar datos» debe borrar contenido, incluidos campos de formulario y ediciones previas debajo. Si se toca, `npm test` comprueba que no haya fugas.
- pdf.js pinta; MuPDF borra texto, descifra y reordena; pdf-lib dibuja.
- Marca: carbón #1c1c1e, naranja #F16601, blanco, Chakra Petch.

## Cuando llega un PDF «(para Claude)»
Las peticiones son anotaciones Square cuyo autor es `Nota para Claude N`; la instrucción está en Contents y la zona en Rect. Leer solo eso:
```python
import pymupdf
for p in pymupdf.open(f):
    for a in p.annots():
        if a.info["title"].startswith("Nota para Claude"):
            print(p.number + 1, a.rect, a.info["content"], p.get_text(clip=a.rect))
```
Aplicar los cambios, borrar esas anotaciones y devolver el PDF sin alterar el resto.
