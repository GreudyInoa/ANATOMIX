# Distribución reproducible del modelo anatómico ANATOMIX Eye V1

## Estado del activo y decisión de distribución

El modelo anatómico activo de ANATOMIX es **`ANATOMIX Eye V1 1.1.0-review`** (16 mallas anatómicas seleccionables + pupila representada como abertura, 17 estructuras educativas).

- **Motivo por el que no reside en Git ni en `frontend/public/`:**
  1. El archivo binario pesa `15.600.272` bytes (~14,9 MiB), por lo que versionarlo en Git engrosaría innecesariamente el historial del repositorio.
  2. El requisito de seguridad prohíbe publicar el GLB en carpetas estáticas públicas del frontend; debe servirse exclusivamente a través de `GET /api/modelos/ojo/manifest` y `GET /api/modelos/ojo/archivo` con sesión autenticada y `Cache-Control: no-store`.
- **Solución recomendada:** distribuir el modelo como un **paquete independiente** (`anatomix-eye-v1-1.1.0-review-pack.zip`, adjunto en la entrega académica o como *GitHub Release asset* privado) con verificación criptográfica `SHA-256`.

## Licencias y atribuciones verificadas

- **Fuente base:** Human Reference Atlas (HRA) 3D Reference Object Library — `eye-female-right` v1.3 (`3d-vh-f-eye-r.glb`, SHA-256 `d7929a4abbda66813af99761c9c328826248188294f69c2e22b29704f9beabfa`), HuBMAP Consortium / Visible Human Dataset (National Library of Medicine).
- **Licencia de la fuente base:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — permite adaptación y redistribución con atribución explícita e indicación de cambios.
- **Derivado ANATOMIX Eye V1 `1.1.0-review`:** construido a partir de HRA v1.3 (`CC BY 4.0`) más geometrías y texturas PBR procedimentales creadas específicamente para ANATOMIX (sin incorporar mallas bajo `CC BY-SA 2.1 Japan`). Se distribuye conservando la atribución a HRA/HuBMAP bajo `CC BY 4.0`.
- **Advertencia académica:** el modelo ha pasado `glTF Validator` con `0` errores técnicos, pero constituye una vista previa educativa en revisión y **no** cuenta con validación anatómica clínica formal.

## Contenido exacto del paquete distribuible

```text
anatomix-eye-v1-1.1.0-review-pack/
├── manifest.json                                  (14.639 bytes)
├── exports/
│   └── anatomix-eye-v1-1.1.0-review.glb           (15.600.272 bytes)
├── ATTRIBUTION_AND_LICENSE.txt
├── provenance.json
└── SHA256SUMS.txt
```

### Suma de verificación oficial

| Archivo | Tamaño (bytes) | SHA-256 |
|---|---|---|
| `exports/anatomix-eye-v1-1.1.0-review.glb` | `15600272` | `497227fd63f86b95b5bce8cee63b00e275a5871f064fa161ca1af9c0fad734af` |

## Instalación paso a paso para el evaluador

1. Descomprimir `anatomix-eye-v1-1.1.0-review-pack.zip` en una carpeta local fuera de `frontend/public/` (por ejemplo `C:\anatomix-modelo-ojo` o `~/anatomix-modelo-ojo`).
2. Comprobar la integridad del GLB:
   ```powershell
   Get-FileHash C:\anatomix-modelo-ojo\exports\anatomix-eye-v1-1.1.0-review.glb -Algorithm SHA256
   ```
   En Linux/macOS:
   ```bash
   sha256sum ~/anatomix-modelo-ojo/exports/anatomix-eye-v1-1.1.0-review.glb
   ```
3. Configurar la ruta en `infra/.env` (sin depender de rutas del equipo del autor):
   ```dotenv
   ANATOMIX_EYE_MODEL_DIR=C:/anatomix-modelo-ojo
   ```
4. Iniciar el backend Spring Boot; al abrir `/explorador/ojo` con una sesión autenticada, el backend leerá `manifest.json` y entregará el binario de forma protegida.
