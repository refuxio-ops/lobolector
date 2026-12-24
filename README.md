# LoboLector

Lector y editor de PDF de Refuxio de Lobos. Sin cuentas, sin internet y sin versión premium: los archivos no salen del ordenador.

## Instalar
Descarga `LoboLector-Instalador-X.exe` de **Releases** y ábrelo. No necesita permisos de administrador.
Como el programa no lleva certificado de firma de código, Windows puede mostrar «Windows protegió su PC»: **Más información → Ejecutar de todas formas**.

**Predeterminado para PDF:** clic derecho en un PDF → Abrir con → Elegir otra aplicación → LoboLector → Siempre.

`LoboLector-portatil.html` es la misma herramienta en un solo archivo: se abre con Chrome o Edge en cualquier ordenador, sin instalar nada.

## Qué hace
- Leer, buscar, copiar texto, rellenar formularios e imprimir.
- Cambiar texto existente, escribir, resaltar, dibujar, firmar (firma visual) y poner sellos.
- **Ocultar datos** eliminándolos del archivo, no solo tapándolos.
- **Firma con certificado** con Autofirma, visible o invisible (solo en la versión de escritorio; Autofirma debe estar instalada).
- **Imprimir** con las opciones reales de cada impresora, vista previa y configuraciones guardadas con nombre (escritorio).
- Unir PDF e imágenes; girar, ordenar, eliminar y extraer páginas.
- **Para Claude:** marca zonas con instrucciones, y genera el PDF anotado y el mensaje para el chat.

## Límites
- En PDF escaneados no se puede cambiar el texto directamente (no hay OCR).
- El texto cambiado usa Arial, Times o Courier, según se parezca al original.
- La «Firma dibujada» es solo visual. Para trámites, usa «Firma con certificado», siempre al final: guardar cambios en un PDF firmado digitalmente invalida su firma.
- La copia editada de un PDF con contraseña queda **sin** contraseña.

## Desarrollo
```
npm install
npm start        # abrir en escritorio
npm run build    # genera desktop/index.html
npm test         # prueba completa
```
**Publicar versión:** subir el número en `package.json`, y después crear una Release en GitHub con una etiqueta nueva (`v1.0.1`). GitHub crea y prueba el instalador en Windows y lo adjunta a esa Release en unos minutos.

## Licencias
Incluye MuPDF (AGPL-3.0), PDF.js (Apache-2.0), pdf-lib (MIT), Electron (MIT) y Chakra Petch (OFL). Por MuPDF, si el programa se distribuye fuera de la empresa hay que ofrecer también su código fuente.
