package cl.anatomix;

import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaCrearIn;
import cl.anatomix.service.FichaAsignadaService;
import cl.anatomix.service.PurgaPapeleraService;
import com.fasterxml.jackson.databind.JsonNode;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RollbackYPurgaD18Eva2Tests extends PruebasHttp {

    @Autowired
    FichaAsignadaService fichaService;

    @Autowired
    PurgaPapeleraService purgaService;

    @Autowired
    TransactionTemplate txTemplate;

    @Test
    void rollbackRealEnOperacionCompuestaYPurgaAisladaD18PreservaCompartidosYAuditoria() throws Exception {
        Cuenta docente = crearDocenteAprobado();
        Cuenta estudiante = registrar();
        autenticar(estudiante);

        UUID unidadOjoId = sql.queryForObject(
                "select id from unidad_anatomica where slug = 'ojo-humano'", UUID.class);

        // 1. Actividad reutilizable en biblioteca docente (debe sobrevivir a la purga D18).
        JsonNode actividadCompartida = docente.sesion().json(docente.sesion().post("/api/docente/actividades", Map.of(
                "titulo", "Actividad biblioteca compartida D18",
                "descripcion", "Recurso reutilizable entre cursos.",
                "version", 0,
                "preguntas", List.of(Map.of(
                        "enunciado", "¿Qué estructura enfoca la luz hacia la retina?",
                        "explicacion", "El cristalino acomoda el enfoque.",
                        "puntos", 10,
                        "opciones", List.of(
                                Map.of("texto", "Cristalino", "correcta", true),
                                Map.of("texto", "Esclerótica", "correcta", false),
                                Map.of("texto", "Coroides", "correcta", false),
                                Map.of("texto", "Pupila", "correcta", false)))))), 201);
        UUID actividadId = UUID.fromString(actividadCompartida.required("id").asText());

        // 2. Curso protegido con estudiante + Curso 1 (vencido > 168 h), Curso 2 (no vencido < 168 h) y Curso 3 (restaurado).
        UUID cursoProtegidoId = crearYPublicarCurso(docente, "Curso Protegido Con Estudiante");
        UUID cursoVencidoId = crearYPublicarCurso(docente, "Curso Vencido D18");
        UUID cursoVigentePapeleraId = crearYPublicarCurso(docente, "Curso Reciente Papelera");
        UUID cursoRestauradoId = crearYPublicarCurso(docente, "Curso Restaurado D18");

        docente.sesion().json(docente.sesion().post("/api/docente/cursos/" + cursoVencidoId + "/practicas/asociar",
                Map.of("actividadIds", List.of(actividadId))), 201);

        String codigoProtegido = docente.sesion().json(
                docente.sesion().get("/api/docente/cursos/" + cursoProtegidoId + "/invitacion"), 200)
                .required("codigo").asText();
        UUID inscripcionProtegidaId = UUID.fromString(estudiante.sesion().json(
                estudiante.sesion().post("/api/me/inscripciones", Map.of("codigo", codigoProtegido)), 201)
                .required("inscripcionId").asText());

        // 3. Prueba de ROLLBACK REAL: operación compuesta falla tras crear FichaAsignada + Auditoría -> 0 filas parciales.
        String tituloRollback = "Ficha que debe revertirse por rollback";
        assertThatThrownBy(() -> txTemplate.executeWithoutResult(status -> {
            fichaService.crear(docente.id(), inscripcionProtegidaId, new FichaAsignadaCrearIn(
                    tituloRollback,
                    "<p>Contenido válido para comprobar atomicidad transaccional completa.</p>",
                    unidadOjoId,
                    null,
                    true));
            throw new IllegalStateException("Fallo controlado tras persistir ficha y auditoría");
        })).isInstanceOf(IllegalStateException.class);

        Integer recursosParciales = sql.queryForObject(
                "select count(*) from recurso_educativo where titulo = ?", Integer.class, tituloRollback);
        Integer fichasParciales = sql.queryForObject(
                "select count(*) from ficha_asignada where inscripcion_id = ?", Integer.class, inscripcionProtegidaId);
        Integer auditoriasParciales = sql.queryForObject(
                "select count(*) from auditoria_ficha_asignada where curso_id = ?", Integer.class, cursoProtegidoId);
        assertThat(recursosParciales).isZero();
        assertThat(fichasParciales).isZero();
        assertThat(auditoriasParciales).isZero();

        // 4. Curso con estudiante inscrito queda protegido contra envío a papelera (079.7.1 -> 409 Conflict).
        JsonNode fichaProtegida = docente.sesion().json(docente.sesion().post(
                "/api/docente/estudiantes/" + inscripcionProtegidaId + "/fichas", Map.of(
                        "titulo", "Ficha en curso protegido",
                        "contenido", "<p>Material de apoyo de un curso con historial académico.</p>",
                        "publicar", true)), 201);
        UUID fichaProtegidaId = UUID.fromString(fichaProtegida.required("id").asText());
        var respProtegido = docente.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoProtegidoId + "?version=1", Map.of());
        assertThat(respProtegido.statusCode()).isEqualTo(409);

        // Recurso exclusivo (video) en Curso 1 elegible para papelera y purga D18.
        JsonNode videoExclusivo = docente.sesion().json(docente.sesion().post(
                "/api/docente/cursos/" + cursoVencidoId + "/recursos/videos", Map.of(
                        "titulo", "Video exclusivo del curso vencido",
                        "descripcion", "Recurso exclusivo a purgar con D18.",
                        "urlYoutube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                        "version", 0)), 201);
        UUID videoExclusivoId = UUID.fromString(videoExclusivo.required("id").asText());

        // 5. Enviar los 3 cursos sin historial a papelera; restaurar Curso 3; envejecer solo Curso 1 (> 168 h).
        enviarAPapelera(docente, cursoVencidoId);
        enviarAPapelera(docente, cursoVigentePapeleraId);
        enviarAPapelera(docente, cursoRestauradoId);

        docente.sesion().json(docente.sesion().post(
                "/api/docente/cursos/" + cursoRestauradoId + "/restaurar", Map.of("version", 2)), 200);

        Instant hace200Horas = Instant.now().minus(200, ChronoUnit.HOURS);
        Instant hace12Horas = Instant.now().minus(12, ChronoUnit.HOURS);
        sql.update("update curso set eliminado_en = ? where id = ?", Timestamp.from(hace200Horas), cursoVencidoId);
        sql.update("update curso set eliminado_en = ? where id = ?", Timestamp.from(hace12Horas), cursoVigentePapeleraId);
        docente.sesion().problema(docente.sesion().post(
                "/api/docente/cursos/" + cursoVencidoId + "/restaurar", Map.of("version", 2)), 409);

        // 6. Ejecutar purga D18 aislada con corte = ahora - 168 h.
        Instant corte = Instant.now().minus(168, ChronoUnit.HOURS);
        List<UUID> vencidos = purgaService.buscarCursosVencidos(corte, 20);
        assertThat(vencidos).containsExactly(cursoVencidoId);

        var resultadoVencido = purgaService.purgarCursoSiVencido(cursoVencidoId, corte);
        assertThat(resultadoVencido.purgado()).isTrue();

        // Reintento idempotente sobre el mismo ID y sobre curso no vencido / restaurado / protegido -> no purga nada.
        assertThat(purgaService.purgarCursoSiVencido(cursoVencidoId, corte).purgado()).isFalse();
        assertThat(purgaService.purgarCursoSiVencido(cursoVigentePapeleraId, corte).purgado()).isFalse();
        assertThat(purgaService.purgarCursoSiVencido(cursoRestauradoId, corte).purgado()).isFalse();
        assertThat(purgaService.purgarCursoSiVencido(cursoProtegidoId, corte).purgado()).isFalse();

        // 7. Verificaciones físicas D18:
        assertThat(sql.queryForObject("select count(*) from curso where id = ?", Integer.class, cursoVencidoId)).isZero();
        assertThat(sql.queryForObject("select count(*) from recurso_curso where id = ?", Integer.class, videoExclusivoId)).isZero();

        // Conservados: curso protegido con su inscripción y ficha, curso no vencido, curso restaurado, actividad compartida, usuarios y auditoría obligatoria.
        assertThat(sql.queryForObject("select count(*) from curso where id = ?", Integer.class, cursoProtegidoId)).isEqualTo(1);
        assertThat(sql.queryForObject("select count(*) from inscripcion_curso where id = ?", Integer.class, inscripcionProtegidaId)).isEqualTo(1);
        assertThat(sql.queryForObject("select count(*) from ficha_asignada where id = ?", Integer.class, fichaProtegidaId)).isEqualTo(1);
        assertThat(sql.queryForObject("select count(*) from curso where id = ?", Integer.class, cursoVigentePapeleraId)).isEqualTo(1);
        assertThat(sql.queryForObject("select estado from curso where id = ?", String.class, cursoRestauradoId)).isEqualTo("BORRADOR");
        assertThat(sql.queryForObject("select count(*) from actividad where id = ?", Integer.class, actividadId)).isEqualTo(1);
        assertThat(sql.queryForObject("select count(*) from usuario where id in (?, ?)", Integer.class, docente.id(), estudiante.id())).isEqualTo(2);
        assertThat(sql.queryForObject(
                "select count(*) from auditoria_papelera_curso where curso_id = ? and accion = 'PURGADO_D18'",
                Integer.class, cursoVencidoId)).isEqualTo(1);

        String rutaManual = "/api/docente/cursos/" + cursoVigentePapeleraId + "/eliminar-definitivamente";
        docente.sesion().problema(docente.sesion().post(rutaManual, Map.of("version", 1)), 409);
        estudiante.sesion().problema(estudiante.sesion().post(rutaManual, Map.of("version", 2)), 403);
        assertThat(docente.sesion().post(rutaManual, Map.of("version", 2)).statusCode()).isEqualTo(204);
        assertThat(sql.queryForObject("select count(*) from curso where id = ?", Integer.class, cursoVigentePapeleraId)).isZero();
        assertThat(sql.queryForObject("select count(*) from auditoria_papelera_curso where curso_id = ? and actor_usuario_id = ? and accion = 'PURGADO_D18'",
                Integer.class, cursoVigentePapeleraId, docente.id())).isEqualTo(1);
    }

    private UUID crearYPublicarCurso(Cuenta docente, String nombre) throws Exception {
        JsonNode curso = docente.sesion().json(docente.sesion().post("/api/docente/cursos", Map.of(
                "nombre", nombre,
                "descripcion", "Descripción de prueba aislada.",
                "duracionSemanas", 4,
                "seleccionesAnatomicas", List.of(),
                "version", 0)), 201);
        UUID id = UUID.fromString(curso.required("id").asText());
        sql.update("update curso set version_regla_educativa = 1 where id = ?", id);
        docente.sesion().json(docente.sesion().cambiar("PATCH", "/api/docente/cursos/" + id + "/estado",
                Map.of("estado", "PUBLICADO", "version", 0)), 200);
        return id;
    }

    private void enviarAPapelera(Cuenta docente, UUID cursoId) throws Exception {
        var resp = docente.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoId + "?version=1", Map.of());
        assertThat(resp.statusCode()).isEqualTo(204);
    }

    private Cuenta crearDocenteAprobado() throws Exception {
        Cuenta cuenta = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE') on conflict do nothing", cuenta.id());
        autenticar(cuenta);
        return cuenta;
    }
}
