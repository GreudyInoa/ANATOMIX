<div align="center">
  <img src="frontend/src/assets/portada/isotipo-anatomix.svg" alt="Logo oficial de ANATOMIX" width="84" />
  <h1>ANATOMIX</h1>
  <p><strong>Plataforma educativa de anatomía humana en 3D</strong></p>
  <p>Proyecto académico individual de Desarrollo de Software Web II — Ingeniería en Informática</p>
  <p>
    <img src="https://img.shields.io/badge/Java-21-007396?style=flat-square" alt="Java 21" />
    <img src="https://img.shields.io/badge/Spring%20Boot-3.5.16-6DB33F?style=flat-square" alt="Spring Boot 3.5.16" />
    <img src="https://img.shields.io/badge/React-19.3-61DAFB?style=flat-square&logoColor=black" alt="React 19.3" />
    <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square" alt="TypeScript 6.0" />
    <img src="https://img.shields.io/badge/PostgreSQL-17.12-4169E1?style=flat-square" alt="PostgreSQL 17.12" />
    <img src="https://img.shields.io/badge/MongoDB-8.0-47A248?style=flat-square" alt="MongoDB 8.0" />
    <img src="https://img.shields.io/badge/Three.js-0.187-000000?style=flat-square" alt="Three.js 0.187" />
  </p>
</div>

---

**Contenido:** [Sobre ANATOMIX](#sobre-anatomix) · [Diseño y prototipado](#diseño-y-prototipado) · [Capturas](#capturas-de-la-aplicación) · [Funcionalidades](#funcionalidades) · [Tecnologías](#tecnologías) · [Arquitectura](#arquitectura-y-estructura) · [Instalación](#instalación-desde-cero) · [Cuentas](#creación-de-cuentas) · [Modelo 3D](#distribución-del-modelo-eye-v1) · [Pruebas y calidad](#pruebas-y-calidad) · [Documentación](#documentación) · [Licencias](#licencias-y-atribuciones)

---

## Sobre ANATOMIX

ANATOMIX es una plataforma web educativa orientada a estudiantes de **1.º medio en Chile** para comprender estructuras anatómicas en tres dimensiones y vincular esa exploración con cursos privados, prácticas integradas, exámenes finales, apuntes personales y fichas educativas asignadas por docentes.

El alcance actual se centra íntegramente en la primera unidad anatómica: el **ojo humano** (17 estructuras educativas y 16 mallas seleccionables más pupila como abertura), priorizando el recurso de innovación pedagógica con CRUD docente y estudiantil completo, trazabilidad y seguridad en servidor.

## Diseño y prototipado

- **Prototipo oficial:** [ANATOMIX · Prototipo UX/UI V1 · Desktop y Móvil](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX-%C2%B7-Prototipo-UX-UI-V1-%C2%B7-Desktop---M%C3%B3vil?node-id=3-2&t=dg39LhaA68KPAAmR-1)

**Diferencia entre prototipo e implementación:** la **versión de escritorio** es la versión funcional priorizada para esta entrega. Las maquetas móviles están diseñadas en Figma, pero la **implementación responsive funcional (incluido el CRUD móvil) quedó pendiente** por falta de tiempo. Asimismo, las maquetas Figma contemplan órganos futuros (corazón, oído, sistema respiratorio y sistema óseo) y módulos administrativos generales aplazados para futuras actualizaciones. El producto implementado cubre de extremo a extremo el **ojo humano** en escritorio, la autenticación real con sesiones Spring Security/CSRF/BCrypt, la persistencia políglota (PostgreSQL + MongoDB), los CRUD docente y estudiantil y las fichas educativas asignadas.

## Capturas de la aplicación

Capturas reales obtenidas desde la aplicación en ejecución (sin datos personales ni credenciales):

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/portada-desktop.png" alt="Portada de ANATOMIX en escritorio" width="100%" /><br />
      <sub>Portada pública (1440×900)</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/catalogo-desktop.png" alt="Catálogo anatómico de ANATOMIX en escritorio" width="100%" /><br />
      <sub>Catálogo anatómico (1440×900)</sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/images/portada-mobile.png" alt="Portada de ANATOMIX en móvil 360x800" width="220" /><br />
      <sub>Portada móvil (360×800)</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/images/catalogo-mobile.png" alt="Catálogo de ANATOMIX en móvil 360x800" width="220" /><br />
      <sub>Catálogo móvil (360×800)</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/images/login-mobile.png" alt="Inicio de sesión en móvil 360x800" width="220" /><br />
      <sub>Inicio de sesión móvil (360×800)</sub>
    </td>
  </tr>
</table>

## Funcionalidades

### Módulos operativos
- **Explorador anatómico 3D (`/explorador/ojo`):** visor autenticado del ojo humano con rotación, zoom, desplazamiento, selección de estructuras por malla o lista, modos ensamblado/capas/corte anatómico, aislamiento, transparencia, visor ampliado, ficha contextual y toma rápida de apuntes.
- **Experiencia estudiantil (`/mis-cursos`, `/unirse`, `/cursos/:id`):** inscripción mediante código o enlace, consumo protegido de PDF/imágenes/videos de YouTube, práctica unificada del curso, examen final con temporizador e intentos limitados, cálculo de progreso en servidor y consulta de solo lectura de fichas asignadas publicadas.
- **Mis apuntes (`/apuntes`):** CRUD personal con editor enriquecido, sanitización HTML en servidor, categoría anatómica opcional (`null` equivale a «Sin categoría»), baja lógica y papelera personal (estrictamente privados).
- **Panel docente (`/docente`):** solicitud de acceso con respaldo PNG, gestión de cursos privados paso a paso, vinculación anatómica múltiple, materiales y videos, biblioteca reutilizable de actividades, prácticas, examen final, invitaciones, papelera con retención de 168 horas (D18), restauración a borrador y seguimiento de estudiantes inscritos.
- **Fichas educativas asignadas:** CRUD docente a nombre de estudiantes inscritos (herencia JPA `JOINED` sobre `RecursoEducativo`), separando explícitamente `docenteId` (actor) de `titularUsuarioId` (estudiante), con validación `@ContenidoEducativoValido`, `@Version`, baja lógica, papelera propia, restauración a borrador e historial de auditoría.
- **Panel administrativo (`/admin`):** vista general con datos reales, aprobación/rechazo/corrección de solicitudes docentes con descarga protegida del comprobante, gestión de usuarios, catálogo anatómico e historial de auditoría.
- **Persistencia documental (`POST /api/exploracion/eventos`):** registro técnico en MongoDB (`evento_exploracion`) con 4 índices reales, deduplicación por `eventoId`, lista blanca de metadatos y degradación controlada (`HTTP 503`) sin afectar PostgreSQL ni la sesión.

### Funcionalidades explícitamente aplazadas o pendientes
- **Adaptación móvil funcional (responsive y CRUD móvil):** diseñada en Figma, pero pendiente de implementación y validación completa por restricción de tiempo.
- **Órganos futuros del catálogo:** corazón, oído, sistema respiratorio y sistema óseo («Próximamente»).
- **Contenidos administrativos generales:** actividades globales, videos globales y papelera administrativa («Próximamente»).
- **WebXR y MediaPipe:** WebXR permanece experimental y MediaPipe queda fuera del MVP.

## Tecnologías

| Capa | Tecnologías y versiones verificadas |
|---|---|
| Backend | Java 21 (Temurin 21.0.12), Spring Boot 3.5.16, Spring Security 6.5.11, Spring Data JPA / Hibernate 6.6, Spring Data MongoDB, Bean Validation, Flyway 11.7.2, springdoc OpenAPI 2.8.17, Maven 3.10.2 (Wrapper), JaCoCo 0.8.13 |
| Frontend | React 19.3.1, TypeScript 6.0.3, Vite 8.3.8, Tailwind CSS 4.3.5, React Hook Form 7.92.0, Three.js 0.187.0, React Three Fiber 9.8.2, Drei 10.7.9 |
| Bases de datos e infraestructura | PostgreSQL 17.12 Alpine, MongoDB 8.0, Docker Compose v2, Testcontainers 1.21.4 |

## Arquitectura y estructura

```text
  [ SPA React + R3F (5173) ]
             │  HTTP + Cookie HttpOnly + X-CSRF-TOKEN
             ▼
  [ API Spring Boot 3.5 (8080) ]  ──►  [ Modelo GLB Protegido ]
       │                  │             (ANATOMIX_EYE_MODEL_DIR)
       │ JPA / Flyway     │ Spring Data MongoDB (tolerante a 503)
       ▼                  ▼
  [ PostgreSQL 17 ]  [ MongoDB 8.0 ]
  (127.0.0.1:55432)  (127.0.0.1:57017)
```

```text
ANATOMIX/
├── backend/    API Spring Boot 3, Flyway V1–V15, pruebas Testcontainers y Maven Wrapper
├── frontend/   SPA React + TypeScript + Three.js/R3F y lockfile npm
├── infra/      compose.yaml (PostgreSQL + MongoDB), init-mongo.js y .env.example
├── docs/       Documentación técnica, PDF oficiales, diagramas y capturas
├── design/     Inventario Figma y manifiesto de procedencia 3D
├── AGENTS.md   Reglas permanentes de desarrollo
└── README.md
```

### Diagramas de bases de datos

<table>
  <tr>
    <td align="center" width="54%">
      <img src="docs/images/diagrama-entidad-relacion.png" alt="Diagrama Entidad-Relación resumido de PostgreSQL" width="100%" /><br />
      <sub>Diagrama Entidad-Relación resumido (PostgreSQL 17 · Flyway V1–V15)</sub>
    </td>
    <td align="center" width="46%">
      <img src="docs/images/diagrama-mongodb.png" alt="Esquema documental de evento_exploracion en MongoDB" width="100%" /><br />
      <sub>Colección documental <code>evento_exploracion</code> (MongoDB 8.0)</sub>
    </td>
  </tr>
</table>

## Instalación desde cero

Requisitos previos: **JDK 21**, **Node.js 24+ / npm 11+** y **Docker Desktop / Docker Engine** con Docker Compose v2.

> **Nota sobre carga de variables (`infra/.env`):** `backend/src/main/resources/application.properties` declara `spring.config.import=optional:file:../infra/.env[.properties]`. Por ello, todos los comandos Java deben ejecutarse **desde la carpeta `backend/`** para que Spring Boot lea automáticamente `../infra/.env` (también pueden inyectarse como variables de entorno del sistema).

Comandos exactos en **Windows PowerShell**:

```powershell
# 1. Clonar el repositorio
git clone https://github.com/GreudyInoa/ANATOMIX.git
cd ANATOMIX

# 2. Configurar variables de entorno locales (archivo excluido de Git)
Copy-Item infra\.env.example infra\.env
# Editar infra/.env y asignar claves seguras propias a:
# ANATOMIX_PG_PASSWORD, ANATOMIX_DB_PASSWORD,
# ANATOMIX_MONGO_ROOT_PASSWORD, ANATOMIX_MONGO_APP_PASSWORD
# y ANATOMIX_EYE_MODEL_DIR=<ruta-local-del-paquete-3d-descomprimido>

# 3. Levantar PostgreSQL (127.0.0.1:55432) y MongoDB (127.0.0.1:57017)
docker compose -f infra/compose.yaml up -d --wait

# 4. Descargar y descomprimir el paquete del modelo anatómico 3D (ver sección siguiente)
#    y verificar que ANATOMIX_EYE_MODEL_DIR en infra/.env apunte a esa carpeta.

# 5. Compilar el backend (incluye pruebas con Testcontainers; usar -DskipTests solo si ya se validó)
cd backend
.\mvnw.cmd package -DskipTests

# 6 y 7. Crear la primera cuenta administrativa segura (ejecuta Flyway V1–V15 automáticamente al iniciar contexto)
$env:ANATOMIX_ADMIN_EMAIL="admin@institucion.cl"
$env:ANATOMIX_ADMIN_PASSWORD="<clave-segura-minimo-12-caracteres>"
java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar provisionar-admin
Remove-Item Env:ANATOMIX_ADMIN_EMAIL, Env:ANATOMIX_ADMIN_PASSWORD

# 8. Ejecutar el backend (127.0.0.1:8080; mantiene purga D18 deshabilitada por defecto)
java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar
```

En una segunda terminal PowerShell:

```powershell
# 9. Instalar dependencias del frontend
cd frontend
npm ci

# 10. Ejecutar el frontend (http://localhost:5173)
npm run dev
```

11. Abrir `http://localhost:5173` en el navegador.

## Creación de cuentas

- **Administrador:** no existen cuentas ni contraseñas predeterminadas. El evaluador crea su propia cuenta única mediante `java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar provisionar-admin` (usando `ANATOMIX_ADMIN_EMAIL` y `ANATOMIX_ADMIN_PASSWORD`, mínimo 12 caracteres y máximo 72 bytes UTF-8, retirando ambas variables inmediatamente después). El comando se ejecuta sin abrir puertos HTTP y rechaza cualquier repetición. Para emergencias locales existe `recuperar-admin`, que exige consola interactiva, `ANATOMIX_RECUPERACION_ADMIN_HABILITADA=SI` y confirmación escrita literal (`RECUPERAR <email>`).
- **Estudiante:** se registra directamente en `/registro` y obtiene exclusivamente la capacidad `ESTUDIANTE`.
- **Docente:** se registra como estudiante en `/registro`, inicia sesión, presenta su solicitud con comprobante PNG desde `/docente/solicitud` y recibe aprobación desde `/admin/solicitudes` por el administrador (conservando su misma identidad permanente).

## Distribución del modelo Eye V1

El binario GLB (`15.600.272` bytes) no se aloja en `frontend/public/` ni en Git; el backend lo sirve solo a sesiones autenticadas vía `GET /api/modelos/ojo/manifest` y `GET /api/modelos/ojo/archivo`.

- **Paquete distribuible:** `anatomix-eye-v1-1.1.0-review-pack.zip` (`manifest.json`, `exports/anatomix-eye-v1-1.1.0-review.glb`, `provenance.json`, `ATTRIBUTION_AND_LICENSE.txt`, `SHA256SUMS.txt`).
- **SHA-256 del GLB:** `497227fd63f86b95b5bce8cee63b00e275a5871f064fa161ca1af9c0fad734af`
- **Publicación del Release académico:** la etiqueta designada para la Parte 2 es **`v0.2`**. El propietario publicará manualmente el Release en el repositorio privado y adjuntará el paquete ZIP del modelo anatómico. Ver guía de instalación en [docs/EYE_V1_DISTRIBUTION.md](docs/EYE_V1_DISTRIBUTION.md).

## Pruebas y calidad

Ejecución completa de la suite backend sobre contenedores Testcontainers aislados (`postgres:17.12-alpine` y `mongo:8.0`, sin tocar bases de desarrollo):

```powershell
cd backend
.\mvnw.cmd verify
```

Resultados reales comprobados (29-11-2026):

| Métrica / Validación | Resultado real | Alcance real y aclaración |
|---|---|---|
| Suite backend (`.\mvnw.cmd verify`) | **33/33 aprobadas** (`0` fallos, `0` errores, `0` omitidas) | 10 clases de integración HTTP/JPA/MongoDB |
| Cobertura JaCoCo capa `service` (`cl.anatomix.service.impl`) | **64,73 % líneas** (`3.340/5.160`) · **61,58 % instrucciones** | Meta académica individual ≥ 50 % |
| Build producción frontend (`npm run build`) | `tsc --noEmit` + `vite build` sin errores | Bundle SPA completo |
| Lighthouse móvil (`frontend/dist`, solo pantallas públicas) | **Accesibilidad 100** · **Buenas prácticas 96** | Medido únicamente en `/`, `/catalogo` y `/login`; **no acredita** adaptación móvil funcional |
| Playwright de ancho (emulación, solo pantallas públicas) | **24/24** sin desbordamiento horizontal | Medido únicamente en `/`, `/catalogo`, `/login` y `/registro`; **no acredita** CRUD móvil ni adaptación móvil funcional |
| Indisponibilidad MongoDB (`HTTP 503`) | Respuesta `503` controlada + reconexión automática | `FichasYMongoEva2Tests` |
| Rollback transaccional y purga D18 aislada | `0` filas parciales tras fallo; D18 preserva compartidos y auditoría | `RollbackYPurgaD18Eva2Tests` |

## Documentación

- [Requisitos y trazabilidad](docs/REQUIREMENTS.md)
- [Arquitectura del sistema](docs/ARCHITECTURE.md)
- [Modelo de datos físico y MongoDB](docs/ER_PHYSICAL.md)
- [Contratos API REST](docs/API_CONTRACTS.md)
- [Decisiones técnicas y matriz de 4 SGBD](docs/DECISIONS.md)
- [Referencia Figma](docs/FIGMA_REFERENCE.md)
- [Distribución del modelo 3D Eye V1](docs/EYE_V1_DISTRIBUTION.md)
- [Bitácora de uso de IA](docs/AI_LOG.md)
- [Estado del proyecto](docs/PROJECT_STATUS.md)

## Licencias y atribuciones

- **Código fuente ANATOMIX:** todos los derechos reservados al autor dentro del contexto académico privado (sin licencia pública asignada).
- **Modelo anatómico 3D (`ANATOMIX Eye V1 1.1.0-review`):** derivado del activo base *Human Reference Atlas (HRA) 3D Reference Object Library — eye-female-right v1.3* (HuBMAP Consortium / Visible Human Dataset, National Library of Medicine) bajo licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), complementado con geometrías y texturas PBR propias. Vista previa educativa; no validado clínicamente.

## Autor

**Greudy Inoa** — Proyecto académico individual de Desarrollo de Software Web II (Ingeniería en Informática).
