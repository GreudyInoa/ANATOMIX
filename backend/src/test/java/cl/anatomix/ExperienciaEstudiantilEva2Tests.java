package cl.anatomix;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ExperienciaEstudiantilEva2Tests extends PruebasHttp {

    @Test
    void crudApuntesSanitizacionHtmlYLegacyYAislamientoEstricto() throws Exception {
        Cuenta estudianteA = registrar();
        autenticar(estudianteA);
        Cuenta estudianteB = registrar();
        autenticar(estudianteB);
        Cuenta docente = crearDocenteAprobado();

        // Apunte con texto enriquecido + intentos XSS que deben ser sanitizados en servidor.
        JsonNode creado = estudianteA.sesion().json(estudianteA.sesion().post("/api/me/apuntes", Map.of(
                "titulo", "Función del iris",
                "contenido", "<p onclick=\"alert(1)\">El <strong>iris</strong> regula la <em>luz</em>.</p>"
                        + "<script>alert('xss')</script>"
                        + "<img src=x onerror=alert(2)>"
                        + "<ul class=\"x\"><li>Músculos circulares</li><li><u>Pupila</u></li></ul>",
                "categoriaAnatomica", "Ojo humano")), 201);
        UUID apunteId = UUID.fromString(creado.required("id").asText());
        String htmlLimpio = creado.required("contenido").asText();
        assertThat(htmlLimpio).contains("<strong>iris</strong>");
        assertThat(htmlLimpio).contains("<ul><li>Músculos circulares</li><li><u>Pupila</u></li></ul>");
        assertThat(htmlLimpio).doesNotContain("<script").doesNotContain("onclick").doesNotContain("onerror").doesNotContain("<img");
        assertThat(creado.required("categoriaAnatomica").asText()).isEqualTo("Ojo humano");
        assertThat(creado.required("version").asLong()).isEqualTo(0L);

        // Contenido HTML visualmente vacío debe rechazarse con 400.
        estudianteA.sesion().problema(estudianteA.sesion().post("/api/me/apuntes", Map.of(
                "titulo", "Vacío",
                "contenido", "<p><br></p><script>alert(1)</script>")), 400);

        // Compatibilidad con apuntes en texto plano legacy.
        JsonNode sinCat = estudianteA.sesion().json(estudianteA.sesion().post("/api/me/apuntes", Map.of(
                "titulo", "Resumen general",
                "contenido", "Conceptos base de histología.")), 201);
        assertThat(sinCat.get("categoriaAnatomica").isNull()).isTrue();
        assertThat(sinCat.required("contenido").asText()).isEqualTo("Conceptos base de histología.");

        JsonNode listadoSinCat = estudianteA.sesion().json(
                estudianteA.sesion().get("/api/me/apuntes?categoria=SIN_CATEGORIA"), 200);
        assertThat(listadoSinCat.required("totalElements").asInt()).isEqualTo(1);

        // Aislamiento: ni otro estudiante ni un docente pueden leer, editar o eliminar apuntes privados.
        estudianteB.sesion().problema(estudianteB.sesion().get("/api/me/apuntes/" + apunteId), 403);
        docente.sesion().problema(docente.sesion().get("/api/me/apuntes/" + apunteId), 403);
        estudianteB.sesion().problema(estudianteB.sesion().cambiar("PUT", "/api/me/apuntes/" + apunteId, Map.of(
                "titulo", "Manipulado",
                "contenido", "Intento ajeno",
                "version", 0)), 403);

        // Edición válida quitando categoría + verificación de conflicto optimista.
        JsonNode editado = estudianteA.sesion().json(estudianteA.sesion().cambiar("PUT", "/api/me/apuntes/" + apunteId, Map.of(
                "titulo", "Notas actualizadas",
                "contenido", "<p>Contenido <strong>revisado</strong>.</p>",
                "version", 0)), 200);
        assertThat(editado.get("categoriaAnatomica").isNull()).isTrue();
        long versionNueva = editado.required("version").asLong();
        assertThat(versionNueva).isEqualTo(1L);

        estudianteA.sesion().problema(estudianteA.sesion().cambiar("PUT", "/api/me/apuntes/" + apunteId, Map.of(
                "titulo", "Versión vieja",
                "contenido", "Debe fallar",
                "version", 0)), 409);

        // Baja lógica, consulta en papelera y restauración.
        var borrado = estudianteA.sesion().cambiar("DELETE", "/api/me/apuntes/" + apunteId + "?version=" + versionNueva, Map.of());
        assertThat(borrado.statusCode()).isEqualTo(204);
        estudianteA.sesion().problema(estudianteA.sesion().get("/api/me/apuntes/" + apunteId), 404);

        JsonNode papelera = estudianteA.sesion().json(estudianteA.sesion().get("/api/me/apuntes?eliminados=true"), 200);
        assertThat(papelera.required("totalElements").asInt()).isEqualTo(1);

        JsonNode restaurado = estudianteA.sesion().json(
                estudianteA.sesion().post("/api/me/apuntes/" + apunteId + "/restaurar", Map.of()), 200);
        assertThat(restaurado.get("eliminadoEn").isNull()).isTrue();
    }

    @Test
    void practicaUnificadaMultactividadCompatibilidadAislamientoPorCursoExamenYProgreso() throws Exception {
        Cuenta docente = crearDocenteAprobado();
        Cuenta inscrito = registrar();
        autenticar(inscrito);
        Cuenta externo = registrar();
        autenticar(externo);

        // 1. Curso A con 2 actividades de práctica (total 3 preguntas, 30 pts) + Examen final independiente.
        JsonNode cursoA = docente.sesion().json(docente.sesion().post("/api/docente/cursos", Map.of(
                "nombre", "Anatomía Ocular Curso A",
                "descripcion", "Curso principal de prueba integral.",
                "duracionSemanas", 4,
                "seleccionesAnatomicas", List.of(),
                "version", 0)), 201);
        UUID cursoAId = UUID.fromString(cursoA.required("id").asText());
        sql.update("update curso set version_regla_educativa = 1 where id = ?", cursoAId);

        // Actividad 1 (orden 0): 10 pts VF + 5 pts Alternativas simple = 15 pts
        JsonNode act1 = docente.sesion().json(docente.sesion().post("/api/docente/cursos/" + cursoAId + "/practicas", Map.of(
                "titulo", "Práctica 1: Iris y córnea",
                "descripcion", "Bloque inicial.",
                "tipoPractica", "MIXTA",
                "orden", 0,
                "estructuraIds", List.of(),
                "version", 0,
                "preguntas", List.of(
                        Map.of(
                                "tipo", "VERDADERO_FALSO",
                                "enunciado", "P1: El iris regula la entrada de luz al ojo.",
                                "explicacion", "El iris modifica el diámetro de la pupila.",
                                "puntos", 10,
                                "seleccionMultiple", false,
                                "opciones", List.of(
                                        Map.of("texto", "Verdadero", "correcta", true),
                                        Map.of("texto", "Falso", "correcta", false))),
                        Map.of(
                                "tipo", "ALTERNATIVAS",
                                "enunciado", "P2: ¿Qué capa transparente cubre la parte frontal del ojo?",
                                "explicacion", "La córnea protege y refracta la luz.",
                                "puntos", 5,
                                "seleccionMultiple", false,
                                "opciones", List.of(
                                        Map.of("texto", "Córnea", "correcta", true),
                                        Map.of("texto", "Retina", "correcta", false)))))), 201);
        UUID act1Id = UUID.fromString(act1.required("id").asText());

        // Actividad 2 (orden 1): 15 pts Alternativas múltiple
        docente.sesion().json(docente.sesion().post("/api/docente/cursos/" + cursoAId + "/practicas", Map.of(
                "titulo", "Práctica 2: Fotorreceptores",
                "descripcion", "Bloque avanzado.",
                "tipoPractica", "QUIZ",
                "orden", 1,
                "estructuraIds", List.of(),
                "version", 0,
                "preguntas", List.of(
                        Map.of(
                                "tipo", "ALTERNATIVAS",
                                "enunciado", "P3: Selecciona los fotorreceptores presentes en la retina.",
                                "explicacion", "Conos y bastones captan luz y color.",
                                "puntos", 15,
                                "seleccionMultiple", true,
                                "opciones", List.of(
                                        Map.of("texto", "Conos", "correcta", true),
                                        Map.of("texto", "Bastones", "correcta", true),
                                        Map.of("texto", "Esclerótica", "correcta", false)))))), 201);

        // Examen final del Curso A (2 intentos, 10 min, 70% aprobación)
        JsonNode examenConfig = docente.sesion().json(docente.sesion().cambiar("PUT", "/api/docente/cursos/" + cursoAId + "/examen", Map.of(
                "titulo", "Examen final ocular",
                "instrucciones", "Responde todas las preguntas.",
                "tiempoLimiteMinutos", 10,
                "intentosPermitidos", 2,
                "porcentajeAprobacion", 70,
                "version", 0)), 200);
        UUID examenId = UUID.fromString(examenConfig.required("id").asText());

        docente.sesion().json(docente.sesion().post("/api/docente/cursos/" + cursoAId + "/examen/preguntas", Map.of(
                "tipo", "ALTERNATIVAS",
                "enunciado", "¿Qué estructura enfoca la luz sobre la retina?",
                "explicacion", "El cristalino cambia su curvatura para enfocar.",
                "puntos", 10,
                "seleccionMultiple", false,
                "opciones", List.of(
                        Map.of("texto", "Cristalino", "correcta", true),
                        Map.of("texto", "Esclerótica", "correcta", false)))), 201);

        docente.sesion().json(docente.sesion().cambiar("PATCH", "/api/docente/cursos/" + cursoAId + "/estado",
                Map.of("estado", "PUBLICADO", "version", 0)), 200);
        String codigoA = docente.sesion().json(docente.sesion().get("/api/docente/cursos/" + cursoAId + "/invitacion"), 200)
                .required("codigo").asText();
        UUID inscripcionAId = UUID.fromString(inscrito.sesion().json(inscrito.sesion().post("/api/me/inscripciones",
                Map.of("codigo", codigoA)), 201).required("inscripcionId").asText());

        // Curso B reutilizando la misma Actividad 1 para comprobar aislamiento por curso.
        JsonNode cursoB = docente.sesion().json(docente.sesion().post("/api/docente/cursos", Map.of(
                "nombre", "Anatomía Ocular Curso B",
                "descripcion", "Segundo curso compartiendo actividad.",
                "duracionSemanas", 2,
                "seleccionesAnatomicas", List.of(),
                "version", 0)), 201);
        UUID cursoBId = UUID.fromString(cursoB.required("id").asText());
        sql.update("update curso set version_regla_educativa = 1 where id = ?", cursoBId);
        docente.sesion().json(docente.sesion().post("/api/docente/cursos/" + cursoBId + "/practicas/asociar",
                Map.of("actividadIds", List.of(act1Id))), 201);
        docente.sesion().json(docente.sesion().cambiar("PATCH", "/api/docente/cursos/" + cursoBId + "/estado",
                Map.of("estado", "PUBLICADO", "version", 0)), 200);
        String codigoB = docente.sesion().json(docente.sesion().get("/api/docente/cursos/" + cursoBId + "/invitacion"), 200)
                .required("codigo").asText();
        inscrito.sesion().json(inscrito.sesion().post("/api/me/inscripciones", Map.of("codigo", codigoB)), 201);

        // 2. Autorización: estudiante externo bloqueado en práctica unificada y examen.
        externo.sesion().problema(externo.sesion().get("/api/me/cursos/" + cursoAId + "/practica/resumen"), 403);
        externo.sesion().problema(externo.sesion().get("/api/me/cursos/" + cursoAId + "/examen/resumen"), 403);

        // 3. Compatibilidad histórica: registrar un intento individual antiguo en act1 NO marca la práctica unificada como completada y se preserva en historialPrevio.
        JsonNode intentoLegacy = inscrito.sesion().json(inscrito.sesion().post(
                "/api/me/cursos/" + cursoAId + "/practicas/" + act1Id + "/intentos/iniciar", Map.of()), 201);
        UUID intentoLegacyId = UUID.fromString(intentoLegacy.required("intentoId").asText());
        JsonNode p1Legacy = intentoLegacy.required("preguntas").get(0);
        JsonNode p2Legacy = intentoLegacy.required("preguntas").get(1);
        inscrito.sesion().json(inscrito.sesion().post(
                "/api/me/cursos/" + cursoAId + "/practicas/" + act1Id + "/intentos/" + intentoLegacyId + "/entregar",
                Map.of("version", intentoLegacy.required("version").asLong(),
                        "respuestas", List.of(
                                Map.of("preguntaId", UUID.fromString(p1Legacy.required("id").asText()),
                                        "opcionIds", List.of(opcionPorTexto(p1Legacy, "Verdadero"))),
                                Map.of("preguntaId", UUID.fromString(p2Legacy.required("id").asText()),
                                        "opcionIds", List.of(opcionPorTexto(p2Legacy, "Córnea")))))), 200);

        JsonNode resumenPrevio = inscrito.sesion().json(
                inscrito.sesion().get("/api/me/cursos/" + cursoAId + "/practica/resumen"), 200);
        assertThat(resumenPrevio.required("totalPreguntas").asInt()).isEqualTo(3);
        assertThat(resumenPrevio.required("puntajeMaximo").asDouble()).isEqualTo(30.0);
        assertThat(resumenPrevio.required("estado").asText()).isEqualTo("SIN_INTENTOS");
        assertThat(resumenPrevio.required("historialPrevio").size()).isEqualTo(1);
        assertThat(resumenPrevio.required("actividadesIncluidas").size()).isEqualTo(2);

        // 4. Práctica unificada: iniciar, verificar orden global exacto, guardar borrador, reanudar, entregar con puntaje global ponderado (25/30 = 83.33%), rechazar doble entrega.
        JsonNode intentoUni = inscrito.sesion().json(inscrito.sesion().post(
                "/api/me/cursos/" + cursoAId + "/practica/intentos/iniciar", Map.of()), 201);
        UUID intentoUniId = UUID.fromString(intentoUni.required("intentoId").asText());
        JsonNode preguntasUni = intentoUni.required("preguntas");
        assertThat(preguntasUni.size()).isEqualTo(3);
        assertThat(preguntasUni.get(0).required("enunciado").asText()).startsWith("P1:");
        assertThat(preguntasUni.get(1).required("enunciado").asText()).startsWith("P2:");
        assertThat(preguntasUni.get(2).required("enunciado").asText()).startsWith("P3:");
        assertThat(preguntasUni.get(0).required("opciones").get(0).get("correcta").isNull()).isTrue();

        UUID p1Id = UUID.fromString(preguntasUni.get(0).required("preguntaId").asText());
        UUID p2Id = UUID.fromString(preguntasUni.get(1).required("preguntaId").asText());
        UUID p3Id = UUID.fromString(preguntasUni.get(2).required("preguntaId").asText());

        UUID p1Verdadero = opcionPorTexto(preguntasUni.get(0), "Verdadero");
        UUID p2Incorrecta = opcionPorTexto(preguntasUni.get(1), "Retina");
        UUID p3Conos = opcionPorTexto(preguntasUni.get(2), "Conos");
        UUID p3Bastones = opcionPorTexto(preguntasUni.get(2), "Bastones");

        JsonNode borrador = inscrito.sesion().json(inscrito.sesion().cambiar("PUT",
                "/api/me/cursos/" + cursoAId + "/practica/intentos/" + intentoUniId + "/respuestas",
                Map.of("version", intentoUni.required("version").asLong(),
                        "respuestas", List.of(Map.of("preguntaId", p1Id, "opcionIds", List.of(p1Verdadero))))), 200);
        long versionTrasBorrador = borrador.required("version").asLong();

        // Reanudar conserva el mismo intento y borrador guardado.
        JsonNode reanudado = inscrito.sesion().json(inscrito.sesion().post(
                "/api/me/cursos/" + cursoAId + "/practica/intentos/iniciar", Map.of()), 201);
        assertThat(reanudado.required("intentoId").asText()).isEqualTo(intentoUniId.toString());
        assertThat(reanudado.required("respuestasGuardadas").required(p1Id.toString()).get(0).asText())
                .isEqualTo(p1Verdadero.toString());

        // Entregar práctica unificada: P1 correcta (10/10) + P2 incorrecta (0/5) + P3 múltiple correcta (15/15) = 25/30 = 83.33%.
        List<Map<String, Object>> respuestasFinales = List.of(
                Map.of("preguntaId", p1Id, "opcionIds", List.of(p1Verdadero)),
                Map.of("preguntaId", p2Id, "opcionIds", List.of(p2Incorrecta)),
                Map.of("preguntaId", p3Id, "opcionIds", List.of(p3Conos, p3Bastones)));
        JsonNode resultadoUni = inscrito.sesion().json(inscrito.sesion().post(
                "/api/me/cursos/" + cursoAId + "/practica/intentos/" + intentoUniId + "/entregar",
                Map.of("version", versionTrasBorrador, "respuestas", respuestasFinales)), 200);
        assertThat(resultadoUni.required("totalPreguntas").asInt()).isEqualTo(3);
        assertThat(resultadoUni.required("correctas").asInt()).isEqualTo(2);
        assertThat(resultadoUni.required("incorrectas").asInt()).isEqualTo(1);
        assertThat(resultadoUni.required("puntajeObtenido").asDouble()).isEqualTo(25.0);
        assertThat(resultadoUni.required("puntajeMaximo").asDouble()).isEqualTo(30.0);
        assertThat(resultadoUni.required("porcentajeGlobal").asDouble()).isEqualTo(83.33);
        assertThat(resultadoUni.required("preguntas").get(0).required("opcionesSeleccionadasTextos").get(0).asText())
                .isEqualTo("Verdadero");
        assertThat(resultadoUni.required("preguntas").get(0).required("opcionesCorrectasTextos").get(0).asText())
                .isEqualTo("Verdadero");

        // Con práctica completada pero examen aún pendiente, el progreso es 50 % (en progreso, no completado).
        JsonNode cursoMitadEst = inscrito.sesion().json(inscrito.sesion().get("/api/me/cursos/" + cursoAId), 200);
        assertThat(cursoMitadEst.required("progreso").required("estado").asText()).isEqualTo("CON_PROGRESO");
        assertThat(cursoMitadEst.required("progreso").required("porcentaje").asInt()).isEqualTo(50);
        assertThat(cursoMitadEst.required("progreso").required("examenFinalEstado").asText()).isEqualTo("PENDIENTE");
        JsonNode detalleMitadDoc = docente.sesion().json(
                docente.sesion().get("/api/docente/estudiantes/" + inscripcionAId), 200);
        assertThat(detalleMitadDoc.required("progresoPorcentaje").asInt()).isEqualTo(50);
        assertThat(detalleMitadDoc.required("progresoEstado").asText()).isEqualTo("CON_PROGRESO");

        // Doble entrega rechazada con 409.
        inscrito.sesion().problema(inscrito.sesion().post(
                "/api/me/cursos/" + cursoAId + "/practica/intentos/" + intentoUniId + "/entregar",
                Map.of("version", versionTrasBorrador, "respuestas", respuestasFinales)), 409);

        // Aislamiento entre cursos: Curso B (que comparte act1) sigue SIN_INTENTOS y tiene solo 2 preguntas.
        JsonNode resumenCursoB = inscrito.sesion().json(
                inscrito.sesion().get("/api/me/cursos/" + cursoBId + "/practica/resumen"), 200);
        assertThat(resumenCursoB.required("totalPreguntas").asInt()).isEqualTo(2);
        assertThat(resumenCursoB.required("estado").asText()).isEqualTo("SIN_INTENTOS");
        assertThat(resumenCursoB.required("cantidadIntentos").asInt()).isEqualTo(0);

        // 5. Examen final independiente: intento 1 expira en servidor sin revelar soluciones; intento 2 aprueba; intento 3 -> 409.
        JsonNode intentoEx1 = inscrito.sesion().json(inscrito.sesion().post(
                "/api/me/cursos/" + cursoAId + "/examen/intentos/iniciar", Map.of()), 201);
        UUID intentoEx1Id = UUID.fromString(intentoEx1.required("intentoId").asText());
        JsonNode preguntaEx = intentoEx1.required("preguntas").get(0);
        UUID preguntaExId = UUID.fromString(preguntaEx.required("id").asText());
        UUID opcionIncorrectaId = opcionPorTexto(preguntaEx, "Esclerótica");
        UUID opcionCorrectaId = opcionPorTexto(preguntaEx, "Cristalino");

        inscrito.sesion().json(inscrito.sesion().cambiar("PUT",
                "/api/me/cursos/" + cursoAId + "/examen/" + examenId + "/intentos/" + intentoEx1Id + "/respuestas",
                Map.of("version", intentoEx1.required("version").asLong(),
                        "respuestas", List.of(Map.of("preguntaId", preguntaExId, "opcionIds", List.of(opcionIncorrectaId))))), 200);

        sql.update("update intento_actividad set expira_en = ? where id = ?",
                java.sql.Timestamp.from(Instant.now().minusSeconds(60)), intentoEx1Id);

        JsonNode resumenTrasVencimiento = inscrito.sesion().json(
                inscrito.sesion().get("/api/me/cursos/" + cursoAId + "/examen/resumen"), 200);
        assertThat(resumenTrasVencimiento.required("tieneIntentoActivo").asBoolean()).isFalse();
        assertThat(resumenTrasVencimiento.required("intentosRestantes").asInt()).isEqualTo(1);
        assertThat(resumenTrasVencimiento.required("estadoReal").asText()).isEqualTo("REPROBADO");

        JsonNode resEx1 = inscrito.sesion().json(inscrito.sesion().get(
                "/api/me/cursos/" + cursoAId + "/examen/" + examenId + "/intentos/" + intentoEx1Id + "/resultado"), 200);
        assertThat(resEx1.required("mostrarSoluciones").asBoolean()).isFalse();
        assertThat(resEx1.required("preguntas").get(0).required("opcionesCorrectasIds").size()).isEqualTo(0);
        assertThat(resEx1.required("preguntas").get(0).required("opcionesCorrectasTextos").size()).isEqualTo(0);
        assertThat(resEx1.required("preguntas").get(0).required("opcionesSeleccionadasTextos").get(0).asText())
                .isEqualTo("Esclerótica");

        JsonNode intentoEx2 = inscrito.sesion().json(inscrito.sesion().post(
                "/api/me/cursos/" + cursoAId + "/examen/intentos/iniciar", Map.of()), 201);
        UUID intentoEx2Id = UUID.fromString(intentoEx2.required("intentoId").asText());
        JsonNode resEx2 = inscrito.sesion().json(inscrito.sesion().post(
                "/api/me/cursos/" + cursoAId + "/examen/" + examenId + "/intentos/" + intentoEx2Id + "/entregar",
                Map.of("version", intentoEx2.required("version").asLong(),
                        "respuestas", List.of(Map.of("preguntaId", preguntaExId, "opcionIds", List.of(opcionCorrectaId))))), 200);
        assertThat(resEx2.required("aprobado").asBoolean()).isTrue();
        assertThat(resEx2.required("mostrarSoluciones").asBoolean()).isTrue();

        inscrito.sesion().problema(inscrito.sesion().post(
                "/api/me/cursos/" + cursoAId + "/examen/intentos/iniciar", Map.of()), 409);

        // 6. Progreso compartido coherente entre estudiante y detalle docente.
        JsonNode cursoDetalleEst = inscrito.sesion().json(inscrito.sesion().get("/api/me/cursos/" + cursoAId), 200);
        assertThat(cursoDetalleEst.required("progreso").required("porcentaje").asInt()).isEqualTo(100);
        assertThat(cursoDetalleEst.required("practicaCurso").required("estado").asText()).isEqualTo("COMPLETADA");
        assertThat(cursoDetalleEst.required("practicaCurso").required("mejorPorcentaje").asInt()).isEqualTo(83);

        JsonNode detalleDocente = docente.sesion().json(
                docente.sesion().get("/api/docente/estudiantes/" + inscripcionAId), 200);
        assertThat(detalleDocente.required("progresoPorcentaje").asInt()).isEqualTo(100);
        assertThat(detalleDocente.required("practicaUnificada").required("estado").asText()).isEqualTo("COMPLETADA");
        assertThat(detalleDocente.required("practicaUnificada").required("mejorPorcentaje").asInt()).isEqualTo(83);
        assertThat(detalleDocente.required("examenFinal").required("estado").asText()).isEqualTo("APROBADO");
    }

    private Cuenta crearDocenteAprobado() throws Exception {
        Cuenta cuenta = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE') on conflict do nothing", cuenta.id());
        autenticar(cuenta);
        return cuenta;
    }

    private UUID opcionPorTexto(JsonNode pregunta, String texto) {
        for (JsonNode op : pregunta.required("opciones")) {
            if (texto.equalsIgnoreCase(op.required("texto").asText())) {
                return UUID.fromString(op.required("id").asText());
            }
        }
        throw new AssertionError("No se encontró la opción " + texto);
    }
}
