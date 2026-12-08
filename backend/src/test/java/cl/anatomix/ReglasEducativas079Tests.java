package cl.anatomix;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ReglasEducativas079Tests extends PruebasHttp {

    private static final UUID MODELO_OJO = UUID.fromString("00000000-0000-0000-0000-000000000101");

    @Test
    void practicasPorModeloObjetivosBorradoresYExamenExacto() throws Exception {
        Cuenta docente = registrarDocente();
        Cuenta estudiante = registrar();
        autenticar(estudiante);

        UUID unidadB = UUID.randomUUID();
        UUID modeloB = UUID.randomUUID();
        UUID modeloAjeno = UUID.randomUUID();
        UUID unidadAjena = UUID.randomUUID();
        try {
            insertarModeloFixture(unidadB, modeloB, "Modelo Fixture B " + unidadB.toString().substring(0, 6));
            insertarModeloFixture(unidadAjena, modeloAjeno, "Modelo Ajeno " + unidadAjena.toString().substring(0, 6));

            JsonNode curso = crearCurso(docente, "Curso multi-modelo 079.2.4", List.of(MODELO_OJO, modeloB));
            String ruta = "/api/docente/cursos/" + curso.required("id").asText();
            assertThat(curso.required("versionReglaEducativa").asInt()).isEqualTo(3);

            // Borrador incompleto permitido (1 de 2 preguntas objetivo)
            JsonNode practicaOjo = docente.sesion().json(docente.sesion().post(ruta + "/practicas",
                    practica("Práctica Ojo 079", MODELO_OJO, 2, List.of(preguntaVf("Ojo P1")))), 201);
            assertThat(practicaOjo.required("preguntasObjetivo").asInt()).isEqualTo(2);
            assertThat(practicaOjo.required("cantidadPreguntas").asInt()).isEqualTo(1);

            // Impide superar preguntasObjetivo y límites fuera de 1..20
            docente.sesion().problema(docente.sesion().post(ruta + "/practicas",
                    practica("Objetivo inválido", modeloB, 21, List.of(preguntaVf("Inv")))), 400);
            docente.sesion().problema(docente.sesion().post(ruta + "/practicas",
                    practica("Excede objetivo", modeloB, 1, List.of(preguntaVf("P1"), preguntaVf("P2")))), 400);

            // Impide duplicado del mismo modelo y modelo ajeno al curso
            docente.sesion().problema(docente.sesion().post(ruta + "/practicas",
                    practica("Segunda práctica Ojo", MODELO_OJO, 1, List.of(preguntaVf("Ojo Dup")))), 409);
            docente.sesion().problema(docente.sesion().post(ruta + "/practicas",
                    practica("Práctica modelo ajeno", modeloAjeno, 1, List.of(preguntaVf("Ajeno")))), 400);

            // Biblioteca independiente sí admite múltiples actividades del mismo modelo
            JsonNode bib1 = docente.sesion().json(docente.sesion().post("/api/docente/actividades",
                    Map.of("titulo", "Biblioteca Ojo 1", "descripcion", "Reutilizable 1", "modeloId", MODELO_OJO.toString(),
                            "version", 0, "preguntas", List.of(preguntaVf("Bib 1")))), 201);
            JsonNode bib2 = docente.sesion().json(docente.sesion().post("/api/docente/actividades",
                    Map.of("titulo", "Biblioteca Ojo 2", "descripcion", "Reutilizable 2", "modeloId", MODELO_OJO.toString(),
                            "version", 0, "preguntas", List.of(preguntaVf("Bib 2")))), 201);
            assertThat(bib1.required("id").asText()).isNotEqualTo(bib2.required("id").asText());
            // Asociar actividad del mismo modelo ya ocupado debe fallar con 409
            docente.sesion().problema(docente.sesion().post(ruta + "/practicas/asociar",
                    Map.of("actividadIds", List.of(bib1.required("id").asText()))), 409);

            // Permiso docente
            estudiante.sesion().problema(estudiante.sesion().post(ruta + "/practicas",
                    practica("Sin permiso", modeloB, 1, List.of(preguntaVf("No")))), 403);

            // Bloquea avance al examen y publicación mientras falte modelo B o práctica Ojo esté incompleta
            docente.sesion().problema(docente.sesion().cambiar("PUT", ruta + "/examen", config(0)), 400);
            docente.sesion().problema(docente.sesion().post(ruta + "/examen/preguntas", preguntaVf("Ex 1")), 400);
            docente.sesion().problema(docente.sesion().cambiar("PATCH", ruta + "/estado",
                    Map.of("estado", "PUBLICADO", "version", curso.required("version").asLong())), 400);

            // Crea práctica completa para modelo B (1/1), pero Ojo sigue incompleta (1/2) -> examen aún bloqueado
            JsonNode practicaB = docente.sesion().json(docente.sesion().post(ruta + "/practicas",
                    practica("Práctica B 079", modeloB, 1, List.of(preguntaVf("B P1")))), 201);
            docente.sesion().problema(docente.sesion().cambiar("PUT", ruta + "/examen", config(0)), 400);

            // No permite eliminar definitiva desde el editor del curso en regla 3
            docente.sesion().problema(docente.sesion().cambiar("DELETE",
                    ruta + "/practicas/" + practicaB.required("id").asText()
                            + "/eliminar?version=" + practicaB.required("version").asLong(), Map.of()), 409);

            // Completa práctica Ojo (2/2) -> ahora sí habilita el examen final
            Map<String, Object> ojoCompleta = new HashMap<>(practica("Práctica Ojo 079", MODELO_OJO, 2,
                    List.of(preguntaVf("Ojo P1"), preguntaVf("Ojo P2"))));
            ojoCompleta.put("version", practicaOjo.required("version").asLong());
            docente.sesion().json(docente.sesion().cambiar("PUT",
                    ruta + "/practicas/" + practicaOjo.required("id").asText(), ojoCompleta), 200);

            // Examen en borrador, 19 falla, 20 aprueba, 21 rechaza
            JsonNode config = docente.sesion().json(docente.sesion().cambiar("PUT", ruta + "/examen", config(0)), 200);
            assertThat(config.required("cantidadPreguntas").asInt()).isZero();
            docente.sesion().problema(docente.sesion().post(ruta + "/examen/finalizar",
                    config(config.required("version").asLong())), 400);
            for (int i = 1; i <= 19; i++) {
                docente.sesion().json(docente.sesion().post(ruta + "/examen/preguntas", preguntaVf("Examen " + i)), 201);
            }
            JsonNode examen19 = docente.sesion().json(docente.sesion().get(ruta + "/examen"), 200);
            docente.sesion().problema(docente.sesion().post(ruta + "/examen/finalizar",
                    config(examen19.required("version").asLong())), 400);
            docente.sesion().problema(docente.sesion().cambiar("PATCH", ruta + "/estado",
                    Map.of("estado", "PUBLICADO", "version", curso.required("version").asLong())), 400);

            JsonNode examen20 = docente.sesion().json(docente.sesion().post(ruta + "/examen/preguntas",
                    preguntaVf("Examen 20")), 201);
            docente.sesion().problema(docente.sesion().post(ruta + "/examen/preguntas",
                    preguntaVf("Examen 21")), 400);
            docente.sesion().json(docente.sesion().post(ruta + "/examen/finalizar",
                    config(examen20.required("version").asLong())), 200);

            JsonNode publicado = docente.sesion().json(docente.sesion().cambiar("PATCH", ruta + "/estado",
                    Map.of("estado", "PUBLICADO", "version", curso.required("version").asLong())), 200);
            assertThat(publicado.required("estado").asText()).isEqualTo("PUBLICADO");
            JsonNode publicadoExamen = docente.sesion().json(docente.sesion().get(ruta + "/examen"), 200);
            docente.sesion().problema(docente.sesion().cambiar("DELETE", ruta + "/examen/preguntas/"
                    + publicadoExamen.required("preguntas").get(0).required("id").asText()
                    + "?version=" + publicadoExamen.required("version").asLong(), Map.of()), 409);
        } finally {
            sql.update("delete from curso_actividad where curso_id in (select id from curso where docente_usuario_id = ?)", docente.id());
            sql.update("delete from curso where docente_usuario_id = ?", docente.id());
            sql.update("delete from actividad where id in (select id from recurso_educativo where docente_usuario_id = ?)", docente.id());
            sql.update("delete from recurso_educativo where docente_usuario_id = ?", docente.id());
            sql.update("delete from modelo_anatomico where id in (?, ?)", modeloB, modeloAjeno);
            sql.update("delete from unidad_anatomica where id in (?, ?)", unidadB, unidadAjena);
        }
    }

    @Test
    void eliminacionProtegidaCursosActivosPapeleraYResultados() throws Exception {
        Cuenta docente = registrarDocente();
        Cuenta otroDocente = registrarDocente();

        JsonNode act = docente.sesion().json(docente.sesion().post("/api/docente/actividades",
                Map.of("titulo", "Actividad Protegida 079", "descripcion", "Reutilizable",
                        "modeloId", MODELO_OJO.toString(), "version", 0,
                        "preguntas", List.of(preguntaVf("Prot P1")))), 201);
        String actId = act.required("id").asText();

        JsonNode curso = crearCurso(docente, "Curso Vínculo 079", List.of(MODELO_OJO));
        String cursoId = curso.required("id").asText();
        docente.sesion().json(docente.sesion().post("/api/docente/cursos/" + cursoId + "/practicas/asociar",
                Map.of("actividadIds", List.of(actId))), 201);

        // Cursos asociados reporta el curso y bloquea eliminación
        JsonNode asociados = docente.sesion().json(docente.sesion().get(
                "/api/docente/actividades/" + actId + "/cursos-asociados"), 200);
        assertThat(asociados.required("totalCursos").asInt()).isEqualTo(1);
        assertThat(asociados.required("cursos").get(0).required("nombre").asText()).isEqualTo("Curso Vínculo 079");
        docente.sesion().problema(docente.sesion().cambiar("DELETE", "/api/docente/actividades/" + actId, Map.of()), 409);

        // Otro docente no puede consultar cursos asociados de actividad ajena
        otroDocente.sesion().problema(otroDocente.sesion().get(
                "/api/docente/actividades/" + actId + "/cursos-asociados"), 403);

        // Enviar curso a papelera sigue bloqueando la eliminación y figura en cursos asociados
        assertThat(docente.sesion().cambiar("DELETE",
                "/api/docente/cursos/" + cursoId + "?version=" + curso.required("version").asLong(), Map.of()).statusCode())
                .isEqualTo(204);
        JsonNode asociadosPapelera = docente.sesion().json(docente.sesion().get(
                "/api/docente/actividades/" + actId + "/cursos-asociados"), 200);
        assertThat(asociadosPapelera.required("totalCursos").asInt()).isEqualTo(1);
        assertThat(asociadosPapelera.required("cursos").get(0).required("estado").asText()).isEqualTo("ELIMINADO");
        docente.sesion().problema(docente.sesion().cambiar("DELETE", "/api/docente/actividades/" + actId, Map.of()), 409);

        // Restaurar curso, retirar actividad y entonces sí permite eliminar
        JsonNode cursoElim = docente.sesion().json(docente.sesion().get("/api/docente/cursos/papelera"), 200)
                .required("items").get(0);
        docente.sesion().json(docente.sesion().post(
                "/api/docente/cursos/" + cursoId + "/restaurar",
                Map.of("version", cursoElim.required("version").asLong())), 200);
        docente.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoId + "/practicas/" + actId, Map.of());
        JsonNode sinCursos = docente.sesion().json(docente.sesion().get(
                "/api/docente/actividades/" + actId + "/cursos-asociados"), 200);
        assertThat(sinCursos.required("totalCursos").asInt()).isZero();
        assertThat(docente.sesion().cambiar("DELETE", "/api/docente/actividades/" + actId, Map.of()).statusCode())
                .isEqualTo(204);
    }

    @Test
    void puntuacionParcialPrecisionConfidencialidadYCompatibilidadHistorica() throws Exception {
        Cuenta docente = registrarDocente();
        Cuenta estudiante = registrar();
        autenticar(estudiante);

        // Actividad pública con 3 preguntas múltiples de los ejemplos del prompt:
        // P1: 2 pts, 2 correctas -> 1 acierto = 1.00
        // P2: 2 pts, 3 correctas -> 1 acierto + 1 incorrecta = 0.67
        // P3: 3 pts, 4 correctas -> 1 acierto = 0.75
        JsonNode act = docente.sesion().json(docente.sesion().post("/api/docente/actividades",
                Map.of("titulo", "Evaluación Parcial 079", "descripcion", "Prueba de puntuación parcial",
                        "modeloId", MODELO_OJO.toString(), "version", 0,
                        "preguntas", List.of(
                                preguntaMultiple("M1 (2 pts, 2 corr)", 2, 2, 2),
                                preguntaMultiple("M2 (2 pts, 3 corr)", 2, 3, 2),
                                preguntaMultiple("M3 (3 pts, 4 corr)", 3, 4, 2)))), 201);
        String actId = act.required("id").asText();
        docente.sesion().json(docente.sesion().cambiar("PATCH", "/api/docente/actividades/" + actId + "/publicacion",
                Map.of("version", act.required("version").asLong(), "publicada", true)), 200);

        JsonNode detalleDoc = docente.sesion().json(docente.sesion().get("/api/docente/actividades/" + actId), 200);
        JsonNode p1 = detalleDoc.required("preguntas").get(0);
        JsonNode p2 = detalleDoc.required("preguntas").get(1);
        JsonNode p3 = detalleDoc.required("preguntas").get(2);

        // Iniciar intento y verificar confidencialidad + cantidadRespuestasCorrectas
        JsonNode intento = estudiante.sesion().json(estudiante.sesion().post(
                "/api/evaluaciones/" + actId + "/intentos/iniciar", Map.of()), 201);
        String intentoId = intento.required("intentoId").asText();
        assertThat(intento.required("preguntas").get(0).required("cantidadRespuestasCorrectas").asInt()).isEqualTo(2);
        assertThat(intento.required("preguntas").get(1).required("cantidadRespuestasCorrectas").asInt()).isEqualTo(3);
        assertThat(intento.required("preguntas").get(2).required("cantidadRespuestasCorrectas").asInt()).isEqualTo(4);
        assertThat(intento.required("preguntas").get(0).path("explicacion").isNull()).isTrue();
        assertThat(intento.required("preguntas").get(0).required("opciones").get(0).path("correcta").isNull()).isTrue();

        // Rechaza seleccionar más opciones que respuestas correctas (3 en pregunta de 2 correctas)
        String p1Id = p1.required("id").asText();
        List<String> tresOpcionesP1 = List.of(
                p1.required("opciones").get(0).required("id").asText(),
                p1.required("opciones").get(1).required("id").asText(),
                p1.required("opciones").get(2).required("id").asText());
        estudiante.sesion().problema(estudiante.sesion().cambiar("PUT",
                "/api/evaluaciones/" + actId + "/intentos/" + intentoId + "/respuestas",
                Map.of("version", intento.required("version").asLong(),
                        "respuestas", List.of(Map.of("preguntaId", p1Id, "opcionIds", tresOpcionesP1)))), 400);

        // Rechaza opciones duplicadas y opciones de otra pregunta
        String opC1P1 = p1.required("opciones").get(0).required("id").asText();
        String opC1P2 = p2.required("opciones").get(0).required("id").asText();
        estudiante.sesion().problema(estudiante.sesion().cambiar("PUT",
                "/api/evaluaciones/" + actId + "/intentos/" + intentoId + "/respuestas",
                Map.of("version", intento.required("version").asLong(),
                        "respuestas", List.of(Map.of("preguntaId", p1Id, "opcionIds", List.of(opC1P1, opC1P1))))), 400);
        estudiante.sesion().problema(estudiante.sesion().cambiar("PUT",
                "/api/evaluaciones/" + actId + "/intentos/" + intentoId + "/respuestas",
                Map.of("version", intento.required("version").asLong(),
                        "respuestas", List.of(Map.of("preguntaId", p1Id, "opcionIds", List.of(opC1P2))))), 400);

        // Entrega con selecciones incompletas + incorrecta sin penalización
        String opIncP2 = p2.required("opciones").get(3).required("id").asText();
        String opC1P3 = p3.required("opciones").get(0).required("id").asText();
        JsonNode resultado = estudiante.sesion().json(estudiante.sesion().post(
                "/api/evaluaciones/" + actId + "/intentos/" + intentoId + "/entregar",
                Map.of("version", intento.required("version").asLong(),
                        "respuestas", List.of(
                                Map.of("preguntaId", p1Id, "opcionIds", List.of(opC1P1)),
                                Map.of("preguntaId", p2.required("id").asText(), "opcionIds", List.of(opC1P2, opIncP2)),
                                Map.of("preguntaId", p3.required("id").asText(), "opcionIds", List.of(opC1P3))))), 200);

        assertThat(new BigDecimal(resultado.required("preguntas").get(0).required("puntosObtenidos").asText()))
                .isEqualByComparingTo("1.00");
        assertThat(new BigDecimal(resultado.required("preguntas").get(1).required("puntosObtenidos").asText()))
                .isEqualByComparingTo("0.67");
        assertThat(new BigDecimal(resultado.required("preguntas").get(2).required("puntosObtenidos").asText()))
                .isEqualByComparingTo("0.75");
        assertThat(new BigDecimal(resultado.required("puntajeObtenido").asText())).isEqualByComparingTo("2.42");
        assertThat(new BigDecimal(resultado.required("puntajeMaximo").asText())).isEqualByComparingTo("7.00");

        // Actividad con intentos históricos no puede eliminarse
        docente.sesion().problema(docente.sesion().cambiar("DELETE", "/api/docente/actividades/" + actId, Map.of()), 409);

        // Compatibilidad histórica: intento con politica_puntuacion = 1 mantiene todo-o-nada (0.00 en parcial)
        JsonNode intentoHist = estudiante.sesion().json(estudiante.sesion().post(
                "/api/evaluaciones/" + actId + "/intentos/iniciar", Map.of()), 201);
        UUID histId = UUID.fromString(intentoHist.required("intentoId").asText());
        sql.update("update intento_actividad set politica_puntuacion = 1 where id = ?", histId);
        JsonNode resHist = estudiante.sesion().json(estudiante.sesion().post(
                "/api/evaluaciones/" + actId + "/intentos/" + histId + "/entregar",
                Map.of("version", intentoHist.required("version").asLong(),
                        "respuestas", List.of(
                                Map.of("preguntaId", p1Id, "opcionIds", List.of(opC1P1)),
                                Map.of("preguntaId", p2.required("id").asText(), "opcionIds", List.of(opC1P2)),
                                Map.of("preguntaId", p3.required("id").asText(), "opcionIds", List.of(opC1P3))))), 200);
        assertThat(new BigDecimal(resHist.required("puntajeObtenido").asText())).isEqualByComparingTo("0.00");
    }

    private Cuenta registrarDocente() throws Exception {
        Cuenta docente = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE')", docente.id());
        autenticar(docente);
        return docente;
    }

    private void insertarModeloFixture(UUID unidadId, UUID modeloId, String nombre) {
        String slug = "fixture-" + unidadId.toString().substring(0, 8);
        sql.update("insert into unidad_anatomica(id, nombre, slug, estado) values (?, ?, ?, 'DISPONIBLE')",
                unidadId, nombre, slug);
        sql.update("""
                insert into modelo_anatomico(id, unidad_id, ruta_privada, formato, autor, licencia,
                    version_activo, bytes, sha256, estado)
                values (?, ?, ?, 'GLB', 'Fixture', 'CC BY 4.0', '1.0.0', 1024, ?, 'DISPONIBLE')
                """, modeloId, unidadId, "exports/" + slug + ".glb", "a".repeat(64));
    }

    private JsonNode crearCurso(Cuenta docente, String nombre, List<UUID> modelos) throws Exception {
        List<Map<String, Object>> selecciones = modelos.stream()
                .map(id -> Map.<String, Object>of("modeloId", id.toString(), "estructuraIds", List.of()))
                .toList();
        return docente.sesion().json(docente.sesion().post("/api/docente/cursos",
                Map.of("nombre", nombre, "descripcion", "Curso de prueba de reglas educativas",
                        "duracionSemanas", 2, "seleccionesAnatomicas", selecciones, "version", 0)), 201);
    }

    private Map<String, Object> practica(String titulo, UUID modeloId, int objetivo, List<Map<String, Object>> preguntas) {
        Map<String, Object> body = new HashMap<>();
        body.put("titulo", titulo);
        body.put("descripcion", "Actividad educativa");
        body.put("tipoPractica", "QUIZ");
        body.put("modeloId", modeloId.toString());
        body.put("estructuraIds", List.of());
        body.put("version", 0);
        body.put("preguntas", preguntas);
        body.put("preguntasObjetivo", objetivo);
        return body;
    }

    private Map<String, Object> preguntaVf(String enunciado) {
        return Map.of("tipo", "VERDADERO_FALSO", "enunciado", enunciado,
                "explicacion", "La afirmación es verdadera.", "puntos", 1,
                "seleccionMultiple", false, "opciones", List.of(
                        Map.of("texto", "Verdadero", "correcta", true),
                        Map.of("texto", "Falso", "correcta", false)));
    }

    private Map<String, Object> preguntaMultiple(String enunciado, int puntos, int correctas, int incorrectas) {
        List<Map<String, Object>> opciones = new ArrayList<>();
        for (int i = 1; i <= correctas; i++) {
            opciones.add(Map.of("texto", "Correcta " + i, "correcta", true));
        }
        for (int i = 1; i <= incorrectas; i++) {
            opciones.add(Map.of("texto", "Incorrecta " + i, "correcta", false));
        }
        return Map.of("tipo", "ALTERNATIVAS", "enunciado", enunciado,
                "explicacion", "Explicación educativa de " + enunciado, "puntos", puntos,
                "seleccionMultiple", true, "opciones", opciones);
    }

    private Map<String, Object> config(long version) {
        return Map.of("titulo", "Examen final", "instrucciones", "Responde las preguntas.",
                "tiempoLimiteMinutos", 40, "intentosPermitidos", 2,
                "porcentajeAprobacion", 70, "version", version);
    }
}
