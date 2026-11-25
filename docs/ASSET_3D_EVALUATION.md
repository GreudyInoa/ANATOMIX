# Evaluación de activos 3D: ojo humano

**25-11-2026 · Estado: candidatos inspeccionados, ninguno aceptado como modelo definitivo.** Se descargaron dos GLB con permisos de evaluación y se renderizaron sin cambiar su geometría. El [manifiesto](../design/assets/3d/provenance.json) conserva URL, licencia, tamaño y SHA-256; la [propuesta de mapeo](../design/assets/3d/mesh-map-proposal.csv) usa nombres de nodos realmente leídos. Esta evaluación no constituye revisión clínica ni prueba en móvil físico.

## Fuentes y licencias comprobadas

| Candidato | Procedencia y licencia | Resultado de esta revisión |
|---|---|---|
| **HRA ojo derecho femenino v1.3** | [Human Reference Atlas 3D Reference Object Library](https://humanatlas.io/3d-reference-library), basada en Visible Human; la biblioteca declara **CC BY 4.0** para sus objetos, con adaptación y redistribución sujetas a atribución e indicación de cambios | GLB directo del CDN HRA descargado, hash y geometría inspeccionados, render real. No hay nervio óptico en sus nodos |
| **NIH 3D 3DPX-020963, versión 2** | [Ficha NIH 3D](https://3d.nih.gov/entries/3DPX-020963?version=2): autor HRA y archivo nombrado `hra-reference-organ-eye-female-right-v1.2.glb`; la casilla «Licensing» de la ficha consultada estaba vacía. [Descarga NIH](https://3d.nih.gov/entries/download/20963/2) enumera GLB de entrada/salida | Se examinó la ficha, no se descargó otro archivo: corresponde a la misma procedencia HRA, pero versión v1.2, frente al v1.3 examinado directamente. No atribuir a NIH una licencia independiente no mostrada |
| **OrganUI Eye** | [Repositorio](https://github.com/organui/eye-3d) y [procedencia del modelo](https://github.com/organui/eye-3d/blob/main/docs/MODEL_PROVENANCE.md): adaptación de 23 OBJ BodyParts3D 4.3 a 21 mallas GLB. Commit `99f74f1c096ae2813dd18e1ecb2c9cbbd701c530` verificado idéntico al archivo descargado. El [sitio original BodyParts3D](https://lifesciencedb.jp/bp3d/info/index.html) declara **CC BY-SA 2.1 Japón** para contornos e imágenes; MIT cubre el código OrganUI, no el modelo | GLB descargado, hash/geometría inspeccionados y render real. No mezclar con HRA en un único activo sin análisis de obligaciones de licencia y compatibilidad |

La decisión posterior a V11 es construir [ANATOMIX Eye V1](ANATOMIX_EYE_V1_STRATEGY.md) mediante **adaptación híbrida condicional y construcción propia**. HRA es una posible base por sus estructuras internas; OrganUI/BodyParts3D aportan referencias y piezas solo si superan revisión anatómica, técnica y de licencias. HRA no se acepta aún: faltan nervio óptico y tratamiento visual realista, y varios detalles anatómicos requieren revisión. OrganUI no es un paquete de piezas para incorporarlas automáticamente a HRA. No existe fusión ni GLB nuevo.

## Inspección reproducible de archivos

Los conteos siguientes proceden de los GLB locales, mediante [inspector](../design/assets/3d/tools/inspect-glb.mjs) y [validador glTF](../design/assets/3d/tools/validate-glb.cjs), no de los README de terceros. `vértices` suma accessors `POSITION` por primitiva; `triángulos` cuenta índices de primitivas TRIANGLES. Es una estimación de carga geométrica, no de fotogramas por segundo.

| Medida | HRA v1.3 | OrganUI |
|---|---:|---:|
| Tamaño GLB | 20.697.640 B (19,74 MiB) | 3.947.432 B (3,76 MiB) |
| SHA-256 | `d7929a4abbda66813af99761c9c328826248188294f69c2e22b29704f9beabfa` | `1def428a2a2631662aab830908e45f44f6580034f76f74c6790ee8fbaed166b0` |
| Nodos / mallas | 25 / 23 | 21 / 21 |
| Vértices / triángulos | 737.115 / 346.630 | 86.124 / 155.152 |
| Materiales / texturas de imagen | 21 / **0** | 21 / **0** |
| Transparencias glTF | 3 materiales `BLEND`: conjuntiva, cristalino, córnea | 0 `BLEND`; todas las mallas `OPAQUE` |
| Validador glTF | 11 errores de normales no unitarias; 2 indicaciones por `bufferView.target` | 35 errores de normales no unitarias |

Ver reportes completos: [HRA estructura](evidence/3d/hra-v1.3-inspection.json), [HRA validador](evidence/3d/hra-v1.3-validator.json), [OrganUI estructura](evidence/3d/organui-inspection.json) y [OrganUI validador](evidence/3d/organui-validator.json). Ambos cargaron en Three.js/Chromium pese a esos errores; eso **no** convierte el GLB en válido ni prueba ausencia de artefactos en otros dispositivos. Deben corregirse normales de longitud cero en una copia derivada, verificando orientación y cambios visuales antes de exportar.

### Capturas reales de la sesión

| Vista | HRA v1.3 | OrganUI |
|---|---|---|
| Ensamblada, GLB original | [Captura HRA](evidence/3d/hra-assembled.png) | [Captura OrganUI](evidence/3d/organui-assembled.png) |
| Interior por ocultación de mallas | [Captura HRA](evidence/3d/hra-interior-ocultacion.png) | [Captura OrganUI](evidence/3d/organui-interior-ocultacion.png) |

[Explosión radial experimental de HRA](evidence/3d/hra-explosion-experimental.png) y [vectores locales de separación](evidence/3d/hra-transform-vectors.json): prueba de que las mallas pueden desplazarse y restablecerse desde sus posiciones originales. La dirección radial automatizada **no es una vista explotada anatómicamente aprobada**; debe diseñarse por capas con revisión educativa. Ocultar la esclerótica revela otras superficies, pero **no produce un corte anatómico**: no hay plano de sección, bordes de corte ni superficies internas capadas. El visor usado es [aislado](../design/assets/3d/tools/viewer.html); no implementa el explorador del producto. Capturas en Chromium de escritorio con WebGL; no se midió móvil físico, consumo de memoria ni FPS. Los PNG conservan las licencias de sus respectivos GLB y requieren la [atribución por archivo](evidence/3d/ATTRIBUTION.md) al redistribuirlos.

Se hizo además un [render HRA a 390×844 px en Chromium](evidence/3d/hra-390-chromium.png): confirma carga en ese viewport, pero los controles del visor **temporal** se superponen al modelo. No se usa como aprobación de UI móvil ni como medición de rendimiento; la escena final debe rediseñar encuadre/controles y probarse en dispositivo físico.

## Verificación anatómica y brechas

El [National Eye Institute](https://www.nei.nih.gov/eye-health-information/healthy-vision/how-eyes-work) describe el recorrido de luz por córnea, pupila y cristalino hacia retina y nervio óptico; su [glosario infantil](https://www.nei.nih.gov/eye-health-information/healthy-vision/nei-for-kids/about-eye) define la **pupila como abertura** y el humor vítreo como gel interior. [NCBI Bookshelf](https://www.ncbi.nlm.nih.gov/books/NBK11120/) describe las capas esclerótica, coroides y retina, además de cuerpo ciliar y humor acuoso. Son referencias para revisar la correspondencia, no certificación clínica de estos GLB.

| Estructura requerida | HRA v1.3 | OrganUI | Pendiente de aceptación |
|---|---|---|---|
| Esclerótica, córnea, iris, cristalino, retina, coroides, vítreo | Nodos separados con esos nombres | Mallas separadas con esos nombres | Revisar forma, orientación, transparencias y mapeo; material de iris sin textura realista |
| Pupila | Nodo `VH_F_pupil_R` | Sin malla propia | Comprobar si HRA modela abertura o un disco superficial; una malla llamada «pupila» no prueba la abertura anatómica |
| Humor acuoso | Nodo propio | `anterior-chamber` (espacio), equivalencia material no demostrada | Revisar límites y transparencia; no etiquetar cámara como humor sin comprobación |
| Cuerpo ciliar | Nodo propio y procesos ciliares | Ausente | HRA ofrece base; verificar posición y detalle |
| Nervio óptico | **Ausente del GLB descargado** | Malla `optic-nerve` | Completar HRA con fuente compatible o modelado propio revisado; no copiar pieza OrganUI automáticamente |
| Otras partes | Fóvea, mácula, canal de Schlemm, trabéculo, conjuntiva | Músculos extraoculares, glándula lagrimal, tarso | Elegir alcance educativo, no sumar estructuras por cantidad |

El catálogo HRA enumera 24 estructuras para este ojo, mientras el GLB descargado tiene 23 mallas y 25 nodos; no se equiparan ambos recuentos sin contrastar el esquema ontológico. El render HRA muestra una superficie anterior blanca que oculta parte del iris; la captura OrganUI muestra músculos y nervio, pero colores planos. Ninguno alcanza por sí solo el realismo del prototipo. El realismo debe revisarse con anatomía fiable y no inferirse de una iluminación o un material brillante.

## Alternativas A/B/C

| Ruta | Calidad visual y precisión | Licencia | Dificultad, mantenimiento y móvil | Dictamen |
|---|---|---|---|---|
| **A. Usar tal cual** | Ambos son modelos reales con mallas identificables, pero sus renders y carencias anteriores impiden el objetivo visual y funcional completo | HRA CC BY 4.0; OrganUI CC BY-SA 2.1 JP | HRA 19,74 MiB/346.630 triángulos sin medición móvil; OrganUI menor, pero con faltantes | No aceptar ninguno sin adaptación y revisión |
| **B. Adaptar geometría fiable** | HRA permite preservar partes internas y rehacer materiales/UV/texturas, corregir normales, crear corte y completar nervio desde fuente compatible o modelado propio | Mantener atribución HRA y avisos de cambios; revisar obligaciones de cada pieza | Trabajo medio-alto, pero trazable y reutilizable; producir LOD/compresión tras medir en dispositivo | Parte de la estrategia híbrida aprobada, no activo final |
| **C. Modelar desde cero en Blender/Python** | Puede alcanzar control visual y geométrico, pero exige referencias 3D y revisión experta de cada superficie; el riesgo anatómico es mayor | Derechos propios de geometría original, respetando licencias de referencias copiadas si las hay | Mayor coste de modelado, UV/PBR, QA y mantenimiento; permite optimizar desde origen | Parte de la estrategia híbrida para faltantes o incompatibilidades |

**Blender no estaba instalado** en PATH ni en ubicaciones habituales de este equipo; Python del PATH era un alias de WindowsApps, no un intérprete funcional. No se creó `.blend`, script `bpy`, corte real ni GLB derivado. La rama oficial [Blender 5.2 LTS](https://www.blender.org/releases/5-2/) y su [exportador glTF 2.0](https://docs.blender.org/manual/nb/5.2/addons/scene_gltf2.html) son referencias para una instalación futura; verificar versión estable y compatibilidad al descargar. Herramientas previstas: Blender con Python integrado `bpy`, importación/exportación glTF 2.0, editor UV, textura PBR con derechos claros, [glTF Transform](https://gltf-transform.dev/) para optimizar y [glTF Validator](https://github.com/KhronosGroup/glTF-Validator) para validar, y visor Three.js/R3F/Drei. Blender MCP solo se evaluará si aporta operaciones reproducibles; no estaba configurado en esta sesión. No se instaló Blender ni herramientas adicionales en este cierre.

## Procedimiento reutilizable para otros órganos

1. Definir objetivos educativos, lista de estructuras y referencias anatómicas verificables; distinguir malla, espacio y estructura no visible.
2. Registrar candidato por archivo con autor, versión, URL, licencia, permiso de adaptación, hash, tamaño y cambios; no mezclar activos con obligaciones incompatibles.
3. Importar original en colección protegida de Blender; conservar copia inmutable y `.blend` editable derivado. Script `bpy` versionado genera nombres y `meshKey` estables, centros, posiciones ensambladas y vectores de separación revisados.
4. Corregir mallas/normales con comparación antes/después, crear UV y materiales PBR apropiados para tejido/medio transparente; elaborar corte **geométrico** con superficies interiores y bordes, no mediante mera ocultación.
5. Exportar GLB y manifiesto de mallas, probar validador glTF, selección por malla/lista, visibilidad, aislamiento, zoom, giro, desplazamiento, reset y modos ensamblado/explotado/corte en Three.js.
6. Medir tamaño, tiempos de carga, memoria, fallos y fluidez en móviles representativos; comparar LOD/compresión sin perder estructuras educativas. Repetir revisión visual y anatómica con persona competente; recién entonces versionar un derivado autorizado.

El primer incremento de programación puede avanzar en catálogo, identidad y CRUD de actividad mientras esta ruta 3D se resuelve; **no** se debe afirmar selección anatómica real hasta disponer de GLB aceptado y `meshKey` validado. Figma conserva la estética de referencia, pero la muestra visual existente no sustituye la aprobación de un modelo ni la auditoría completa del prototipo.
