package cl.anatomix;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ReutilizacionPracticas079Tests extends PruebasHttp {

    private static final UUID MODELO_OJO = UUID.fromString("00000000-0000-0000-0000-000000000101");

    @Test
    void cicloCompletoReutilizacionCopiasBibliotecaYProtecciones() throws Exception {
        Cuenta docente = registrarDocente();
        Cuenta otroDocente = registrarDocente();
        Cuenta estudiante = registrar();
        autenticar(estudiante);

        JsonNode curso1 = crearCurso(docente, "Curso Reutilización 1", List.of(MODELO_OJO));
        JsonNode curso2 = crearCurso(docente, "Curso Reutilización 2", List.of(MODELO_OJO));
        JsonNode curso3 = crearCurso(docente, "Curso Reutilización 3", List.of(MODELO_OJO));
        String ruta1 = "/api/docente/cursos/" + curso1.required("id").asText();
        String ruta2 = "/api/docente/cursos/" + curso2.required("id").asText();
        String ruta3 = "/api/docente/cursos/" + curso3.required("id").asText();

        // 1. Crear práctica desde curso -> CREADA, editable y disponible en Mi biblioteca
        JsonNode desdeCurso = docente.sesion().json(docente.sesion().post(ruta1 + "/practicas",
                practica("Práctica creada en curso", MODELO_OJO, 2,
                        List.of(preguntaVf("Base P1"), preguntaVf("Base P2")))), 201);
        String desdeCursoId = desdeCurso.required("id").asText();
        assertThat(desdeCurso.required("origenIncorporacion").asText()).isEqualTo("CREADA");
        assertThat(desdeCurso.required("disponibleBiblioteca").asBoolean()).isTrue();
        assertThat(desdeCurso.required("puedeEditar").asBoolean()).isTrue();
        assertThat(desdeCurso.required("compartida").asBoolean()).isFalse();

        // Editar práctica creada directamente desde el curso -> permitido
        Map<String, Object> edicionDirecta = new HashMap<>(practica("Práctica creada en curso", MODELO_OJO, 2,
                List.of(preguntaVf("Base P1 editada"), preguntaVf("Base P2"))));
        edicionDirecta.put("version", desdeCurso.required("version").asLong());
        JsonNode editadaDirecta = docente.sesion().json(docente.sesion().cambiar("PUT",
                ruta1 + "/practicas/" + desdeCursoId, edicionDirecta), 200);
        assertThat(editadaDirecta.required("preguntas").get(0).required("enunciado").asText())
                .isEqualTo("Base P1 editada");

        JsonNode miBiblioteca = docente.sesion().json(docente.sesion().get("/api/docente/actividades?size=50"), 200);
        assertThat(contieneId(miBiblioteca.required("items"), desdeCursoId)).isTrue();

        // 2. Retirar del curso -> permanece en Mi biblioteca y puede volver a incorporarse
        docente.sesion().json(docente.sesion().cambiar("DELETE", ruta1 + "/practicas/" + desdeCursoId, Map.of()), 204);
        assertThat(docente.sesion().json(docente.sesion().get(ruta1 + "/practicas"), 200)
                .required("totalElements").asInt()).isZero();
        JsonNode disponibles1 = docente.sesion().json(docente.sesion().get(ruta1 + "/practicas/disponibles"), 200);
        assertThat(contieneId(disponibles1.required("items"), desdeCursoId)).isTrue();

        // 3. Crear actividad en Mi biblioteca -> vincular en 1 curso borrador -> VINCULADA: NO editable desde el curso
        JsonNode actBib = docente.sesion().json(docente.sesion().post("/api/docente/actividades",
                Map.of("titulo", "Actividad original biblioteca",
                        "descripcion", "Descripción original",
                        "modeloId", MODELO_OJO.toString(),
                        "version", 0,
                        "preguntas", List.of(
                                preguntaVf("Original P1"),
                                preguntaVf("Original P2")))), 201);
        String actBibId = actBib.required("id").asText();

        JsonNode vinculadaC1 = docente.sesion().json(docente.sesion().post(ruta1 + "/practicas/asociar",
                Map.of("actividadIds", List.of(actBibId))), 201).get(0);
        assertThat(vinculadaC1.required("id").asText()).isEqualTo(actBibId);
        assertThat(vinculadaC1.required("origenIncorporacion").asText()).isEqualTo("VINCULADA");
        assertThat(vinculadaC1.required("compartida").asBoolean()).isFalse();
        assertThat(vinculadaC1.required("puedeEditar").asBoolean()).isFalse();
        assertThat(vinculadaC1.required("disponibleBiblioteca").asBoolean()).isTrue();

        // Backend rechaza edición de contenido de actividad vinculada aunque solo tenga 1 curso
        Map<String, Object> intentoEdicionVinculada = new HashMap<>(practica("No debe editar vinculada", MODELO_OJO, 2,
                List.of(preguntaVf("Alterada P1"), preguntaVf("Original P2"))));
        intentoEdicionVinculada.put("version", vinculadaC1.required("version").asLong());
        docente.sesion().problema(docente.sesion().cambiar("PUT",
                ruta1 + "/practicas/" + actBibId, intentoEdicionVinculada), 409);

        // Parámetros propios de la vinculación (orden) siguen funcionando en actividades vinculadas
        JsonNode reordenada = docente.sesion().json(docente.sesion().cambiar("PATCH",
                ruta1 + "/practicas/" + actBibId + "/orden", Map.of("orden", 1)), 200);
        assertThat(reordenada.required("orden").asInt()).isEqualTo(1);
        assertThat(reordenada.required("origenIncorporacion").asText()).isEqualTo("VINCULADA");

        // Edición desde Mi biblioteca está BLOQUEADA cuando está vinculada a 1+ cursos (079.4.7)
        JsonNode bibDetalle = docente.sesion().json(docente.sesion().get("/api/docente/actividades/" + actBibId), 200);
        assertThat(bibDetalle.required("puedeEditar").asBoolean()).isFalse();
        docente.sesion().problema(docente.sesion().cambiar("PUT", "/api/docente/actividades/" + actBibId,
                Map.of("titulo", "Actividad original biblioteca",
                        "descripcion", "Descripción original",
                        "modeloId", MODELO_OJO.toString(),
                        "version", bibDetalle.required("version").asLong(),
                        "preguntas", List.of(
                                preguntaVf("Original P1 ajustada"),
                                preguntaVf("Original P2")))), 409);

        // Una actividad sin cursos vinculados sí puede editarse desde Mi biblioteca
        JsonNode bibLibre = docente.sesion().json(docente.sesion().get("/api/docente/actividades/" + desdeCursoId), 200);
        assertThat(bibLibre.required("puedeEditar").asBoolean()).isTrue();
        docente.sesion().json(docente.sesion().cambiar("PUT", "/api/docente/actividades/" + desdeCursoId,
                Map.of("titulo", "Práctica creada en curso",
                        "descripcion", "Editada libre en biblioteca",
                        "modeloId", MODELO_OJO.toString(),
                        "version", bibLibre.required("version").asLong(),
                        "preguntas", List.of(
                                preguntaVf("Libre P1"),
                                preguntaVf("Libre P2")))), 200);

        // 4. Vincular la misma actividad en curso 2 -> compartida entre 2 cursos y vinculada
        JsonNode vinculadaC2 = docente.sesion().json(docente.sesion().post(ruta2 + "/practicas/asociar",
                Map.of("actividadIds", List.of(actBibId))), 201).get(0);
        assertThat(vinculadaC2.required("origenIncorporacion").asText()).isEqualTo("VINCULADA");
        assertThat(vinculadaC2.required("compartida").asBoolean()).isTrue();
        assertThat(vinculadaC2.required("puedeEditar").asBoolean()).isFalse();
        assertThat(vinculadaC2.required("cantidadCursosVinculados").asInt()).isEqualTo(2);

        // 5. Desde curso 2, "Personalizar para este curso" crea copia atómica con título limpio (sin "(copia)")
        JsonNode copiaDesdeVinculo = docente.sesion().json(docente.sesion().post(
                ruta2 + "/practicas/" + actBibId + "/copiar",
                Map.of("guardarEnBiblioteca", false)), 201);
        String copiaC2Id = copiaDesdeVinculo.required("id").asText();
        assertThat(copiaC2Id).isNotEqualTo(actBibId);
        assertThat(copiaDesdeVinculo.required("titulo").asText()).isEqualTo("Actividad original biblioteca");
        assertThat(copiaDesdeVinculo.required("origenIncorporacion").asText()).isEqualTo("COPIA");
        assertThat(copiaDesdeVinculo.required("disponibleBiblioteca").asBoolean()).isFalse();
        assertThat(copiaDesdeVinculo.required("puedeEditar").asBoolean()).isTrue();
        assertThat(copiaDesdeVinculo.required("compartida").asBoolean()).isFalse();
        assertThat(copiaDesdeVinculo.required("cantidadPreguntas").asInt()).isEqualTo(2);

        // Regla 079.4.6/079.4.7: intentar guardar en Mi biblioteca con nombre ya existente -> 409 Conflict sin sufijos automáticos
        JsonNode errDuplicado = docente.sesion().problema(docente.sesion().cambiar("PATCH",
                ruta2 + "/practicas/" + copiaC2Id + "/biblioteca", Map.of()), 409);
        assertThat(errDuplicado.path("detail").asText()).contains("Ya existe una actividad con este nombre");

        // También bloquea "Guardar y retirar" con nombre duplicado SIN retirar la práctica del curso
        docente.sesion().problema(docente.sesion().cambiar("DELETE",
                ruta2 + "/practicas/" + copiaC2Id + "?guardarEnBiblioteca=true", Map.of()), 409);
        assertThat(docente.sesion().json(docente.sesion().get(ruta2 + "/practicas"), 200)
                .required("totalElements").asInt()).isEqualTo(1);

        // Regla educativa: no permite incorporar segunda práctica del mismo modelo en curso 2
        docente.sesion().problema(docente.sesion().post(ruta2 + "/practicas/asociar",
                Map.of("actividadIds", List.of(desdeCursoId), "modoIncorporacion", "COPIA", "guardarEnBiblioteca", false)), 409);

        // Editar las 2 preguntas de la copia -> la actividad original permanece intacta
        Map<String, Object> edicionCopia = new HashMap<>(practica("Versión personalizada curso 2", MODELO_OJO, 2,
                List.of(preguntaVf("Personalizada P1"), preguntaVf("Personalizada P2"))));
        edicionCopia.put("version", copiaDesdeVinculo.required("version").asLong());
        JsonNode copiaEditada = docente.sesion().json(docente.sesion().cambiar("PUT",
                ruta2 + "/practicas/" + copiaC2Id, edicionCopia), 200);

        JsonNode originalPostEdicion = docente.sesion().json(docente.sesion().get(ruta1 + "/practicas/" + actBibId), 200);
        assertThat(originalPostEdicion.required("titulo").asText()).isEqualTo("Actividad original biblioteca");
        assertThat(originalPostEdicion.required("preguntas").get(0).required("enunciado").asText())
                .isEqualTo("Original P1");
        assertThat(originalPostEdicion.required("origenIncorporacion").asText()).isEqualTo("VINCULADA");
        assertThat(originalPostEdicion.required("puedeEditar").asBoolean()).isFalse();

        // Copia exclusiva NO aparece en Mi biblioteca ni en /disponibles de curso 3
        JsonNode bibSinCopia = docente.sesion().json(docente.sesion().get("/api/docente/actividades?size=50"), 200);
        assertThat(contieneId(bibSinCopia.required("items"), copiaC2Id)).isFalse();
        JsonNode dispC3Antes = docente.sesion().json(docente.sesion().get(ruta3 + "/practicas/disponibles"), 200);
        assertThat(contieneId(dispC3Antes.required("items"), copiaC2Id)).isFalse();

        // Autorización: otro docente no puede copiar ni guardar en biblioteca ni retirar
        otroDocente.sesion().problema(otroDocente.sesion().cambiar("PATCH",
                ruta2 + "/practicas/" + copiaC2Id + "/biblioteca", Map.of()), 403);
        otroDocente.sesion().problema(otroDocente.sesion().post(
                ruta1 + "/practicas/" + actBibId + "/copiar", Map.of("guardarEnBiblioteca", false)), 403);

        // 6. Guardar la copia en Mi biblioteca NO cambia su permiso de edición (sigue COPIA y puedeEditar=true)
        JsonNode guardadaEnBib = docente.sesion().json(docente.sesion().cambiar("PATCH",
                ruta2 + "/practicas/" + copiaC2Id + "/biblioteca", Map.of()), 200);
        assertThat(guardadaEnBib.required("id").asText()).isEqualTo(copiaC2Id);
        assertThat(guardadaEnBib.required("disponibleBiblioteca").asBoolean()).isTrue();
        assertThat(guardadaEnBib.required("origenIncorporacion").asText()).isEqualTo("COPIA");
        assertThat(guardadaEnBib.required("puedeEditar").asBoolean()).isTrue();

        // Comprobar persistencia tras recarga (GET) y edición posterior a guardar en biblioteca
        JsonNode recargadaC2 = docente.sesion().json(docente.sesion().get(ruta2 + "/practicas/" + copiaC2Id), 200);
        assertThat(recargadaC2.required("origenIncorporacion").asText()).isEqualTo("COPIA");
        assertThat(recargadaC2.required("puedeEditar").asBoolean()).isTrue();
        Map<String, Object> edicionPostBib = new HashMap<>(practica("Versión personalizada curso 2", MODELO_OJO, 2,
                List.of(preguntaVf("Personalizada P1 v2"), preguntaVf("Personalizada P2"))));
        edicionPostBib.put("version", copiaEditada.required("version").asLong() + 1);
        docente.sesion().json(docente.sesion().cambiar("PUT",
                ruta2 + "/practicas/" + copiaC2Id, edicionPostBib), 200);

        // Llamada idempotente repetida no duplica ni falla
        JsonNode guardadaIdempotente = docente.sesion().json(docente.sesion().cambiar("PATCH",
                ruta2 + "/practicas/" + copiaC2Id + "/biblioteca", Map.of()), 200);
        assertThat(guardadaIdempotente.required("id").asText()).isEqualTo(copiaC2Id);

        JsonNode bibConCopia = docente.sesion().json(docente.sesion().get("/api/docente/actividades?size=50"), 200);
        assertThat(contieneId(bibConCopia.required("items"), copiaC2Id)).isTrue();
        JsonNode dispC3Despues = docente.sesion().json(docente.sesion().get(ruta3 + "/practicas/disponibles"), 200);
        assertThat(contieneId(dispC3Despues.required("items"), copiaC2Id)).isTrue();

        // 7. Incorporar desde Mi biblioteca en curso 3 usando modo COPIA sin guardar -> retirar sin guardar elimina huérfana
        JsonNode copiaC3 = docente.sesion().json(docente.sesion().post(ruta3 + "/practicas/asociar",
                Map.of("actividadIds", List.of(copiaC2Id),
                        "modoIncorporacion", "COPIA",
                        "guardarEnBiblioteca", false)), 201).get(0);
        String copiaC3Id = copiaC3.required("id").asText();
        assertThat(copiaC3Id).isNotEqualTo(copiaC2Id);
        assertThat(copiaC3.required("disponibleBiblioteca").asBoolean()).isFalse();

        docente.sesion().json(docente.sesion().cambiar("DELETE",
                ruta3 + "/practicas/" + copiaC3Id + "?guardarEnBiblioteca=false", Map.of()), 204);
        String estadoHuerfana = sql.queryForObject(
                "select estado from recurso_educativo where id = ?", String.class, UUID.fromString(copiaC3Id));
        assertThat(estadoHuerfana).isEqualTo("ELIMINADA");

        // 8. Incorporar copia exclusiva -> guardar y retirar resolviendo nombre duplicado en la misma operación transaccional
        JsonNode copiaC3Guardable = docente.sesion().json(docente.sesion().post(ruta3 + "/practicas/asociar",
                Map.of("actividadIds", List.of(copiaC2Id),
                        "modoIncorporacion", "COPIA",
                        "guardarEnBiblioteca", false)), 201).get(0);
        String copiaC3GuardableId = copiaC3Guardable.required("id").asText();

        // Con nombre repetido falla al intentar guardar y retirar y NO retira la práctica
        docente.sesion().problema(docente.sesion().cambiar("DELETE",
                ruta3 + "/practicas/" + copiaC3GuardableId + "?guardarEnBiblioteca=true", Map.of()), 409);
        assertThat(docente.sesion().json(docente.sesion().get(ruta3 + "/practicas"), 200)
                .required("totalElements").asInt()).isEqualTo(1);

        // Renombrar y guardar+retirar en una sola operación atómica -> conserva UUID, aparece en Mi biblioteca y retira del curso
        docente.sesion().json(docente.sesion().cambiar("DELETE",
                ruta3 + "/practicas/" + copiaC3GuardableId + "?guardarEnBiblioteca=true&titulo=Versi%C3%B3n%20curso%203", Map.of()), 204);
        JsonNode bibFinal = docente.sesion().json(docente.sesion().get("/api/docente/actividades?size=50"), 200);
        assertThat(contieneId(bibFinal.required("items"), copiaC3GuardableId)).isTrue();

        // 9. Incorporar copia con guardarEnBiblioteca=true con título ya existente en Mi biblioteca -> bloqueado 409
        docente.sesion().problema(docente.sesion().post(ruta3 + "/practicas/asociar",
                Map.of("actividadIds", List.of(actBibId),
                        "modoIncorporacion", "COPIA",
                        "guardarEnBiblioteca", true)), 409);

        // 10. Curso publicado bloquea reemplazar por copia y retirar práctica
        publicarCursoConExamen(docente, curso1);
        docente.sesion().problema(docente.sesion().post(
                ruta1 + "/practicas/" + actBibId + "/copiar", Map.of("guardarEnBiblioteca", false)), 409);
        docente.sesion().problema(docente.sesion().cambiar("DELETE",
                ruta1 + "/practicas/" + actBibId, Map.of()), 409);
    }

    private void publicarCursoConExamen(Cuenta docente, JsonNode curso) throws Exception {
        String ruta = "/api/docente/cursos/" + curso.required("id").asText();
        JsonNode config = docente.sesion().json(docente.sesion().cambiar("PUT", ruta + "/examen",
                Map.of("titulo", "Examen final", "instrucciones", "Responde todo.",
                        "tiempoLimiteMinutos", 30, "intentosPermitidos", 2,
                        "porcentajeAprobacion", 60, "version", 0)), 200);
        long versionExamen = config.required("version").asLong();
        for (int i = 1; i <= 20; i++) {
            JsonNode ex = docente.sesion().json(docente.sesion().post(
                    ruta + "/examen/preguntas", preguntaVf("Pregunta examen " + i)), 201);
            versionExamen = ex.required("version").asLong();
        }
        docente.sesion().json(docente.sesion().post(ruta + "/examen/finalizar",
                Map.of("titulo", "Examen final", "instrucciones", "Responde todo.",
                        "tiempoLimiteMinutos", 30, "intentosPermitidos", 2,
                        "porcentajeAprobacion", 60, "version", versionExamen)), 200);
        docente.sesion().json(docente.sesion().cambiar("PATCH", ruta + "/estado",
                Map.of("estado", "PUBLICADO", "version", curso.required("version").asLong())), 200);
    }

    private boolean contieneId(JsonNode items, String id) {
        for (JsonNode item : items) {
            if (id.equals(item.path("id").asText())) return true;
        }
        return false;
    }

    private Cuenta registrarDocente() throws Exception {
        Cuenta docente = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE')", docente.id());
        autenticar(docente);
        return docente;
    }

    private JsonNode crearCurso(Cuenta docente, String nombre, List<UUID> modelos) throws Exception {
        List<Map<String, Object>> selecciones = modelos.stream()
                .map(id -> Map.<String, Object>of("modeloId", id.toString(), "estructuraIds", List.of()))
                .toList();
        return docente.sesion().json(docente.sesion().post("/api/docente/cursos",
                Map.of("nombre", nombre, "descripcion", "Curso de prueba 079.4.4",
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
}
