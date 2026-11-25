# ANATOMIX Eye V1 · estrategia de construcción

**Decisión posterior a V11, aprobada el 25-11-2026. Estado: diseño; el modelo híbrido no existe ni ha sido validado.** El ojo es la primera unidad. El explorador debe poder reutilizarse para otros órganos. Los requisitos oficiales del profesor prevalecen sobre esta decisión y sobre Figma.

## Fuentes y decisión de geometría

HRA ojo derecho femenino v1.3 es una **posible base**, por sus estructuras internas; OrganUI Eye y BodyParts3D 4.3 son **fuentes complementarias** y referencias, en particular para evaluar el nervio óptico. Se permite crear geometría propia cuando ninguna pieza sea compatible o anatómicamente satisfactoria. No se ha combinado ninguna malla y ningún candidato se publicará tal cual como ANATOMIX Eye V1. La [evaluación](ASSET_3D_EVALUATION.md) y el [manifiesto](../design/assets/3d/provenance.json) identifican lo realmente descargado e inspeccionado.

Antes de transferir una pieza entre fuentes, documentar su autoría, versión, escala, orientación, landmarks, topología, espacio interior, licencias y efecto visual. Comparar al menos eje óptico, centro del globo, diámetro corneal, borde del limbo, plano del iris, posición del cristalino y salida del nervio. Registrar transformación y tolerancia aplicada por pieza; si el ajuste deforma la anatomía o deja intersecciones incorrectas, reconstruir esa pieza con fuentes anatómicas fiables. El nombre de una malla no certifica su función: la pupila debe ser abertura, y una cámara anterior no se etiqueta automáticamente como humor acuoso.

Las licencias deben trazarse **por pieza y por derivado**. HRA declara CC BY 4.0; el modelo OrganUI deriva de BodyParts3D bajo CC BY-SA 2.1 Japón, mientras MIT corresponde al código de la aplicación. La mezcla en un mismo derivado exige revisar obligaciones de atribución, aviso de cambios y ShareAlike aplicables antes de incorporar o compartir geometría. El repositorio privado y el uso académico no eliminan esas obligaciones. Mantener originales fuera de Git y documentar descarga, hash y cambios; no distribuir el GLB híbrido hasta revisar sus derechos. [Creative Commons explica las condiciones de adaptaciones BY-SA](https://creativecommons.org/compatible-licenses/).

## Contrato visual y anatómico

La lista de trabajo incluye esclerótica, córnea, iris, pupila como abertura, cristalino, retina, coroides, humor vítreo, humor acuoso, cuerpo ciliar y nervio óptico; añadir solo partes pertinentes a los objetivos educativos. Referencias anatómicas iniciales: [National Eye Institute](https://www.nei.nih.gov/eye-health-information/healthy-vision/nei-for-kids/about-eye) y [NCBI Bookshelf](https://www.ncbi.nlm.nih.gov/books/NBK11120/). La validación experta está pendiente y se registrará con persona, fecha, versión y hallazgos, sin inventarla.

Exigir geometrías o grupos seleccionables por estructura, pivotes coherentes, `meshKey` estable, matriz ensamblada y vectores de separación revisados. El diseño visual requiere UV y texturas con procedencia, materiales PBR diferenciados, iris detallado, esclerótica natural, medios transparentes anatómicamente coherentes e iluminación contrastada con el prototipo. Evitar colores planos, primitivas presentadas como anatomía y una pupila tapada por un disco superficial. La vista de corte necesita sección geométrica apropiada con superficies/bordes reconocibles; ocultar objetos no constituye un corte. La vista explotada debe conservar relaciones espaciales y permitir selección y regreso animado. Aislamiento y opacidad se controlan por estructura. Ratón, táctil, alternativa textual y estados de carga/error son requisitos del explorador futuro.

## Procedimiento reproducible de construcción y aceptación

1. Recuperar cada original desde `downloadUrl`, verificar bytes/SHA-256 y registrar licencia. Importar en Blender en colecciones de fuente inmutables; guardar un `.blend` de trabajo y scripts `bpy` versionados. Blender y Python no estaban disponibles durante esta preparación; evaluar Blender MCP solo si ofrece operaciones verificables que el flujo `bpy` no cubra.
2. Inspeccionar escala, unidades, ejes, landmarks, normales, UV, intersecciones y piezas equivalentes. Elegir por estructura la fuente adecuada, conservar una tabla de decisiones y normalizar transformaciones con scripts repetibles.
3. Adaptar o reconstruir, crear materiales/texturas con derechos claros, mantener identidad estable y generar variantes de alta calidad y optimizada. No destruir fuentes. Optimizar con glTF Transform cuando el resultado mantenga nombres, materiales y selección; comparar visualmente antes/después.
4. Exportar GLB glTF 2.0 con Blender; conservar `.blend`, scripts, texturas fuente, configuración de exportación, mapa de mallas y hashes. Validar con [glTF Validator](https://github.com/KhronosGroup/glTF-Validator) y revisar errores, no solo que Three.js lo cargue.
5. Renderizar y revisar vistas ensamblada, explotada, corte real, aislamiento y transparencia; comprobar cada `meshKey` contra la estructura y el contenido educativo. Medir carga, memoria, fluidez y fallos en escritorio y móvil físico documentado. No fijar un umbral de FPS sin dispositivo y presupuesto acordados.
6. Registrar revisión anatómica y visual, atribución de cada parte y condiciones de distribución del derivado. Solo entonces marcar una versión como aceptada. WebXR queda como experimento posterior al MVP estable.

## Manifiesto genérico para órganos futuros

El visor futuro debe consumir un manifiesto versionado y datos educativos por API, sin codificar nombres del ojo en sus componentes. Esquema conceptual, **no archivo de un modelo existente**:

| Campo | Significado y validación |
|---|---|
| `organId`, `modelVersion`, `glb` | Identidad de órgano y versión; archivo autorizado con hash, tamaño y variante de calidad |
| `coordinateSystem`, `units`, `landmarks` | Convención espacial y referencias anatómicas revisadas |
| `structures[]` | `structureId`, `meshKeys[]`, etiqueta, grupo, visibilidad, material, `assembledTransform`, pivote, `explodeVector` y referencias a contenido |
| `modes` | Capacidades verificadas: ensamblado, explosión, corte, aislamiento y transparencia; cada modo declara soporte real y parámetros |
| `camera` | Objetivo, posición, límites de zoom/órbita y encuadres por tamaño de pantalla |
| `provenance[]` | Fuente, autor, licencia, URL, hash, cambios y pieza derivada; estado de revisión |

Validar que los `meshKeys` existen y son únicos según la política del modelo, que las matrices/vectores son finitos y reversibles, que los contenidos apuntan al órgano correcto y que ningún modo se anuncia sin geometría/evidencia. La misma secuencia permite después corazón, cerebro, pulmones y sistemas, con criterios anatómicos propios y sin heredar las transformaciones del ojo. Los campos concretos, JSON Schema y API se fijarán al implementar el explorador.
