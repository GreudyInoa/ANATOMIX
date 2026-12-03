# Distribución integrada del modelo anatómico ANATOMIX Eye V1

## Ubicación y seguridad

El modelo anatómico activo **`ANATOMIX Eye V1 1.1.0-review`** (16 mallas seleccionables + pupila como abertura, 17 estructuras educativas) se incluye directamente dentro del repositorio en `assets/models/eye-v1/` para permitir una instalación autónoma sin descargas externas adicionales.

- **Protección de acceso:** el GLB permanece fuera de `frontend/public/` y se entrega únicamente a sesiones autenticadas mediante `GET /api/modelos/ojo/manifest` y `GET /api/modelos/ojo/archivo` con `Cache-Control: no-store`.
- **Resolución automática en backend:** `anatomix.modelo.ojo.directorio` apunta por defecto a `../assets/models/eye-v1` (y detecta automáticamente `assets/models/eye-v1` si se ejecuta desde la raíz). Puede sobrescribirse opcionalmente con la variable de entorno `ANATOMIX_EYE_MODEL_DIR`.

## Contenido incluido en `assets/models/eye-v1/`

```text
assets/models/eye-v1/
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
| `manifest.json` | `14639` | `f8217057e48d8904fb47ad7fcbbdfdef3fb0159efb681af6123557edde05bb96` |

## Licencias y atribuciones

- **Fuente base:** Human Reference Atlas (HRA) 3D Reference Object Library — `eye-female-right` v1.3 (`3d-vh-f-eye-r.glb`, SHA-256 `d7929a4abbda66813af99761c9c328826248188294f69c2e22b29704f9beabfa`), HuBMAP Consortium / Visible Human Dataset (National Library of Medicine), bajo licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Derivado ANATOMIX Eye V1 `1.1.0-review`:** adaptado a partir de HRA v1.3 (`CC BY 4.0`) más geometrías y texturas PBR propias (sin incorporar mallas bajo `CC BY-SA 2.1 Japan`). Se conserva la atribución en `ATTRIBUTION_AND_LICENSE.txt` y `provenance.json`.
- **Nota sobre `provenance.json`:** `assets/models/eye-v1/provenance.json` se conserva intacto como registro histórico de procedencia y licencias de los candidatos evaluados el `2026-11-25` (incluyendo los hashes SHA-256 originales de HRA v1.3 y OrganUI). Sus notas de distribución iniciales (`"status": "evaluation-only"`, `"glb": null`) corresponden a esa fase previa y quedan sustituidas, para el paquete distribuido actualmente, por `manifest.json`, `ATTRIBUTION_AND_LICENSE.txt`, `SHA256SUMS.txt` y este documento.
- **Estado:** vista previa educativa con `0` errores en `glTF Validator`; no validado para uso clínico.
