<div align="center">
  <img src="frontend/src/assets/portada/isotipo-anatomix.svg" alt="Logo oficial de ANATOMIX" width="88" />
  <h1>ANATOMIX</h1>
  <p><strong>Una forma más visual de aprender anatomía.</strong></p>
  <p>
    Plataforma web educativa para explorar el cuerpo humano en 3D, estudiar con materiales guiados y reforzar el aprendizaje mediante cursos, prácticas y apuntes.
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-0E7490?style=for-the-badge&logo=react&logoColor=22D3EE" alt="React" />
    <img src="https://img.shields.io/badge/TypeScript-6-1E3A8A?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4-0891B2?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Java-21-312E81?style=for-the-badge&logo=openjdk&logoColor=white" alt="Java 21" />
    <img src="https://img.shields.io/badge/Spring_Boot-3.5-4C1D95?style=for-the-badge&logo=springboot&logoColor=A78BFA" alt="Spring Boot" />
  </p>
  <p>
    <img src="https://img.shields.io/badge/PostgreSQL-17-1E1B4B?style=for-the-badge&logo=postgresql&logoColor=38BDF8" alt="PostgreSQL" />
    <img src="https://img.shields.io/badge/MongoDB-8-115E59?style=for-the-badge&logo=mongodb&logoColor=5EEAD4" alt="MongoDB" />
    <img src="https://img.shields.io/badge/Three.js_%26_R3F-3D-5B21B6?style=for-the-badge&logo=threedotjs&logoColor=white" alt="Three.js y React Three Fiber" />
    <img src="https://img.shields.io/badge/Docker-Compose-0E7490?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
    <img src="https://img.shields.io/badge/Blender-Modelo_3D-6D28D9?style=for-the-badge&logo=blender&logoColor=white" alt="Blender" />
  </p>

  <p>
    <a href="#-sobre-anatomix">Sobre ANATOMIX</a> ·
    <a href="#-funcionalidades-principales">Funcionalidades</a> ·
    <a href="#-cómo-funciona-anatomix">Diagramas</a> ·
    <a href="#-tecnologías-utilizadas">Tecnologías</a> ·
    <a href="#-cómo-ejecutar-anatomix">Cómo ejecutarlo</a> ·
    <a href="#-pruebas-y-calidad">Pruebas</a> ·
    <a href="#-autor">Autor</a>
  </p>
</div>

---

## 🧠 Sobre ANATOMIX

Desarrollé ANATOMIX con la idea de enseñar anatomía de una forma más visual e interactiva. Quería crear un espacio donde los estudiantes pudieran explorar los órganos del cuerpo humano, conocer sus partes y reforzar lo aprendido mediante actividades.

Por ahora, el proyecto se concentra en el **ojo humano**, pero está preparado para incorporar otros órganos más adelante.

Es un proyecto académico individual de **Ingeniería en Informática**, desarrollado para la asignatura *Desarrollo de Software Web II* en el **IPSS**.

---

## ✨ Funcionalidades principales

### 🎓 Estudiante
- Explorar el ojo humano en 3D (rotar, aplicar corte anatómico, separar capas, ajustar transparencias, aislar estructuras y restaurar la vista).
- Consultar información anatómica detallada de cada parte del órgano.
- Unirse a cursos privados mediante códigos de invitación.
- Revisar materiales de estudio, videos educativos y fichas de refuerzo asignadas.
- Realizar prácticas para repasar a su ritmo y rendir exámenes con resultados guardados.
- Crear, organizar y editar apuntes personales.

### 👩‍🏫 Docente
- Crear y administrar cursos privados, definiendo su duración y contenido.
- Invitar estudiantes mediante códigos y gestionar inscripciones.
- Crear y reutilizar actividades educativas desde su biblioteca personal.
- Preparar materiales de apoyo y videos vinculados al modelo anatómico.
- Organizar prácticas, exámenes finales y fichas de refuerzo.
- Consultar el progreso académico de sus estudiantes y gestionar ampliaciones de plazo.

### 🛡️ Administrador
- Gestionar las cuentas y roles de los usuarios.
- Revisar y resolver solicitudes de acreditación docente.
- Administrar actividades y videos educativos de la plataforma.
- Gestionar el catálogo anatómico y sus fichas educativas.
- Consultar el historial de operaciones registradas en el sistema.

### 📱 Versión móvil
La interfaz se adapta a distintos tamaños de pantalla —escritorio, tablet y teléfono— para que tanto estudiantes como docentes puedan revisar cursos, estudiar materiales y usar las funciones principales con comodidad desde cualquier dispositivo.

> **Alcance actual:** el ojo humano es el primer órgano interactivo disponible (el resto del catálogo aparece como *Próximamente*). Las actividades autónomas fuera de curso quedan reservadas para una etapa futura y la compatibilidad con realidad virtual (WebXR) se mantiene experimental.

---

## 🗺️ Cómo funciona ANATOMIX

### Experiencia de aprendizaje

Este recorrido muestra una forma habitual de estudiar dentro de la plataforma. Practicar sirve para repasar y recibir retroalimentación, pero no es un requisito obligatorio para rendir el examen del curso.

```mermaid
flowchart LR
  A["👤 Estudiante"] --> B["👁️ Explorar anatomía en 3D"]
  B --> C["🎓 Acceder al curso"]
  C --> D["📚 Estudiar materiales"]
  D -.->|"Opcional, a su ritmo"| E["🧩 Practicar"]
  D --> F["📝 Rendir examen"]
  E -.-> F
  E --> G["📊 Revisar resultados"]
  F --> G

  style A fill:#1e1b4b,stroke:#8b5cf6,stroke-width:2px,color:#f8fafc
  style B fill:#312e81,stroke:#22d3ee,stroke-width:2px,color:#f8fafc
  style C fill:#4c1d95,stroke:#a78bfa,stroke-width:2px,color:#f8fafc
  style D fill:#1e3a5f,stroke:#38bdf8,stroke-width:2px,color:#f8fafc
  style E fill:#5b21b6,stroke:#c4b5fd,stroke-width:2px,color:#f8fafc
  style F fill:#0e7490,stroke:#67e8f9,stroke-width:2px,color:#f8fafc
  style G fill:#1e1b4b,stroke:#22d3ee,stroke-width:2px,color:#f8fafc
```

### Organización de ANATOMIX

La aplicación separa la interfaz web y el visor 3D del servidor principal, que se encarga de las reglas de negocio, los permisos y la comunicación con ambas bases de datos.

```mermaid
flowchart LR
  subgraph Web["Aplicación web"]
    UI["🖥️ Interfaz React"]
    V3D["👁️ Explorador 3D"]
    UI <--> V3D
  end

  API["⚙️ Servidor Spring Boot"]
  PG[("🐘 PostgreSQL<br/>Datos principales")]
  MG[("🍃 MongoDB<br/>Eventos de exploración")]

  UI <-->|"Sesión y datos"| API
  V3D -.->|"Modelo 3D y registro"| API
  API <--> PG
  API <--> MG

  style Web fill:#1e1b4b,stroke:#7c3aed,stroke-width:2px,color:#f8fafc
  style UI fill:#312e81,stroke:#a78bfa,stroke-width:2px,color:#f8fafc
  style V3D fill:#0e7490,stroke:#22d3ee,stroke-width:2px,color:#f8fafc
  style API fill:#4c1d95,stroke:#c4b5fd,stroke-width:2px,color:#f8fafc
  style PG fill:#1e3a5f,stroke:#38bdf8,stroke-width:2px,color:#f8fafc
  style MG fill:#115e59,stroke:#2dd4bf,stroke-width:2px,color:#f8fafc
```

### Organización de los datos

Para guardar la información utilicé **PostgreSQL** en todo lo relacionado con cuentas, cursos, actividades, evaluaciones y apuntes, y dejé **MongoDB** como almacenamiento separado para registrar los eventos de exploración del visor 3D sin afectar el resto de la aplicación.

```mermaid
flowchart TB
  subgraph PG["🐘 PostgreSQL · Datos académicos"]
    U["Usuarios"]
    C["Cursos"]
    I["Inscripciones"]
    A["Actividades"]
    E["Evaluaciones"]
    M["Materiales"]
    AP["Apuntes personales"]

    U -->|"crea o participa"| C
    U -->|"se inscribe"| I
    C -->|"agrupa"| I
    C -->|"incluye"| M
    C -->|"asigna"| A
    A -->|"se responden en"| E
    U -->|"escribe"| AP
  end

  subgraph MG["🍃 MongoDB · Almacenamiento separado"]
    EV["Eventos de exploración 3D"]
  end

  U -.->|"interacciones en el visor"| EV

  style PG fill:#1e1b4b,stroke:#7c3aed,stroke-width:2px,color:#f8fafc
  style MG fill:#115e59,stroke:#22d3ee,stroke-width:2px,color:#f8fafc
  style U fill:#4c1d95,stroke:#c4b5fd,stroke-width:1.5px,color:#f8fafc
  style C fill:#312e81,stroke:#a78bfa,stroke-width:1.5px,color:#f8fafc
  style I fill:#312e81,stroke:#a78bfa,stroke-width:1.5px,color:#f8fafc
  style A fill:#312e81,stroke:#a78bfa,stroke-width:1.5px,color:#f8fafc
  style E fill:#0e7490,stroke:#67e8f9,stroke-width:1.5px,color:#f8fafc
  style M fill:#312e81,stroke:#a78bfa,stroke-width:1.5px,color:#f8fafc
  style AP fill:#5b21b6,stroke:#c4b5fd,stroke-width:1.5px,color:#f8fafc
  style EV fill:#0f766e,stroke:#5eead4,stroke-width:1.5px,color:#f8fafc
```

*Este esquema es un resumen conceptual de las relaciones principales y no representa el modelo físico completo de la base de datos.*

---

## 🛠️ Tecnologías utilizadas

Elegí estas herramientas porque me permitieron combinar una interfaz clara, un visor 3D interactivo en el navegador y una base segura para la información académica:

| Tecnología | Finalidad en ANATOMIX |
|---|---|
| **React** | Construcción de la interfaz web interactiva para todos los perfiles. |
| **TypeScript** | Mayor seguridad al manejar formularios, estados y datos entre vistas. |
| **Tailwind CSS** | Diseño visual consistente y adaptación rápida a escritorio, tablet y móvil. |
| **Java 21** | Lenguaje principal del servidor y la lógica de negocio. |
| **Spring Boot** | Manejo de sesiones, permisos por rol, validaciones y acceso a los datos. |
| **PostgreSQL** | Base de datos relacional para usuarios, cursos, evaluaciones, materiales y apuntes. |
| **MongoDB** | Base de datos documental independiente para los eventos de exploración 3D. |
| **Three.js** | Motor gráfico encargado de renderizar el modelo del ojo humano en el navegador. |
| **React Three Fiber** | Integración de la escena 3D con los controles e información educativa de React. |
| **Docker** | Empaquetado de todos los servicios para instalar y ejecutar el proyecto fácilmente. |
| **Blender** | Preparación, separación de mallas y ajustes visuales del modelo anatómico del ojo. |

---

## 🚀 ¿Cómo ejecutar ANATOMIX?

La forma más sencilla de probar la aplicación es mediante **Docker**, ya que levanta la interfaz web, el servidor y ambas bases de datos sin necesidad de instalar Java ni Node.js en el equipo.

### Requisitos previos
- **Docker Desktop** (Windows o macOS) o **Docker Engine + Docker Compose v2** (Linux).
- *(Opcional, solo para ejecutar pruebas directamente fuera de Docker)* **JDK 21** y **Node.js 24+**.

### 1. Clonar el repositorio

```bash
git clone https://github.com/GreudyInoa/ANATOMIX.git
cd ANATOMIX
```

### 2. Configuración inicial y variables de entorno

El repositorio no incluye contraseñas privadas. Para configurar el entorno de demostración, crea el archivo local `infra/.env.app.demo` (ignorado por Git) a partir de su plantilla:

```bash
# Linux / macOS
cp infra/.env.app.demo.example infra/.env.app.demo
```

```powershell
# Windows (PowerShell)
Copy-Item infra\.env.app.demo.example infra\.env.app.demo
```

Abre `infra/.env.app.demo` y completa cuatro contraseñas locales propias (sin espacios ni caracteres reservados de URL):

- `ANATOMIX_DEMO_PG_PASSWORD`
- `ANATOMIX_DEMO_DB_PASSWORD`
- `ANATOMIX_DEMO_MONGO_ROOT_PASSWORD`
- `ANATOMIX_DEMO_MONGO_APP_PASSWORD`

### 3. Iniciar ANATOMIX con Docker

```bash
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml up -d --build --wait
```

Este comando construye la aplicación, crea las tablas automáticamente y deja los servicios listos en segundo plano.

### 4. Inicializar una instalación nueva (solo la primera vez)

En una instalación nueva, los datos y usuarios de demostración se cargan con un comando explícito donde defines la contraseña temporal de prueba (mínimo 12 caracteres):

```bash
# Linux / macOS
ANATOMIX_DEMO_SEED_HABILITADA=SI \
ANATOMIX_DEMO_PASSWORD_COMUN='<tu-clave-demo-minimo-12-caracteres>' \
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml --profile init run --rm \
  -e ANATOMIX_DEMO_SEED_HABILITADA -e ANATOMIX_DEMO_PASSWORD_COMUN demo-init
```

```powershell
# Windows (PowerShell)
$env:ANATOMIX_DEMO_SEED_HABILITADA="SI"
$env:ANATOMIX_DEMO_PASSWORD_COMUN="<tu-clave-demo-minimo-12-caracteres>"
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml --profile init run --rm -e ANATOMIX_DEMO_SEED_HABILITADA -e ANATOMIX_DEMO_PASSWORD_COMUN demo-init
Remove-Item Env:ANATOMIX_DEMO_SEED_HABILITADA, Env:ANATOMIX_DEMO_PASSWORD_COMUN
```

> **Si prefieres usar el entorno sin datos de ejemplo:** copia `infra/.env.app.example` a `infra/.env.app`, completa sus claves y levanta `infra/compose.app.yaml` (disponible en `http://localhost:8088`). Luego puedes crear la primera cuenta administradora con `docker compose --env-file infra/.env.app -f infra/compose.app.yaml run --rm -e ANATOMIX_ADMIN_EMAIL -e ANATOMIX_ADMIN_PASSWORD backend provisionar-admin`.

### 5. Acceder a la aplicación

Abre en tu navegador:

- **Aplicación principal:** `http://localhost:8090`
- **Inicio de sesión:** `http://localhost:8090/login`

#### Cuentas de demostración disponibles tras inicializar

Todas las cuentas de prueba utilizan la contraseña que indicaste en el paso 4:

| Perfil | Correo | Acceso sugerido |
|---|---|---|
| **Administrador** | `admin.demo@demo.anatomix.cl` | Panel administrativo (`/admin`) |
| **Docente aprobado** | `docente.demo@demo.anatomix.cl` | Pestaña **Docente** (`/docente`) |
| **Estudiante inscrito** | `estudiante1.demo@demo.anatomix.cl` | Pestaña **Estudiante / público** (`/explorador/ojo`, `/mis-cursos`, `/apuntes`) |
| **Estudiante secundario** | `estudiante2.demo@demo.anatomix.cl` | Pestaña **Estudiante / público** (útil para probar inscripciones y permisos) |
| **Solicitante docente** | `solicitante.demo@demo.anatomix.cl` | Pestaña **Docente** (solicitud pendiente de revisión) |

### 6. Reiniciar o detener los servicios sin perder datos

Una vez realizada la instalación inicial, no necesitas volver a ejecutar `demo-init` ni reconstruir cada vez. Usa estos comandos en el uso diario:

```bash
# Detener los servicios conservando toda la información guardada
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml stop

# Volver a iniciar sin reconstruir ni modificar los datos existentes
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml up -d --wait

# Revisar el estado de los contenedores
docker compose --env-file infra/.env.app.demo -f infra/compose.app.demo.yaml ps
```

*Evita usar `down -v` si deseas conservar los usuarios, cursos, evaluaciones y archivos que hayas creado.*

---

## 🧪 Pruebas y calidad

Durante el cierre del proyecto revisé el funcionamiento de las vistas principales, los permisos por rol, la persistencia en PostgreSQL y MongoDB y la adaptación a pantallas móviles.

- En la última validación integral del proyecto se aprobaron **352 pruebas automatizadas** (`115` en el backend y `237` en el frontend).
- Tras los ajustes visuales y la limpieza final del repositorio, ejecuté además comprobaciones dirigidas sobre las vistas intervenidas (`9` pruebas focalizadas en el frontend), junto con compilación Java, lint, verificación de tipos y build de producción.

Si deseas ejecutar las pruebas en tu equipo (las del backend requieren Docker activo para levantar bases de datos temporales sin tocar tus datos locales):

```bash
# Backend (en Windows usar .\mvnw.cmd verify)
cd backend
./mvnw verify

# Frontend
cd frontend
npm run lint
npm run typecheck
npm test
npm run build
```

---

## 📄 Licencias y atribuciones

El detalle de licencias de terceros, hashes de verificación y procedencia de los activos se encuentra consolidado en [LICENCIAS_Y_ATRIBUCIONES.md](LICENCIAS_Y_ATRIBUCIONES.md):

- **Modelo 3D del ojo humano (`assets/models/eye-v1/`):** derivado del *Human Reference Atlas (HRA) 3D Reference Object Library* (`eye-female-right` v1.3, HuBMAP Consortium / NLM) bajo licencia **CC BY 4.0**, con modificaciones y texturas propias para uso educativo (no validado para uso clínico). Aviso completo en [ATTRIBUTION_AND_LICENSE.txt](assets/models/eye-v1/ATTRIBUTION_AND_LICENSE.txt).
- **Contenido educativo anatómico:** adaptaciones basadas en Wikipedia (**CC BY-SA 4.0**) y referencias de MedlinePlus con sus fuentes registradas.
- **Tipografía:** Inter bajo licencia **SIL Open Font License 1.1** ([LICENSE-Inter.txt](frontend/src/assets/fonts/LICENSE-Inter.txt)).
- **Activos gráficos SVG e ilustraciones:** ilustraciones y los 36 archivos SVG activos de la interfaz creados para ANATOMIX por el propietario con ayuda de ChatGPT e incorporados al prototipo en Figma, con declaración de procedencia y autorización para esta entrega académica registrada en [LICENCIAS_Y_ATRIBUCIONES.md](LICENCIAS_Y_ATRIBUCIONES.md).

---

## 👤 Autor

Desarrollado por **Greudy Inoa**.<br />
**Ingeniería en Informática** · *Desarrollo de Software Web II* · **IPSS**.<br />
Proyecto académico individual.

GitHub: [https://github.com/GreudyInoa](https://github.com/GreudyInoa)
