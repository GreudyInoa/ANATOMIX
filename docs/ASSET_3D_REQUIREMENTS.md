# P1: requisitos del activo 3D del ojo

Estado actualizado el 25-11-2026: no había GLB en el repositorio al comenzar P1; ahora hay **dos candidatos locales ignorados por Git** con licencia, hash, mallas y renders inspeccionados en [ASSET_3D_EVALUATION](ASSET_3D_EVALUATION.md). Ninguno es modelo definitivo. La imagen del prototipo es referencia visual, no un modelo seleccionable. Fuentes: HU pp. 1, 4; API pp. 1, 5–6; INF pp. 1, 8; FIG pp. 5–7.

La decisión posterior a V11 adopta [ANATOMIX Eye V1](ANATOMIX_EYE_V1_STRATEGY.md): adaptación híbrida condicional de HRA/OrganUI/BodyParts3D más geometrías y materiales propios, sin fusión realizada. La aceptación exige pupila como abertura, estructuras seleccionables, PBR/texturas y transparencias verificadas, vista ensamblada/explotada/corte real, aislamiento, licencia por pieza, `.blend` y scripts reproducibles, glTF Validator sin errores pendientes, revisión anatómica y medición móvil física. El manifiesto genérico permitirá otros órganos sin nombres del ojo codificados en el visor.

## Ficha de aceptación del candidato

| Área | Evidencia necesaria antes de aceptar | Criterio |
|---|---|---|
| Autoría y licencia | Archivo fuente, autor, URL de origen, texto/licencia y condiciones de atribución; permiso para uso/redistribución del proyecto | La licencia permite alojar y mostrar el modelo; créditos visibles donde corresponda. Un «gratis» sin términos no basta |
| Precisión educativa | Revisión por fuente anatómica fiable o docente competente, con fecha, imágenes y lista de estructuras | Ojo y partes descritas sin atribuir patologías incorrectas; diferenciar enfermedades del iris de generales del ojo |
| Formato | GLB/GLTF real, texturas incluidas/referenciadas, versión de exportación, hash y tamaños | Se carga con Three.js en entorno de prueba; sin dependencias a rutas privadas rotas |
| Estructuras | Inventario de nodos/mallas y nombres estables; relación `meshKey`→`estructura_anatomica.id` | Iris y córnea se seleccionan de forma individual; ninguna etiqueta anatómica se asigna por adivinanza. Otras estructuras visibles se clasifican como seleccionables o solo decorativas |
| Interacción | Pruebas de rotación, zoom, restablecer, selección por malla/lista, resaltado y limpieza | Las dos vías abren la ficha de la misma estructura; la tarjeta Córnea selecciona córnea, no solo abre el visor general |
| Capas/separación | Evidencia de piezas físicamente independientes y límites de movimiento | Solo ofrecer la función donde pueda revertirse sin romper el modelo; HU05 es Should |
| Acceso | Archivo almacenado fuera del frontend público y servido con autorización | Visitante obtiene 401 también por URL directa; metadatos del catálogo no filtran la ruta privada |
| Rendimiento móvil | Archivo comprimido y pruebas reales en dispositivo representativo a 360 px, con red y GPU documentadas | Carga e interacción utilizables; medir tiempo/tamaño/memoria/fallos y fijar presupuesto antes de aprobar, sin inventar FPS objetivo |
| Alternativa | Texto, lista de partes y fichas navegables sin WebGL | Contenido educativo y actividad accesibles aunque falle el modelo |

Registrar para cada candidato: ruta local y SHA-256, autor/licencia/atribución, número y nombres de mallas, texturas, unidades/orientación, capturas, dispositivo/navegador, tiempos medidos y problemas. No integrar un candidato solo porque Figma muestra una imagen anatómica realista. La estructura inicial exacta se cierra con el activo real y revisión educativa; el prototipo menciona córnea, iris, cristalino, retina, nervio óptico y esclerótica, pero sus `meshKey` no están demostrados.

## Riesgos y orden de trabajo

La selección anatómica real y el mapeo de BD dependen de **aceptar** un GLB con mallas independientes, licencia válida y revisión visual/anatómica. Los dos candidatos actuales no cumplen todavía todos los criterios; ver [evaluación](ASSET_3D_EVALUATION.md). Los contratos de catálogo, autenticación y CRUD de actividad pueden diseñarse mientras tanto. WebXR es experimental; un visor normal con alternativa textual debe quedar estable primero. Si el activo no permite separar capas, no se simula esa capacidad con una imagen.

Pendiente de aceptación del **activo final**: autoría/licencia del derivado, exactitud de contenidos, lista de estructuras del MVP y presupuesto móvil medido. Las licencias de los dos candidatos de evaluación se registraron, pero ninguna equivale a aprobación del modelo final. Ver [plan](DEVELOPMENT_PLAN.md) y [contratos](API_CONTRACTS.md).
