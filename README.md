# Sevilla 360

Experiencia panorámica 360 del Guadalquivir a su paso por Sevilla, reconstruida a partir de las fotografías históricas tomadas por Jean Laurent hacia 1866.

El proyecto muestra varias versiones del panorama, permite cambiar de idioma, comparar dos vistas cualesquiera (color, blanco y negro, original y hoy), activar u ocultar los lugares y abrir la ficha de cada uno con la entradilla de Wikipedia.

![Sevilla 360](./public/compartir-1866-hoy.jpg)

Web publicada: https://sevilla360.mappuzzle.xyz

## Stack

- React 19
- TypeScript
- Vite 5
- React Bootstrap
- i18next / react-i18next
- Pannellum mediante `react-pannellum` 1.x
- PWA con `vite-plugin-pwa`

## Requisitos

- Node.js 22 recomendado
- npm
- Assets panorámicos dentro de `public/`

Los panoramas completos y tiles multiresolución son archivos grandes. En este repositorio se esperan bajo:

- `public/360photo-v2/{color,bn,original,hoy}`
- `public/hotspots.json`

## Desarrollo

Instala dependencias:

```bash
npm install
```

Arranca Vite:

```bash
npm run dev
```

La app se sirve desde la raíz del host, así que en local se abre en:

```text
http://127.0.0.1:3000/
```

## Scripts

```bash
npm run dev        # servidor local de Vite
npm run build      # build de producción en ./build
npm run preview    # previsualiza el build
npm run typecheck  # validación TypeScript sin emitir archivos
npm run deploy     # build limpio en ./dist y publicación en el VPS
```

## Despliegue

```bash
npm run deploy -- --dry-run   # ensayo: construye, sube a una carpeta provisional, comprueba y la borra
npm run deploy                # publica
```

Construye en `dist/`, copia de `public/` solo lo que usa la web (lista `PUBLIC` de `scripts/deploy.mjs`), lo sube por SSH junto a la versión publicada, comprueba cada fichero y cambia una carpeta por otra. Si la web nueva no responde bien, restaura la anterior; si responde, la borra. Un fichero nuevo de `public/` hay que añadirlo a esa lista.

Necesita acceso SSH por clave al host `vps` de `~/.ssh/config`; se cambia con `DEPLOY_HOST`, `DEPLOY_DIR` y `DEPLOY_URL`.

## Textos e ilustraciones de «Acerca de»

Los textos están en `public/doc/about{ES,EN}.md` y las ilustraciones en `public/info/`, que genera `python python/ilustraciones.py`. En el Markdown, `![pie](a.webp "b.webp")` dibuja un comparador con las dos imágenes, y varias imágenes en el mismo párrafo se ponen en columnas.

## Estructura

```text
.
|-- index.html              # entrada HTML de Vite
|-- vite.config.ts          # config de Vite, base path y PWA
|-- public/                 # assets estáticos y tiles panorámicos
|-- python/                 # scripts para generar tiles de Pannellum
`-- src/
    |-- App.tsx             # escenas y composición de la interfaz
    |-- ui/                 # cabecera, mandos, tira de orientación, rótulos y ficha de lugar
    |-- compare/            # estado y línea de la comparación entre vistas
    |-- components/         # panorama, diálogos y tema
    |-- i18n/               # traducciones
    |-- services/           # configuración y APIs
    |-- viewer/             # fachada propia sobre Pannellum: cámara, bordes y segunda vista
    `-- styles/app.css      # estilos y colores de los dos temas
```

## Panoramas

Las escenas se definen en `src/App.tsx` como objetos `PanoramaMultiRes`.

Cada escena apunta a un directorio multiresolución en `public/`:

- `./360photo-v2/color`
- `./360photo-v2/bn`
- `./360photo-v2/original`
- `./360photo-v2/hoy` (la vista actual, para el comparador)

Todas comparten el encuadre calibrado con la posición real de la cámara: 191° × 95,5°, con `vOffset` 7,69. Los tamaños y la versión de cada una están en `src/panoramas.json`, que escribe el generador.

El formato de tiles actual es:

```text
/%l/%s%y_%x.jpg
```

Donde `%l` es el nivel de zoom, `%s` la cara del cubo, `%x` la columna y `%y` la fila.

## Hotspots

Los puntos de interés se cargan desde:

```text
public/hotspots.json
```

Cada uno se dibuja como un rótulo con su nombre y abre una ficha. Si la `URL` es de Wikipedia, la ficha trae la entradilla del artículo (en inglés cuando existe); si no, solo el enlace. `textEn` es el nombre en inglés, si cambia, y `about` (`es`, `en`) lleva párrafos propios para los lugares que no tienen artículo en ese idioma. `main: true` da prioridad al rótulo cuando no caben todos, `seen` limita el lugar a la época en la que se ve (`past`, hacia 1866; `today`, hoy; sin él, las dos) y `gone: true` marca lo que ha desaparecido, para que la ficha no lo confunda con lo que sigue en pie pero tapado.

Ejemplo:

```json
{
  "id": "hotspot_3",
  "type": "info",
  "pitch": 0.7,
  "yaw": -53.8,
  "text": "Iglesia de Omnium Sanctorum",
  "URL": "https://es.wikipedia.org/wiki/Iglesia_de_Omnium_Sanctorum_(Sevilla)",
  "cssClass": "pnlm-hotspot-base pnlm-hotspot pnlm-sprite pnlm-info pnlm-pointer pnlm-tooltip wiki-info"
}
```

## Variables de entorno

Vite solo expone variables con prefijo `VITE_`. La configuración se centraliza en:

```text
src/services/configService.tsx
```

Variables soportadas:

```text
VITE_FOO
VITE_COOKIE_DAYS
VITE_EDITOR_ENABLED
VITE_BACKEND_URL
VITE_DATABASE
VITE_DEFAULT_LANG
VITE_LANGS
VITE_STALE_TIME
```

## PWA

La PWA se configura en `vite.config.ts`.

Los assets panorámicos grandes se excluyen del precache para evitar builds pesados y service workers excesivos:

- `360photo/**`
- `360photo-v2/**`
- `360photo-new/**`
- `360photoBN/**`
- `360photoOriginal/**`
- `360photo*.jpg`
- `images/**`

El build no vacía `build/` automáticamente (`emptyOutDir: false`) porque los tiles panorámicos son grandes y en Windows pueden quedar bloqueados si un navegador o preview los está leyendo. Si necesitas un build totalmente limpio, cierra previews/navegadores que estén usando los panoramas y elimina `build/` manualmente antes de compilar.

## Generación de tiles

Las cuatro vistas se generan con (sin nombres, todas; necesita numpy y OpenCV):

```bash
python python/teselas.py color bn original hoy
```

Salen de `public/360photo.jpg`, `360photoBN.jpg`, `360photoOriginal.jpg` y del panorama actual del proyecto del museo (`pano_actual.webp`). Tras cambiar este último basta con `python python/teselas.py hoy`.

El generador escribe también `src/images/tira-color.webp` y `tira-hoy.webp`, las franjas de horizonte de la tira de orientación. Sus puntos cardinales salen del acimut real del centro de la foto (54,43°).

## Movimiento

`src/viewer/freeCamera.ts` sustituye los topes, la rueda y los gestos táctiles de Pannellum. El límite es para el centro de la vista, no para sus bordes, así que se puede centrar cualquier punto de la foto; el campo va de 2,5° a 120° (menos en pantallas verticales). Lo que queda fuera de la foto lo tapa `photoMargin.ts` con un fundido hacia el color `--photo-margin` del tema.

Teclado: flechas o WASD para moverse, `+` y `-` para el zoom, tabulador para recorrer los lugares, Intro para abrir la ficha y Escape para cerrarla.

## Comparador

El deslizador inferior pasa de una vista a otra, en modo cortina o fundido. Al abrir, la cortina está en el centro, con color a la izquierda y hoy a la derecha. Las dos se eligen a sus lados entre color, blanco y negro, original y hoy; si se elige la que ya está en el otro lado, se intercambian. En cortina cada desplegable manda en su lado de la foto y el botón del deslizador va a la par de la línea; en fundido se acerca a la vista que más se ve. `src/viewer/CompareLayer.tsx` monta un segundo Pannellum cuyo lienzo se dibuja con la misma cámara que el principal. Los lugares se rotulan solo donde se ve su época. La barra espaciadora pasa de una a otra.

## Radar

`src/ui/Radar.tsx` enseña un mapa con el norte arriba, el punto desde el que se hizo la foto y un cono con lo que se está viendo. Al pulsar o arrastrar sobre él gira la vista; ampliado, sus puntos abren la ficha del lugar. Los trazados (`src/ui/radarMap.json`, en metros desde la cámara) salen del OpenStreetMap que guarda el proyecto del museo:

```bash
python python/radar.py
```

El callejero es el actual. No aparecen el monumento a la Santísima Trinidad, sin posición fiable, ni los lugares que quedan fuera del recuadro (San Vicente, la Anunciación, Don Fadrique).

## Mosaicos del encuadre antiguo

Las carpetas `360photo`, `360photoBN` y `360photoOriginal` (200° × 110°) ya no las usa la app. El mosaico de color antiguo se regenera con:

```bash
npm run tiles:360photo
```

Este comando reemplaza de forma segura `public/360photo` usando `scripts/regenerate-panorama-tiles.mjs`, que llama al generador oficial de Pannellum (`python/generate.py`) y a `nona.exe` de Hugin para hacer el remapeo cúbico.

Por defecto busca `nona` en `C:\Program Files\Hugin\bin\nona.exe`. Si está en otra ruta:

```powershell
$env:NONA_BIN="D:\ruta\a\nona.exe"; npm run tiles:360photo
```

Parámetros configurados en el script:

- `--hfov`: campo de visión horizontal inicial.
- `--voffset`: desplazamiento vertical.
- `--haov`: ángulo horizontal cubierto por el panorama.
- `--vaov`: ángulo vertical cubierto por el panorama.
- `-n`: ruta al binario `nona.exe` de Hugin.

Dependencias Python:

```bash
pip install Pillow
pip install numpy
```

`pyshtools` es opcional; si no está instalado, el generador omite la preview SHT.

## Nota sobre el visor

El proyecto usa React 19 y la rama moderna de `react-pannellum`.

`src/viewer/PanoramaViewer.tsx` actúa como fachada propia del visor. La cámara de cada fotograma se publica en `src/viewer/viewStore.ts` (`getView`, `subscribeView`, `goTo`, `zoomBy`): de ahí la leen los rótulos y la tira de orientación, y por eso se conserva al cambiar de versión. `freeCamera.ts` y `photoMargin.ts` usan el objeto de configuración vivo y el `render` interno de Pannellum; conviene revisarlos si se actualiza la dependencia.

La dependencia instalada es `react-pannellum@1.1.2-alpha.1`. Al ser una versión alpha, conviene mantener `src/viewer/` como frontera de integración: si en el futuro queremos añadir más controles o si la alpha da problemas, esa capa se puede evolucionar hacia una integración directa con `pannellum` sin reescribir la app completa.

## Contexto histórico

Jean Laurent fue un fotógrafo francés afincado en España desde mediados del siglo XIX. Su trabajo documentó ciudades, arquitectura, paisajes y patrimonio cultural con un valor histórico enorme.

Este panorama parte de varias instantáneas del entorno del Guadalquivir. La reconstrucción combina coloreado, ajuste visual, ampliación por superresolución y generación de tiles multiresolución para poder explorarlo de forma fluida en navegador.
