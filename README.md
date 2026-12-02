<div align="center">
  <img src="frontend/src/assets/portada/isotipo-anatomix.svg" alt="Logo oficial de ANATOMIX" width="80" />
  <h1>ANATOMIX</h1>
  <p><strong>Plataforma educativa de anatomía humana en 3D</strong></p>
  <p>Proyecto académico individual — Desarrollo de Software Web II (Ingeniería en Informática)</p>
  <p>
    <img src="https://img.shields.io/badge/Java-21-007396?style=flat-square" alt="Java 21" />
    <img src="https://img.shields.io/badge/Spring%20Boot-3.5-6DB33F?style=flat-square" alt="Spring Boot 3.5" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square" alt="TypeScript 6" />
    <img src="https://img.shields.io/badge/Three.js-R3F-000000?style=flat-square" alt="Three.js y React Three Fiber" />
    <img src="https://img.shields.io/badge/PostgreSQL-17-4169E1?style=flat-square" alt="PostgreSQL 17" />
    <img src="https://img.shields.io/badge/MongoDB-8.0-47A248?style=flat-square" alt="MongoDB 8.0" />
  </p>
</div>

## Sobre ANATOMIX

ANATOMIX es una plataforma web educativa diseñada para apoyar el aprendizaje de anatomía humana en estudiantes de **1.º medio en Chile**. Combina un explorador anatómico interactivo en 3D con cursos privados, materiales multimedia, prácticas guiadas, exámenes finales, apuntes personales y fichas educativas asignadas por docentes.

Esta primera entrega está enfocada íntegramente en la unidad del **ojo humano** y prioriza la experiencia funcional de escritorio.

## Capturas de la aplicación

<p align="center">
  <img src="docs/images/portada-desktop.png" alt="Portada principal de ANATOMIX" width="100%" />
  <br />
  <sub>Portada principal</sub>
</p>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/catalogo-desktop.png" alt="Catálogo anatómico de ANATOMIX" width="100%" /><br />
      <sub>Catálogo anatómico</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/explorador-desktop.png" alt="Explorador anatómico 3D del ojo humano" width="100%" /><br />
      <sub>Explorador 3D del ojo humano</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/mis-cursos-desktop.png" alt="Vista Mis cursos privados" width="100%" /><br />
      <sub>Mis cursos privados</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/mis-apuntes-desktop.png" alt="Vista Mis apuntes personales" width="100%" /><br />
      <sub>Mis apuntes personales</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/panel-docente-desktop.png" alt="Vista general del panel docente" width="100%" /><br />
      <sub>Vista general docente</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/panel-admin-desktop.png" alt="Vista general del panel administrativo" width="100%" /><br />
      <sub>Vista general administrativa</sub>
    </td>
  </tr>
</table>

## Diseño y prototipado en Figma

- **Prototipo oficial:** [ANATOMIX · Prototipo UX/UI V1 · Desktop y Móvil](https://www.figma.com/design/L97lgJecBmppXw7ThA23RX/ANATOMIX-%C2%B7-Prototipo-UX-UI-V1-%C2%B7-Desktop---M%C3%B3vil?node-id=3-2&t=dg39LhaA68KPAAmR-1)

El prototipo incluye maquetas tanto de escritorio como móviles. Las pantallas móviles fueron diseñadas en Figma, pero su implementación funcional quedó pendiente para una iteración posterior.

## Funcionalidades principales

| Perfil | Capacidades principales |
|---|---|
| **Visitante** | Consulta de portada pública, catálogo anatómico y registro de cuenta estudiantil. |
| **Estudiante** | Exploración 3D interactiva del ojo humano (rotación, zoom, capas, corte anatómico, aislamiento y transparencia), inscripción a cursos privados por código o enlace, consulta de materiales y videos, práctica integrada, examen final con temporizador, apuntes personales privados con papelera y lectura de fichas asignadas por su docente. |
| **Docente** | Solicitud de acceso docente con respaldo, creación y gestión completa de cursos privados, biblioteca de actividades reutilizables, configuración de prácticas y examen final, invitaciones, papelera de cursos con restauración, seguimiento de estudiantes y gestión completa de fichas educativas asignadas con historial de cambios. |
| **Administrador** | Revisión, aprobación o rechazo de solicitudes docentes, consulta de usuarios, revisión del catálogo anatómico y seguimiento de auditoría operativa. |

La plataforma registra además eventos técnicos de exploración 3D en MongoDB de forma desacoplada, manteniendo la operación normal de la aplicación y de PostgreSQL incluso si el servicio documental no se encuentra disponible.

## Tecnologías

- **Backend:** Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA, Spring Data MongoDB y Flyway.
- **Frontend:** React 19, TypeScript, Tailwind CSS, Three.js y React Three Fiber.
- **Bases de datos e infraestructura:** PostgreSQL 17, MongoDB 8.0 y Docker Compose.

## Estructura del repositorio

```text
ANATOMIX/
├── assets/     Modelo anatómico 3D protegido (Eye V1, manifiesto, procedencia y licencias)
├── backend/    API REST en Spring Boot, migraciones Flyway, pruebas automatizadas y Maven Wrapper
├── frontend/   Aplicación web en React, TypeScript y visor 3D
├── infra/      Docker Compose (PostgreSQL y MongoDB), script de inicialización y variables de ejemplo
├── docs/       Documentación académica, diagramas de bases de datos y capturas
├── design/     Referencias del prototipo y procedencia de activos 3D
└── README.md
```

## Instalación y ejecución

### Requisitos previos

- JDK 21.
- Node.js 24+ y npm 11+.
- Docker Desktop (o Docker Engine con Docker Compose v2).

### 1. Clonar el repositorio

```powershell
git clone https://github.com/GreudyInoa/ANATOMIX.git
cd ANATOMIX
```

### 2. Configurar las variables de entorno

Copia el archivo de ejemplo a `infra/.env` (excluido de Git) y asigna contraseñas seguras propias para PostgreSQL y MongoDB:

```powershell
Copy-Item infra\.env.example infra\.env
```

Docker Compose lee `infra/.env` automáticamente al estar en la misma carpeta que `infra/compose.yaml`, y el backend de Spring Boot lo importa desde `../infra/.env` cuando se ejecuta dentro de `backend/`. El modelo 3D ya viene incluido en `assets/models/eye-v1/` (protegido por autenticación en el backend; `ANATOMIX_EYE_MODEL_DIR` solo es necesario si deseas usar otra ruta).

### 3. Levantar PostgreSQL y MongoDB

Desde la raíz del repositorio, inicia ambos servicios y espera a que pasen sus comprobaciones de salud:

```powershell
docker compose -f infra/compose.yaml up -d --wait
```

PostgreSQL quedará disponible en `127.0.0.1:55432` y MongoDB en `127.0.0.1:57017` (inicializado con usuario de aplicación de privilegio mínimo e índices creados).

### 4. Compilar y ejecutar el backend

Desde la carpeta `backend/`, compila el proyecto e inicia el servidor (las migraciones Flyway se aplican automáticamente al arrancar y el backend carga automáticamente el modelo 3D desde `assets/models/eye-v1/`):

```powershell
cd backend
.\mvnw.cmd package -DskipTests
java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar
```

La API quedará operativa en `http://127.0.0.1:8080`.

### 5. Ejecutar el frontend

En una segunda terminal, instala las dependencias e inicia la interfaz web:

```powershell
cd frontend
npm ci
npm run dev
```

### 6. Acceder a la aplicación

Abre `http://localhost:5173` en tu navegador.

## Creación de cuentas

ANATOMIX no incluye cuentas ni contraseñas administrativas predeterminadas.

- **Administrador:** crea la primera cuenta administrativa desde `backend/` con el comando seguro de un solo uso `provisionar-admin`, definiendo las credenciales temporalmente en la terminal y eliminándolas al finalizar (contraseña mínima de 12 caracteres):

```powershell
cd backend
$env:ANATOMIX_ADMIN_EMAIL="admin@institucion.cl"
$env:ANATOMIX_ADMIN_PASSWORD="<clave-segura-minimo-12-caracteres>"
java -jar target/anatomix-backend-0.0.1-SNAPSHOT.jar provisionar-admin
Remove-Item Env:ANATOMIX_ADMIN_EMAIL, Env:ANATOMIX_ADMIN_PASSWORD
```

- **Estudiante:** se registra directamente desde `/registro` en la interfaz web.
- **Docente:** se registra como estudiante, envía su solicitud desde el panel docente y espera la aprobación del administrador para habilitar sus herramientas docentes sobre la misma cuenta.

Para emergencias de acceso administrativo local existe además el comando interactivo auditado `recuperar-admin`.

## Documentación OpenAPI y Swagger UI

La especificación OpenAPI 3.1 y la interfaz interactiva Swagger UI están disponibles para desarrollo y demostración académica, **restringidas estrictamente al rol `ADMIN`** y **deshabilitadas por defecto en producción** (`application-prod.properties`).

- **Swagger UI (vía frontend en desarrollo):** `http://localhost:5173/swagger-ui/index.html` (o `/swagger-ui.html`)
- **Swagger UI (directo al backend):** `http://127.0.0.1:8080/swagger-ui/index.html`
- **Documento OpenAPI JSON:** `/v3/api-docs`

### Uso seguro con sesión y CSRF

1. Inicia sesión en `http://localhost:5173/iniciar-sesion` con una cuenta con autoridad `ADMIN`. El navegador guarda la cookie HttpOnly `JSESSIONID` y la envía automáticamente en peticiones al mismo origen.
2. Abre `http://localhost:5173/swagger-ui/index.html`.
3. Las consultas `GET` autorizadas se ejecutan directamente con **Execute** sin copiar cookies ni credenciales.
4. Para probar operaciones de escritura (`POST`, `PUT`, `PATCH`, `DELETE`): ejecuta `GET /api/auth/csrf` dentro de Swagger UI, copia únicamente el campo `token`, abre **Authorize** e ingrésalo en `csrf (X-CSRF-TOKEN)` (se mantiene solo en memoria; no se persiste en `localStorage`). Renueva el token tras cualquier `login` o `logout`.

### Activar o desactivar la documentación

Controlada explícitamente mediante variables de entorno:

- `ANATOMIX_OPENAPI_ENABLED` (`true` en desarrollo, `false` en perfil `prod`)
- `ANATOMIX_SWAGGER_UI_ENABLED` (`true` en desarrollo, `false` en perfil `prod`)

## Resultados de pruebas

Las pruebas automatizadas del backend se ejecutan sobre contenedores aislados con `.\mvnw.cmd verify` desde `backend/` sin alterar bases de datos locales:

| Indicador | Resultado verificado |
|---|---|
| Pruebas automatizadas backend (`mvnw verify`) | **45 / 45 aprobadas** |
| Cobertura JaCoCo de líneas en servicios | **66,27 %** (mínimo exigido: 50 %) |
| Cobertura JaCoCo de instrucciones en servicios | **63,30 %** (mínimo exigido: 50 %) |

Las comprobaciones técnicas adicionales, diagramas de bases de datos (`docs/images/`), contratos y bitácora de IA se conservan en la carpeta `docs/`.

## Alcance actual

ANATOMIX es una primera versión académica centrada en el ojo humano y la experiencia de escritorio. La adaptación móvil, los demás órganos, los contenidos generales aplazados y WebXR quedan para futuras iteraciones.
