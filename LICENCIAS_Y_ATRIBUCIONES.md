# Licencias, procedencia y atribuciones de ANATOMIX

Este documento consolida los avisos legales, licencias de terceros, hashes de verificación y observaciones de procedencia vigentes en el repositorio de **ANATOMIX**. Los inventarios originales y registros históricos completos se conservan en el archivo histórico externo del proyecto.

---

## 1. Modelo anatómico 3D (`assets/models/eye-v1/`)

El modelo anatómico distribuido en el repositorio es **`ANATOMIX Eye V1 1.1.0-review`** (16 mallas seleccionables + pupila como abertura, 17 estructuras educativas), ubicado fuera de `frontend/public/` y servido únicamente bajo sesión autenticada (`GET /api/modelos/ojo/manifest` y `GET /api/modelos/ojo/archivo` con `Cache-Control: no-store`).

- **Fuente base:** Human Reference Atlas (HRA) 3D Reference Object Library — `eye-female-right` v1.3 (`3d-vh-f-eye-r.glb`, SHA-256 `d7929a4abbda66813af99761c9c328826248188294f69c2e22b29704f9beabfa`), HuBMAP Consortium / Visible Human Dataset (National Library of Medicine).
- **Fuente oficial:** <https://humanatlas.io/3d-reference-library>
- **Licencia base:** [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).
- **Modificaciones (ANATOMIX Eye V1 `1.1.0-review`):** reorientación del sistema de coordenadas, separación y refinamiento de 16 mallas anatómicas (+ abertura de pupila), texturas PBR procedurales propias y soporte de corte anatómico para exploración educativa. No se incluyen mallas de OrganUI ni BodyParts3D (`CC BY-SA 2.1 Japan`).
- **Aviso de uso:** vista previa educativa con `0` errores en `glTF Validator`; no validado para uso clínico ni diagnóstico.
- **Archivos locales obligatorios conservados en `assets/models/eye-v1/`:**
  - `ATTRIBUTION_AND_LICENSE.txt` (aviso de licencia y modificaciones del paquete).
  - `SHA256SUMS.txt` (sumas oficiales de verificación).
  - `provenance.json` (registro histórico de procedencia y hashes de candidatos evaluados).

### Sumas de verificación oficiales (SHA-256)

| Archivo en `assets/models/eye-v1/` | Tamaño (bytes) | SHA-256 |
|---|---:|---|
| `exports/anatomix-eye-v1-1.1.0-review.glb` | `15600272` | `497227fd63f86b95b5bce8cee63b00e275a5871f064fa161ca1af9c0fad734af` |
| `manifest.json` | `14639` | `f8217057e48d8904fb47ad7fcbbdfdef3fb0159efb681af6123557edde05bb96` |

---

## 2. Contenido educativo anatómico (Wikipedia y MedlinePlus)

El explorador presenta contenido educativo persistido en PostgreSQL. Cada estructura conserva en `contenido_estructura.fuentes` el nombre y URL de la fuente, fecha de consulta, revisión, campos utilizados y señal de adaptación. La vista administrativa conserva el acceso a dichas fuentes registradas.

- **Wikipedia en español:** el texto adaptado se atribuye a los colaboradores de Wikipedia bajo [Creative Commons Atribución-CompartirIgual 4.0 Internacional (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/). Los autores de cada artículo pueden consultarse en el historial de la revisión enlazada. Las adaptaciones educativas realizadas en ANATOMIX conservan la atribución y las condiciones de la licencia al reutilizarse.
- **MedlinePlus (U.S. National Library of Medicine):** las referencias de enfermedades procedentes de MedlinePlus conservan su identificador, proveedor y URL de origen en los datos persistidos.

### Revisiones base de Wikipedia y referencias de MedlinePlus documentadas

| Estructura | Artículo base de Wikipedia (`CC BY-SA 4.0`) | Referencias adicionales documentadas |
|---|---|---|
| Esclerótica | [Esclerótica (rev. 175639357)](https://es.wikipedia.org/w/index.php?oldid=175639357) | [Epiescleritis (rev. 169488526)](https://es.wikipedia.org/w/index.php?oldid=169488526) |
| Córnea | [Córnea (rev. 174756774)](https://es.wikipedia.org/w/index.php?oldid=174756774) | [Queratitis (rev. 172778380)](https://es.wikipedia.org/w/index.php?oldid=172778380) |
| Retina | [Retina (rev. 175442331)](https://es.wikipedia.org/w/index.php?oldid=175442331) | [MedlinePlus: Daltonismo](https://medlineplus.gov/spanish/colorblindness.html), [MedlinePlus: Desprendimiento de retina](https://medlineplus.gov/spanish/retinaldetachment.html), [rev. 176426962](https://es.wikipedia.org/w/index.php?oldid=176426962), [rev. 169674038](https://es.wikipedia.org/w/index.php?oldid=169674038) |
| Pupila | [Pupila (rev. 172726751)](https://es.wikipedia.org/w/index.php?oldid=172726751) | [Policoria (rev. 172527039)](https://es.wikipedia.org/w/index.php?oldid=172527039), [Síndrome de Adie (rev. 173006198)](https://es.wikipedia.org/w/index.php?oldid=173006198) |
| Nervio óptico | [Nervio óptico (rev. 176293753)](https://es.wikipedia.org/w/index.php?oldid=176293753) | — |
| Iris | [Iris (rev. 170841706)](https://es.wikipedia.org/w/index.php?oldid=170841706) | [Policoria (rev. 172527039)](https://es.wikipedia.org/w/index.php?oldid=172527039) |
| Cristalino | [Cristalino (rev. 174432058)](https://es.wikipedia.org/w/index.php?oldid=174432058) | [MedlinePlus: Cataratas](https://medlineplus.gov/spanish/cataract.html), [rev. 175719040](https://es.wikipedia.org/w/index.php?oldid=175719040) |
| Coroides | [Coroides (rev. 174817549)](https://es.wikipedia.org/w/index.php?oldid=174817549) | [Coriorretinitis (rev. 158523089)](https://es.wikipedia.org/w/index.php?oldid=158523089) |
| Humor vítreo | [Humor vítreo (rev. 170762456)](https://es.wikipedia.org/w/index.php?oldid=170762456) | [Desprendimiento de vítreo posterior (rev. 175139959)](https://es.wikipedia.org/w/index.php?oldid=175139959) |
| Humor acuoso | [Humor acuoso (rev. 167089026)](https://es.wikipedia.org/w/index.php?oldid=167089026) | — |
| Cuerpo ciliar | [Cuerpo ciliar (rev. 175175582)](https://es.wikipedia.org/w/index.php?oldid=175175582) | [Iridociclitis (rev. 142409047)](https://es.wikipedia.org/w/index.php?oldid=142409047) |
| Procesos ciliares | [Procesos ciliares (rev. 149898587)](https://es.wikipedia.org/w/index.php?oldid=149898587) | — |
| Ligamentos suspensorios | [Ligamento suspensorio del cristalino (rev. 154158813)](https://es.wikipedia.org/w/index.php?oldid=154158813) | — |
| Disco óptico | [Papila óptica (rev. 156024214)](https://es.wikipedia.org/w/index.php?oldid=156024214) | — |
| Mácula | [Mácula lútea (rev. 135687228)](https://es.wikipedia.org/w/index.php?oldid=135687228) | [MedlinePlus: Degeneración macular](https://medlineplus.gov/spanish/maculardegeneration.html), [rev. 174789661](https://es.wikipedia.org/w/index.php?oldid=174789661) |
| Fóvea | [Fóvea (rev. 150607323)](https://es.wikipedia.org/w/index.php?oldid=150607323) | [rev. 176576670](https://es.wikipedia.org/w/index.php?oldid=176576670) |
| Limbo | [Limbo esclerocorneal (rev. 156740845)](https://es.wikipedia.org/w/index.php?oldid=156740845) | — |

---

## 3. Tipografía

- **Inter** (`frontend/src/assets/fonts/`): Copyright (c) 2016 The Inter Project Authors (<https://github.com/rsms/inter>), distribuida bajo **SIL Open Font License, Version 1.1 (OFL-1.1)**. Texto completo de la licencia conservado en [frontend/src/assets/fonts/LICENSE-Inter.txt](frontend/src/assets/fonts/LICENSE-Inter.txt).

---

## 4. Ilustraciones e iconos (`frontend/src/assets/`)

### 4.1 Ilustraciones proporcionadas por el propietario

- **Catálogo (`frontend/src/assets/catalogo/`):** `ojo.png`, `corazon.png`, `oido.png`, `pulmones.png`, `craneo.png` y sus versiones optimizadas `.webp`. Generadas mediante ChatGPT para ANATOMIX y proporcionadas por el propietario (ver [frontend/src/assets/catalogo/README.md](frontend/src/assets/catalogo/README.md)). Uso decorativo; sin validación clínica.
- **Portada (`frontend/src/assets/portada/`):** `hero-anatomy.png` y su versión optimizada `hero-anatomy.webp`. Generada mediante ChatGPT para ANATOMIX y proporcionada por el propietario (ver [frontend/src/assets/portada/README.md](frontend/src/assets/portada/README.md)). Sin validación clínica.

### 4.2 Activos SVG creados para ANATOMIX e incorporados al diseño en Figma (36 archivos)

> **Declaración de procedencia y autorización del propietario (14-12-2026):** Greudy Inoa declara que los **36 archivos SVG** listados a continuación fueron creados por el propietario con ayuda de ChatGPT específicamente para ANATOMIX y posteriormente incorporados al prototipo en Figma, autorizando su incorporación y distribución junto con este proyecto académico, respetando cualquier derecho de terceros que pudiera resultar aplicable. No se sustituyeron ni rediseñaron activos existentes.

#### Grupo A — Incorporados desde el prototipo Figma en el incremento 076.3 (11 archivos)

- `frontend/src/assets/portada/curvas-mobile-figma.svg`
- `frontend/src/assets/login/login-mobile-ondas.svg`
- `frontend/src/assets/login/registro-mobile-ondas.svg`
- `frontend/src/assets/login/acceso-mobile-ondas.svg`
- `frontend/src/assets/errores/error-403.svg`
- `frontend/src/assets/errores/error-404.svg`
- `frontend/src/assets/errores/error-500.svg`
- `frontend/src/assets/errores/error-504.svg`
- `frontend/src/assets/errores/error-curva-izquierda.svg`
- `frontend/src/assets/errores/error-curva-derecha.svg`
- `frontend/src/assets/errores/error-curva-superior.svg`

#### Grupo B — Activos SVG previos vigentes con cabecera de exportación Figma (25 archivos)

- `frontend/src/assets/docente/actividades.svg`
- `frontend/src/assets/docente/aprobada.svg`
- `frontend/src/assets/docente/archivo.svg`
- `frontend/src/assets/docente/biblioteca.svg`
- `frontend/src/assets/docente/candado.svg`
- `frontend/src/assets/docente/correccion.svg`
- `frontend/src/assets/docente/cursos.svg`
- `frontend/src/assets/docente/estudiantes.svg`
- `frontend/src/assets/docente/inicio.svg`
- `frontend/src/assets/docente/pendiente.svg`
- `frontend/src/assets/docente/perfil.svg`
- `frontend/src/assets/docente/solicitud.svg`
- `frontend/src/assets/login/ambiente-magenta.svg`
- `frontend/src/assets/login/ambiente-violeta.svg`
- `frontend/src/assets/login/curva-derecha-halo.svg`
- `frontend/src/assets/login/curva-derecha-luz.svg`
- `frontend/src/assets/login/curva-izquierda-halo.svg`
- `frontend/src/assets/login/curva-izquierda-luz.svg`
- `frontend/src/assets/login/curva-superior.svg`
- `frontend/src/assets/login/isotipo-anatomix.svg`
- `frontend/src/assets/login/registro.svg`
- `frontend/src/assets/perfil/persona.svg`
- `frontend/src/assets/portada/curvas-luminosas.svg`
- `frontend/src/assets/portada/isotipo-anatomix.svg`
- `frontend/src/assets/portada/luz-ambiental.svg`

---

## 5. Dependencias de software de terceros

Las dependencias de código abierto utilizadas por ANATOMIX se gestionan y fijan en [backend/pom.xml](backend/pom.xml) (Java / Spring Boot / Flyway / springdoc) y [frontend/package.json](frontend/package.json) junto con [frontend/package-lock.json](frontend/package-lock.json) (React, TypeScript, Vite, Tailwind CSS, Three.js, React Three Fiber, Drei y `pdfjs-dist`), cada una sujeta a su propia licencia de código abierto.
