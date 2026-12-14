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

class PracticaComprobacion079Tests extends PruebasHttp {

    private static final UUID MODELO_OJO = UUID.fromString("00000000-0000-0000-0000-000000000101");

    @Test
    void autoguardadoMultipleNoFalla500YComprobacionIndividualPersisteBloqueaYReanuda() throws Exception {
        Cuenta docente = registrarDocente();
        Cuenta estudiante = registrar();
        autenticar(estudiante);

        JsonNode curso = crearCurso(docente, "Curso Práctica Comprobación 079.10.6.2");
        String cursoId = curso.required("id").asText();
        String rutaDocente = "/api/docente/cursos/" + cursoId;

        try {
            List<Map<String, Object>> preguntas = List.of(
                    preguntaSimple("¿Qué estructura enfoca la luz?", "El cristalino acomoda el enfoque."),
                    preguntaMultiple("¿Cuáles pertenecen al ojo humano?", 2, 2, 2),
                    preguntaVf("La retina convierte luz en impulsos nerviosos."));
            docente.sesion().json(docente.sesion().post(rutaDocente + "/practicas",
                    practica("Práctica Ojo 079.10.6.2", MODELO_OJO, 3, preguntas)), 201);

            JsonNode configExamen = docente.sesion().json(docente.sesion().cambiar("PUT", rutaDocente + "/examen",
                    Map.of("titulo", "Examen final 079.10.6.2", "instrucciones", "Responde las 20 preguntas.",
                            "tiempoLimiteMinutos", 30, "intentosPermitidos", 2,
                            "porcentajeAprobacion", 70, "version", 0)), 200);
            for (int i = 1; i <= 20; i++) {
                docente.sesion().json(docente.sesion().post(rutaDocente + "/examen/preguntas",
                        preguntaVf("Examen pregunta " + i)), 201);
            }
            JsonNode examenListo = docente.sesion().json(docente.sesion().get(rutaDocente + "/examen"), 200);
            docente.sesion().json(docente.sesion().post(rutaDocente + "/examen/finalizar",
                    Map.of("titulo", "Examen final 079.10.6.2", "instrucciones", "Responde las 20 preguntas.",
                            "tiempoLimiteMinutos", 30, "intentosPermitidos", 2,
                            "porcentajeAprobacion", 70, "version", examenListo.required("version").asLong())), 200);

            docente.sesion().json(docente.sesion().cambiar("PATCH", rutaDocente + "/estado",
                    Map.of("estado", "PUBLICADO", "version", curso.required("version").asLong())), 200);

            JsonNode invitacion = docente.sesion().json(docente.sesion().get(rutaDocente + "/invitacion"), 200);
            String codigo = invitacion.required("codigo").asText();
            estudiante.sesion().json(estudiante.sesion().post("/api/me/inscripciones", Map.of("codigo", codigo)), 201);

            JsonNode examenActivo = estudiante.sesion().json(
                    estudiante.sesion().post("/api/me/cursos/" + cursoId + "/examen/intentos/iniciar", Map.of()), 201);
            JsonNode primeraExamen = examenActivo.required("preguntas").get(0);
            assertThat(primeraExamen.path("explicacion").isMissingNode() || primeraExamen.path("explicacion").isNull()).isTrue();
            for (JsonNode op : primeraExamen.required("opciones")) {
                assertThat(op.path("correcta").isMissingNode() || op.path("correcta").isNull()).isTrue();
            }

            JsonNode intento = estudiante.sesion().json(
                    estudiante.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()), 201);
            String intentoId = intento.required("intentoId").asText();
            long version = intento.required("version").asLong();

            JsonNode pSimple = intento.required("preguntas").get(0);
            JsonNode pMultiple = intento.required("preguntas").get(1);
            JsonNode pVf = intento.required("preguntas").get(2);

            String pSimpleId = pSimple.required("preguntaId").asText();
            String pMultipleId = pMultiple.required("preguntaId").asText();
            String pVfId = pVf.required("preguntaId").asText();

            String simpleCorrecta = opcionPorTexto(pSimple, "Cristalino");
            String simpleIncorrecta = opcionPorTexto(pSimple, "Tímpano");
            String multCorrecta1 = opcionPorTexto(pMultiple, "Correcta 1");
            String multCorrecta2 = opcionPorTexto(pMultiple, "Correcta 2");
            String multIncorrecta1 = opcionPorTexto(pMultiple, "Incorrecta 1");
            String vfVerdadero = opcionPorTexto(pVf, "Verdadero");
            String vfFalso = opcionPorTexto(pVf, "Falso");

            JsonNode guardado1 = estudiante.sesion().json(estudiante.sesion().cambiar("PUT",
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId + "/respuestas",
                    Map.of("version", version, "respuestas", List.of(
                            Map.of("preguntaId", pMultipleId, "opcionIds", List.of(multCorrecta1, multCorrecta2))))), 200);
            version = guardado1.required("version").asLong();

            JsonNode guardado2 = estudiante.sesion().json(estudiante.sesion().cambiar("PUT",
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId + "/respuestas",
                    Map.of("version", version, "respuestas", List.of(
                            Map.of("preguntaId", pMultipleId, "opcionIds", List.of(multCorrecta1)),
                            Map.of("preguntaId", pSimpleId, "opcionIds", List.of(simpleCorrecta))))), 200);
            version = guardado2.required("version").asLong();

            JsonNode compSimple = estudiante.sesion().json(estudiante.sesion().post(
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId
                            + "/preguntas/" + pSimpleId + "/comprobar",
                    Map.of("version", version, "opcionIds", List.of(simpleCorrecta))), 200);
            version = compSimple.required("version").asLong();
            assertThat(compSimple.required("correcta").asBoolean()).isTrue();
            assertThat(compSimple.required("parcialmenteCorrecta").asBoolean()).isFalse();
            assertThat(new BigDecimal(compSimple.required("puntosObtenidos").asText())).isEqualByComparingTo("1.00");
            assertThat(compSimple.required("explicacion").asText()).contains("cristalino");

            estudiante.sesion().problema(estudiante.sesion().post(
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId
                            + "/preguntas/" + pSimpleId + "/comprobar",
                    Map.of("version", version, "opcionIds", List.of(simpleIncorrecta))), 409);

            JsonNode guardadoPostComp = estudiante.sesion().json(estudiante.sesion().cambiar("PUT",
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId + "/respuestas",
                    Map.of("version", version, "respuestas", List.of(
                            Map.of("preguntaId", pSimpleId, "opcionIds", List.of(simpleIncorrecta)),
                            Map.of("preguntaId", pVfId, "opcionIds", List.of(vfFalso))))), 200);
            version = guardadoPostComp.required("version").asLong();

            JsonNode compMultiple = estudiante.sesion().json(estudiante.sesion().post(
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId
                            + "/preguntas/" + pMultipleId + "/comprobar",
                    Map.of("version", version, "opcionIds", List.of(multCorrecta1))), 200);
            version = compMultiple.required("version").asLong();
            assertThat(compMultiple.required("correcta").asBoolean()).isFalse();
            assertThat(compMultiple.required("parcialmenteCorrecta").asBoolean()).isTrue();
            assertThat(new BigDecimal(compMultiple.required("puntosObtenidos").asText())).isEqualByComparingTo("1.00");

            JsonNode reanudado = estudiante.sesion().json(
                    estudiante.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()), 201);
            assertThat(reanudado.required("comprobadas").has(pSimpleId)).isTrue();
            assertThat(reanudado.required("comprobadas").has(pMultipleId)).isTrue();
            assertThat(reanudado.required("comprobadas").has(pVfId)).isFalse();
            assertThat(reanudado.required("respuestasGuardadas").required(pSimpleId).get(0).asText())
                    .isEqualTo(simpleCorrecta);

            JsonNode compVf = estudiante.sesion().json(estudiante.sesion().post(
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId
                            + "/preguntas/" + pVfId + "/comprobar",
                    Map.of("version", version, "opcionIds", List.of(vfFalso))), 200);
            version = compVf.required("version").asLong();
            assertThat(compVf.required("correcta").asBoolean()).isFalse();
            assertThat(compVf.required("parcialmenteCorrecta").asBoolean()).isFalse();
            assertThat(new BigDecimal(compVf.required("puntosObtenidos").asText())).isEqualByComparingTo("0.00");

            JsonNode resultado = estudiante.sesion().json(estudiante.sesion().post(
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId + "/entregar",
                    Map.of("version", version, "respuestas", List.of(
                            Map.of("preguntaId", pSimpleId, "opcionIds", List.of(simpleIncorrecta)),
                            Map.of("preguntaId", pMultipleId, "opcionIds", List.of(multIncorrecta1)),
                            Map.of("preguntaId", pVfId, "opcionIds", List.of(vfVerdadero))))), 200);
            assertThat(new BigDecimal(resultado.required("puntajeObtenido").asText())).isEqualByComparingTo("2.00");
            assertThat(new BigDecimal(resultado.required("puntajeMaximo").asText())).isEqualByComparingTo("4.00");

            JsonNode intento2 = estudiante.sesion().json(
                    estudiante.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()), 201);
            String intento2Id = intento2.required("intentoId").asText();
            long version2 = intento2.required("version").asLong();

            JsonNode g2 = estudiante.sesion().json(estudiante.sesion().cambiar("PUT",
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intento2Id + "/respuestas",
                    Map.of("version", version2, "respuestas", List.of(
                            Map.of("preguntaId", pSimpleId, "opcionIds", List.of(simpleCorrecta))))), 200);
            version2 = g2.required("version").asLong();

            JsonNode rechazo = estudiante.sesion().problema(estudiante.sesion().post(
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intento2Id + "/entregar",
                    Map.of("version", version2, "respuestas", List.of(
                            Map.of("preguntaId", pSimpleId, "opcionIds", List.of(simpleCorrecta))))), 409);
            assertThat(rechazo.required("code").asText()).isEqualTo("COMPROBACIONES_PENDIENTES");
            assertThat(rechazo.required("comprobacionesPendientes").asInt()).isEqualTo(1);
            assertThat(rechazo.required("primerIndicePendiente").asInt()).isEqualTo(0);

            estudiante.sesion().problema(estudiante.sesion().get(
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intento2Id + "/resultado"), 409);

            String expiraOriginal = examenActivo.required("expiraEn").asText();
            Cuenta otroEstudiante = registrar();
            autenticar(otroEstudiante);
            otroEstudiante.sesion().problema(otroEstudiante.sesion().post(
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intento2Id
                            + "/preguntas/" + pSimpleId + "/comprobar",
                    Map.of("version", version2, "opcionIds", List.of(simpleCorrecta))), 403);

            NavegadorDePrueba nuevaSesion = navegador();
            nuevaSesion.renovarCsrf();
            nuevaSesion.json(nuevaSesion.post("/api/auth/login", Map.of(
                    "email", estudiante.email(),
                    "password", estudiante.password(),
                    "retorno", "/cursos/" + cursoId + "/practica")), 200);
            nuevaSesion.renovarCsrf();

            JsonNode recuperado = nuevaSesion.json(
                    nuevaSesion.post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()), 201);
            assertThat(recuperado.required("intentoId").asText()).isEqualTo(intento2Id);
            assertThat(recuperado.required("respuestasGuardadas").required(pSimpleId).get(0).asText())
                    .isEqualTo(simpleCorrecta);

            JsonNode examenRecuperado = nuevaSesion.json(
                    nuevaSesion.post("/api/me/cursos/" + cursoId + "/examen/intentos/iniciar", Map.of()), 201);
            assertThat(examenRecuperado.required("intentoId").asText()).isEqualTo(examenActivo.required("intentoId").asText());
            assertThat(java.time.Instant.parse(examenRecuperado.required("expiraEn").asText())
                    .truncatedTo(java.time.temporal.ChronoUnit.SECONDS))
                    .isEqualTo(java.time.Instant.parse(expiraOriginal)
                            .truncatedTo(java.time.temporal.ChronoUnit.SECONDS));

            JsonNode comp2 = nuevaSesion.json(nuevaSesion.post(
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intento2Id
                            + "/preguntas/" + pSimpleId + "/comprobar",
                    Map.of("version", version2, "opcionIds", List.of(simpleCorrecta))), 200);
            version2 = comp2.required("version").asLong();

            JsonNode resConOmitidas = nuevaSesion.json(nuevaSesion.post(
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intento2Id + "/entregar",
                    Map.of("version", version2, "respuestas", List.of(
                            Map.of("preguntaId", pSimpleId, "opcionIds", List.of(simpleCorrecta))))), 200);
            assertThat(new BigDecimal(resConOmitidas.required("puntajeObtenido").asText())).isEqualByComparingTo("1.00");
            assertThat(resConOmitidas.required("preguntas").get(1).required("opcionesSeleccionadasIds")).isEmpty();

            nuevaSesion.problema(nuevaSesion.cambiar("PUT",
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intento2Id + "/respuestas",
                    Map.of("version", version2, "respuestas", List.of())), 409);

            String examenActId = examenRecuperado.required("actividadId").asText();
            String examenIntentoId = examenRecuperado.required("intentoId").asText();
            long examenVersion = examenRecuperado.required("version").asLong();
            JsonNode resExamen = nuevaSesion.json(nuevaSesion.post(
                    "/api/me/cursos/" + cursoId + "/examen/" + examenActId + "/intentos/" + examenIntentoId + "/entregar",
                    Map.of("version", examenVersion, "respuestas", List.of())), 200);
            assertThat(new BigDecimal(resExamen.required("puntajeObtenido").asText())).isEqualByComparingTo("0.00");
        } finally {
            sql.update("delete from intento_practica_curso where curso_id = ?", UUID.fromString(cursoId));
            sql.update("delete from intento_actividad where curso_id = ?", UUID.fromString(cursoId));
            sql.update("delete from inscripcion_curso where curso_id = ?", UUID.fromString(cursoId));
            sql.update("delete from invitacion_curso where curso_id = ?", UUID.fromString(cursoId));
            sql.update("delete from curso_actividad where curso_id = ?", UUID.fromString(cursoId));
            sql.update("delete from curso where id = ?", UUID.fromString(cursoId));
            sql.update("delete from actividad where id in (select id from recurso_educativo where docente_usuario_id = ?)", docente.id());
            sql.update("delete from recurso_educativo where docente_usuario_id = ?", docente.id());
        }
    }

    @Test
    void rechazaEntregaDePracticaDe20PreguntasCon10SinComprobarY10Comprobadas() throws Exception {
        Cuenta docente = registrarDocente();
        Cuenta estudiante = registrar();
        autenticar(estudiante);

        JsonNode curso = crearCurso(docente, "Curso 20 Preguntas 079.10.6.5");
        String cursoId = curso.required("id").asText();
        String rutaDocente = "/api/docente/cursos/" + cursoId;

        try {
            List<Map<String, Object>> veinte = new ArrayList<>();
            for (int i = 1; i <= 20; i++) {
                veinte.add(preguntaVf("Práctica 20 pregunta " + i));
            }
            docente.sesion().json(docente.sesion().post(rutaDocente + "/practicas",
                    practica("Práctica 20 preguntas", MODELO_OJO, 20, veinte)), 201);

            docente.sesion().json(docente.sesion().cambiar("PUT", rutaDocente + "/examen",
                    Map.of("titulo", "Examen 20", "instrucciones", "Responde.",
                            "tiempoLimiteMinutos", 30, "intentosPermitidos", 1,
                            "porcentajeAprobacion", 70, "version", 0)), 200);
            for (int i = 1; i <= 20; i++) {
                docente.sesion().json(docente.sesion().post(rutaDocente + "/examen/preguntas",
                        preguntaVf("Examen 20 pregunta " + i)), 201);
            }
            JsonNode exListo = docente.sesion().json(docente.sesion().get(rutaDocente + "/examen"), 200);
            docente.sesion().json(docente.sesion().post(rutaDocente + "/examen/finalizar",
                    Map.of("titulo", "Examen 20", "instrucciones", "Responde.",
                            "tiempoLimiteMinutos", 30, "intentosPermitidos", 1,
                            "porcentajeAprobacion", 70, "version", exListo.required("version").asLong())), 200);
            docente.sesion().json(docente.sesion().cambiar("PATCH", rutaDocente + "/estado",
                    Map.of("estado", "PUBLICADO", "version", curso.required("version").asLong())), 200);

            JsonNode inv = docente.sesion().json(docente.sesion().get(rutaDocente + "/invitacion"), 200);
            estudiante.sesion().json(estudiante.sesion().post("/api/me/inscripciones",
                    Map.of("codigo", inv.required("codigo").asText())), 201);

            JsonNode intento = estudiante.sesion().json(
                    estudiante.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()), 201);
            String intentoId = intento.required("intentoId").asText();
            long version = intento.required("version").asLong();

            List<Map<String, Object>> todasRespuestas = new ArrayList<>();
            for (int i = 0; i < 20; i++) {
                JsonNode p = intento.required("preguntas").get(i);
                todasRespuestas.add(Map.of(
                        "preguntaId", p.required("preguntaId").asText(),
                        "opcionIds", List.of(opcionPorTexto(p, "Verdadero"))));
            }
            JsonNode guardado = estudiante.sesion().json(estudiante.sesion().cambiar("PUT",
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId + "/respuestas",
                    Map.of("version", version, "respuestas", todasRespuestas)), 200);
            version = guardado.required("version").asLong();

            for (int i = 10; i < 20; i++) {
                JsonNode p = intento.required("preguntas").get(i);
                JsonNode comp = estudiante.sesion().json(estudiante.sesion().post(
                        "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId
                                + "/preguntas/" + p.required("preguntaId").asText() + "/comprobar",
                        Map.of("version", version, "opcionIds", List.of(opcionPorTexto(p, "Verdadero")))), 200);
                version = comp.required("version").asLong();
            }

            JsonNode rechazo = estudiante.sesion().problema(estudiante.sesion().post(
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId + "/entregar",
                    Map.of("version", version, "respuestas", todasRespuestas)), 409);
            assertThat(rechazo.required("code").asText()).isEqualTo("COMPROBACIONES_PENDIENTES");
            assertThat(rechazo.required("comprobacionesPendientes").asInt()).isEqualTo(10);
            assertThat(rechazo.required("primerIndicePendiente").asInt()).isEqualTo(0);

            for (int i = 0; i < 10; i++) {
                JsonNode p = intento.required("preguntas").get(i);
                JsonNode comp = estudiante.sesion().json(estudiante.sesion().post(
                        "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId
                                + "/preguntas/" + p.required("preguntaId").asText() + "/comprobar",
                        Map.of("version", version, "opcionIds", List.of(opcionPorTexto(p, "Verdadero")))), 200);
                version = comp.required("version").asLong();
            }

            JsonNode entregado = estudiante.sesion().json(estudiante.sesion().post(
                    "/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId + "/entregar",
                    Map.of("version", version, "respuestas", todasRespuestas)), 200);
            assertThat(entregado.required("correctas").asInt()).isEqualTo(20);
            assertThat(new BigDecimal(entregado.required("puntajeObtenido").asText())).isEqualByComparingTo("20.00");
        } finally {
            sql.update("delete from intento_practica_curso where curso_id = ?", UUID.fromString(cursoId));
            sql.update("delete from intento_actividad where curso_id = ?", UUID.fromString(cursoId));
            sql.update("delete from inscripcion_curso where curso_id = ?", UUID.fromString(cursoId));
            sql.update("delete from invitacion_curso where curso_id = ?", UUID.fromString(cursoId));
            sql.update("delete from curso_actividad where curso_id = ?", UUID.fromString(cursoId));
            sql.update("delete from curso where id = ?", UUID.fromString(cursoId));
            sql.update("delete from actividad where id in (select id from recurso_educativo where docente_usuario_id = ?)", docente.id());
            sql.update("delete from recurso_educativo where docente_usuario_id = ?", docente.id());
        }
    }

    private Cuenta registrarDocente() throws Exception {
        Cuenta docente = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE')", docente.id());
        autenticar(docente);
        return docente;
    }

    private JsonNode crearCurso(Cuenta docente, String nombre) throws Exception {
        return docente.sesion().json(docente.sesion().post("/api/docente/cursos",
                Map.of("nombre", nombre, "descripcion", "Curso de prueba 079.10.6.2",
                        "duracionSemanas", 2,
                        "seleccionesAnatomicas", List.of(Map.of("modeloId", MODELO_OJO.toString(), "estructuraIds", List.of())),
                        "version", 0)), 201);
    }

    private Map<String, Object> practica(String titulo, UUID modeloId, int objetivo, List<Map<String, Object>> preguntas) {
        Map<String, Object> body = new HashMap<>();
        body.put("titulo", titulo);
        body.put("descripcion", "Práctica formativa");
        body.put("tipoPractica", "QUIZ");
        body.put("modeloId", modeloId.toString());
        body.put("estructuraIds", List.of());
        body.put("version", 0);
        body.put("preguntas", preguntas);
        body.put("preguntasObjetivo", objetivo);
        return body;
    }

    private Map<String, Object> preguntaSimple(String enunciado, String explicacion) {
        return Map.of("tipo", "ALTERNATIVAS", "enunciado", enunciado,
                "explicacion", explicacion, "puntos", 1,
                "seleccionMultiple", false, "opciones", List.of(
                        Map.of("texto", "Cristalino", "correcta", true),
                        Map.of("texto", "Tímpano", "correcta", false),
                        Map.of("texto", "Fémur", "correcta", false)));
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
                "explicacion", "Explicación educativa múltiple", "puntos", puntos,
                "seleccionMultiple", true, "opciones", opciones);
    }

    private String opcionPorTexto(JsonNode pregunta, String texto) {
        for (JsonNode op : pregunta.required("opciones")) {
            if (texto.equals(op.required("texto").asText())) {
                return op.required("id").asText();
            }
        }
        throw new AssertionError("Opción no encontrada: " + texto);
    }
}
