package cl.anatomix;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class ActividadTests extends PruebasHttp {
    private Map<String, Object> entrada(String titulo, long version) {
        List<Map<String, Object>> preguntas = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            List<Map<String, Object>> opciones = new ArrayList<>();
            for (int j = 0; j < 4; j++) opciones.add(Map.of("texto", "Opción " + i + "-" + j, "correcta", j == 1));
            preguntas.add(Map.of("enunciado", "Pregunta " + i, "explicacion", "Explicación " + i,
                    "puntos", new BigDecimal("2.00"), "opciones", opciones));
        }
        return Map.of("titulo", titulo, "descripcion", "Repaso del ojo humano", "version", version,
                "preguntas", preguntas);
    }

    private Cuenta docente() throws Exception {
        Cuenta cuenta = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE')", cuenta.id());
        autenticar(cuenta);
        return cuenta;
    }

    @Test
    void crudPublicacionEntregaYPersistenciaConPermisos() throws Exception {
        Cuenta docente = docente(); Cuenta otro = docente(); Cuenta estudiante = registrar(); autenticar(estudiante);
        var anonimo = navegador();
        anonimo.problema(anonimo.get("/api/actividades/publicadas"), 401);
        estudiante.sesion().problema(estudiante.sesion().post("/api/docente/actividades", entrada("Ajena", 0)), 403);

        var navegador = docente.sesion();
        JsonNode creada = navegador.json(navegador.post("/api/docente/actividades", entrada("Ojo prueba", 0)), 201);
        UUID id = UUID.fromString(creada.required("id").asText());
        assertThat(creada.path("estado").asText()).isEqualTo("BORRADOR");
        estudiante.sesion().problema(estudiante.sesion().get("/api/actividades/" + id), 403);
        otro.sesion().problema(otro.sesion().get("/api/docente/actividades/" + id), 403);
        navegador.problema(navegador.post("/api/docente/actividades", entrada("Ojo prueba", 0)), 409);
        assertThat(navegador.json(navegador.get("/api/docente/actividades?q=Ojo&estado=BORRADOR&page=0&size=1&sort=titulo,asc"), 200)
                .path("totalElements").asInt()).isEqualTo(1);

        long version = creada.path("version").asLong();
        JsonNode editada = navegador.json(navegador.cambiar("PUT", "/api/docente/actividades/" + id,
                entrada("Ojo editado", version)), 200);
        assertThat(navegador.json(navegador.get("/api/docente/actividades?q=Ojo%20editado"), 200)
                .path("items").get(0).path("titulo").asText()).isEqualTo("Ojo editado");
        version = editada.path("version").asLong();
        navegador.problema(navegador.cambiar("PATCH", "/api/docente/actividades/" + id + "/publicacion",
                Map.of("version", version - 1, "publicada", true)), 409);
        JsonNode publicada = navegador.json(navegador.cambiar("PATCH", "/api/docente/actividades/" + id + "/publicacion",
                Map.of("version", version, "publicada", true)), 200);
        assertThat(estudiante.sesion().json(estudiante.sesion().get("/api/actividades/publicadas?q=Ojo%20editado"), 200)
                .path("totalElements").asInt()).isEqualTo(1);
        JsonNode publica = estudiante.sesion().json(estudiante.sesion().get("/api/actividades/" + id), 200);
        assertThat(publica.toString()).doesNotContain("correcta\":true", "Explicación");

        List<Map<String, String>> respuestas = new ArrayList<>();
        for (JsonNode pregunta : publica.path("preguntas")) respuestas.add(Map.of("preguntaId", pregunta.path("id").asText(),
                "opcionId", pregunta.path("opciones").get(1).path("id").asText()));
        var entrega = estudiante.sesion().json(estudiante.sesion().post("/api/actividades/" + id + "/intentos",
                Map.of("respuestas", respuestas)), 201);
        assertThat(entrega.path("puntaje").decimalValue()).isEqualByComparingTo("6.00");
        assertThat(sql.queryForObject("select usuario_id from intento_actividad where id=?", UUID.class,
                UUID.fromString(entrega.path("id").asText()))).isEqualTo(estudiante.id());
        assertThat(sql.queryForObject("select count(*) from respuesta_intento where intento_id=?", Integer.class,
                UUID.fromString(entrega.path("id").asText()))).isEqualTo(3);
        estudiante.sesion().problema(estudiante.sesion().post("/api/actividades/" + id + "/intentos",
                Map.of("respuestas", respuestas)), 409);

        navegador.json(navegador.cambiar("PATCH", "/api/docente/actividades/" + id + "/publicacion",
                Map.of("version", publicada.path("version").asLong(), "publicada", false)), 200);
        // Con entregas registradas, la eliminación se bloquea (409) para preservar el historial académico.
        navegador.problema(navegador.cambiar("DELETE", "/api/docente/actividades/" + id, Map.of()), 409);
        assertThat(sql.queryForObject("select count(*) from intento_actividad where actividad_id=?", Integer.class, id))
                .isEqualTo(1);
        var desechable = navegador.json(navegador.post("/api/docente/actividades",
                Map.of("titulo", "Actividad sin entregas", "descripcion", "Eliminable", "version", 0,
                        "preguntas", List.of())), 201);
        navegador.json(navegador.cambiar("DELETE", "/api/docente/actividades/" + desechable.path("id").asText(), Map.of()), 204);
        estudiante.sesion().problema(estudiante.sesion().get("/api/actividades/" + id), 403);
    }

    @Test
    void validacionesYRechazoDeRespuestasManipuladas() throws Exception {
        Cuenta docente = docente(); Cuenta estudiante = registrar(); autenticar(estudiante);
        var navegador = docente.sesion();
        var borrador = navegador.json(navegador.post("/api/docente/actividades",
                Map.of("titulo", "Borrador incompleto", "descripcion", "Repaso", "version", 0,
                        "preguntas", List.of())), 201);
        UUID incompleta = UUID.fromString(borrador.path("id").asText());
        navegador.problema(navegador.cambiar("PATCH", "/api/docente/actividades/" + incompleta + "/publicacion",
                Map.of("publicada", true)), 400);
        navegador.problema(navegador.cambiar("PATCH", "/api/docente/actividades/" + incompleta + "/publicacion",
                Map.of("version", borrador.path("version").asLong(), "publicada", true)), 409);

        var datos = new HashMap<String, Object>(entrada("Validación", 0));
        @SuppressWarnings("unchecked") var preguntas = (List<Map<String, Object>>) datos.get("preguntas");
        var primera = new HashMap<>(preguntas.get(0));
        @SuppressWarnings("unchecked") var opciones = new ArrayList<>((List<Map<String, Object>>) primera.get("opciones"));
        opciones.set(0, Map.of("texto", "Opción 0-0", "correcta", true));
        primera.put("opciones", opciones); preguntas.set(0, primera);
        navegador.problema(navegador.post("/api/docente/actividades", datos), 400);

        var completa = navegador.json(navegador.post("/api/docente/actividades", entrada("Válida", 0)), 201);
        UUID id = UUID.fromString(completa.path("id").asText());
        navegador.json(navegador.cambiar("PATCH", "/api/docente/actividades/" + id + "/publicacion",
                Map.of("version", completa.path("version").asLong(), "publicada", true)), 200);
        var publica = estudiante.sesion().json(estudiante.sesion().get("/api/actividades/" + id), 200);
        var respuestas = new ArrayList<Map<String, String>>();
        for (JsonNode pregunta : publica.path("preguntas")) respuestas.add(Map.of("preguntaId", pregunta.path("id").asText(),
                "opcionId", pregunta.path("opciones").get(0).path("id").asText()));
        respuestas.set(0, Map.of("preguntaId", publica.path("preguntas").get(0).path("id").asText(),
                "opcionId", UUID.randomUUID().toString()));
        estudiante.sesion().problema(estudiante.sesion().post("/api/actividades/" + id + "/intentos",
                Map.of("respuestas", respuestas)), 400);
        assertThat(sql.queryForObject("select count(*) from intento_actividad where actividad_id=?", Integer.class, id))
                .isZero();
    }
}
