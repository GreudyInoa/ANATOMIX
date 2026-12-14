# Activos vinculados a Figma · inventario 076.7

## Actualización de cierre EVA3 (Prompt 083.1 · 14-12-2026)

- **Lote A conservado (originales del propietario / tercero licenciado):** 5 PNG originales de `frontend/src/assets/catalogo/`, `frontend/src/assets/portada/hero-anatomy.png`, sus derivados WebP activos, y el modelo 3D `assets/models/eye-v1/` (HRA v1.3 `CC BY 4.0` + geometrías propias).
- **Lote B archivado en `ANATOMIX-ARCHIVE/prompt-083.1/lote-b-perfil/`:** retirados 15 activos obsoletos de `perfil/` (incluido `docencia.svg`) tras confirmar `0` referencias; conservados `escudo-verificado.svg` y `persona.svg`.
- **Lote C archivado en `ANATOMIX-ARCHIVE/prompt-083.1/lote-c-disenos-descartados/`:** trasladados fuera del repositorio `design/ux-ui-076.2/`, `design/ux-ui-079/`, los 5 `*-figma.webp` del catálogo, `hero-figma.webp` y `luz-figma.svg` (no incorporados a Git ni al ZIP).
- **Activos SVG vigentes con cabecera de exportación Figma que aún requieren confirmación expresa de autoría/redistribución antes de publicar o empaquetar (36 archivos):** los 11 de 076.3 + 24 vigentes del listado previo (retirado `perfil/docencia.svg`) + `frontend/src/assets/docente/biblioteca.svg` (detectado activo en el escaneo 083.1). No se inventan licencias ni permisos; el uso académico no sustituye autorización de redistribución.


Este inventario distingue **exportación documentada en 076.3** de **SVG con cabecera característica de exportación Figma**. La cabecera y una coincidencia visual no acreditan autoría, licencia ni permiso de redistribución. No se encontró licencia ni atribución individual para los SVG enumerados. Los frame ID son correspondencias de pantalla en `FIGMA_ROUTE_MATRIX_076_3.csv`, no pruebas de que cada archivo se exportó de ese nodo exacto. Evidencia de uso: importaciones de `frontend/src/` y CSS. No se modificó ningún activo.

## Siete exportaciones sin uso: excluir del próximo commit

| Archivo | Referencia | Alternativa existente |
|---|---|---|
| `frontend/src/assets/catalogo/ojo-figma.webp` | Catálogo, Figma `3:24` / `1209:478` | `ojo.webp`, derivado del PNG proporcionado por el propietario |
| `frontend/src/assets/catalogo/corazon-figma.webp` | Catálogo, mismos frames | `corazon.webp`, misma procedencia documentada |
| `frontend/src/assets/catalogo/oido-figma.webp` | Catálogo, mismos frames | `oido.webp`, misma procedencia documentada |
| `frontend/src/assets/catalogo/pulmones-figma.webp` | Catálogo, mismos frames | `pulmones.webp`, misma procedencia documentada |
| `frontend/src/assets/catalogo/craneo-figma.webp` | Catálogo, mismos frames | `craneo.webp`, misma procedencia documentada |
| `frontend/src/assets/portada/hero-figma.webp` | Portada, Figma `3:3` / `1161:119` | `hero-anatomy.webp`, derivado del PNG proporcionado por el propietario |
| `frontend/src/assets/portada/luz-figma.svg` | Portada, mismos frames | `luz-ambiental.svg` se utiliza, pero su licencia tampoco consta |

Las cinco ilustraciones del catálogo y `hero-anatomy.png` constan como recursos proporcionados por el propietario y generados para ANATOMIX en los README de sus carpetas. Los WebP son versiones optimizadas. El README del catálogo identifica los `*-figma.webp` como exportaciones del prototipo y advierte que falta comprobar sus derechos de redistribución.

## SVG incorporados en 076.3 y todavía utilizados

Todos los archivos de esta tabla presentan cabecera de exportación Figma (`preserveAspectRatio`, `overflow`, `style="display: block;"`) y son nuevos en el árbol de trabajo. Procedencia registrada: recuperación de elementos visibles del prototipo en `docs/AI_LOG.md`, Prompt 076.3. **Licencia y atribución individual: no documentadas. Alternativa equivalente de procedencia confirmada: no consta**, salvo las ilustraciones anatómicas indicadas arriba, que cumplen otra función.

| Archivo bajo `frontend/src/assets/` | Pantalla y uso | Frame relacionado |
|---|---|---|
| `portada/curvas-mobile-figma.svg` | Portada móvil; `App.tsx` (`Portada`) | `1161:119` |
| `login/login-mobile-ondas.svg` | Login móvil; `App.tsx` (`Acceso`) | `1163:212` |
| `login/registro-mobile-ondas.svg` | Registro móvil; `App.tsx` (`Acceso`) | `1163:332` |
| `login/acceso-mobile-ondas.svg` | Acceso requerido móvil; `App.tsx` (`AccesoRequerido`) | `1162:218` |
| `errores/error-403.svg` | Error 403; `App.tsx` (`ErrorPagina`) | `1031:1468` |
| `errores/error-404.svg` | Error 404; `App.tsx` (`ErrorPagina`) | `1031:1610` |
| `errores/error-500.svg` | Error 500; `App.tsx` (`ErrorPagina`) | `1031:1752` |
| `errores/error-504.svg` | Error 504; `App.tsx` (`ErrorPagina`) | `1031:1894` |
| `errores/error-curva-izquierda.svg` | Fondo de errores; `App.tsx` (`ErrorPagina`) | Conjunto `1031:1468`–`1031:1894` |
| `errores/error-curva-derecha.svg` | Fondo de errores; `App.tsx` (`ErrorPagina`) | Mismo conjunto |
| `errores/error-curva-superior.svg` | Fondo de errores; `App.tsx` (`ErrorPagina`) | Mismo conjunto |

## Otros SVG usados con cabecera de exportación Figma

Estos 25 archivos ya estaban versionados antes de 076.3. La cabecera permite clasificarlos como **posibles exportaciones**; la procedencia individual y sus licencias no están acreditadas en el repositorio. Los frames son referencias de pantalla. Tampoco se encontró una alternativa equivalente con procedencia y licencia documentadas para cada vector.

| Archivo bajo `frontend/src/assets/` | Pantalla y componente que lo utiliza | Frame relacionado |
|---|---|---|
| `docente/actividades.svg` | Docente; `Docente.tsx` | `583:839` |
| `docente/aprobada.svg` | Estado docente; `Docente.tsx` | `583:839` |
| `docente/archivo.svg` | Solicitud docente; `MiSolicitud.tsx` | `974:1430` |
| `docente/candado.svg` | Acceso y espacio docente; CSS de login/registro y componentes de cursos/solicitud | `13:3`, `13:28`, `583:839` |
| `docente/correccion.svg` | Estado docente; `Docente.tsx` | `583:839` |
| `docente/cursos.svg` | Cursos docentes; `Cursos.tsx`, `Docente.tsx` | `547:789` |
| `docente/estudiantes.svg` | Docente; `Docente.tsx` | `583:839` |
| `docente/inicio.svg` | Docente; `Docente.tsx` | `583:839` |
| `docente/pendiente.svg` | Estado docente; `Docente.tsx` | `974:1430` / `1011:1452` |
| `docente/perfil.svg` | Menús de perfil; `PerfilMenu.tsx`, `NavbarEstudiante.tsx`, `AdminPanel.tsx` | `428:518` |
| `docente/solicitud.svg` | Docente; `Docente.tsx` | `974:1430` |
| `login/ambiente-magenta.svg` | Acceso; `App.tsx` | `13:3` / `13:28` |
| `login/ambiente-violeta.svg` | Acceso; `App.tsx` | Mismos frames |
| `login/curva-derecha-halo.svg` | Acceso; `App.tsx` | Mismos frames |
| `login/curva-derecha-luz.svg` | Acceso; `App.tsx` | Mismos frames |
| `login/curva-izquierda-halo.svg` | Acceso; `App.tsx` | Mismos frames |
| `login/curva-izquierda-luz.svg` | Acceso; `App.tsx` | Mismos frames |
| `login/curva-superior.svg` | Acceso y catálogo; `App.tsx` y CSS | `13:3` / `3:24` |
| `login/isotipo-anatomix.svg` | Marca compartida; `MarcaNavbar.tsx`, `InvitacionEstudiante.tsx` | `3:3` |
| `login/registro.svg` | Registro; `App.tsx` | `13:28` |
| `perfil/docencia.svg` | Perfil; `Perfil.tsx` | `428:518` |
| `perfil/persona.svg` | Perfil y registro; `Perfil.tsx`, `registro.css` | `428:518` / `13:28` |
| `portada/curvas-luminosas.svg` | Portada y catálogo; `App.tsx`, `Catalogo.tsx` | `3:3` / `3:24` |
| `portada/isotipo-anatomix.svg` | Marca compartida; `MarcaNavbar.tsx`, `InvitacionEstudiante.tsx` | `3:3` |
| `portada/luz-ambiental.svg` | Portada; `App.tsx` | `3:3` |

## Galería histórica 076.2: excluir del próximo commit

`design/ux-ui-076.2/README.md`, `index.html`, `propuestas.css`, `propuestas.js` y `serve.cjs` son cinco archivos de propuestas visuales rechazadas. Se conservan localmente sin incorporarlos a la implementación ni borrarlos.

**Pendiente de derechos:** obtener del propietario o autor del archivo Figma una declaración verificable sobre autoría, licencias de terceros y permiso de uso y redistribución de los SVG activos. Hasta entonces no afirmar licencia confirmada ni publicar esos activos como si la tuvieran.
