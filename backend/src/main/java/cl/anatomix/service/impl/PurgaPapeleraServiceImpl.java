package cl.anatomix.service.impl;

import cl.anatomix.config.PapeleraD18Properties;
import cl.anatomix.entity.ArchivoPendientePurga;
import cl.anatomix.entity.AuditoriaPapeleraCurso;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.RecursoCurso;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.ArchivoPendientePurgaRepository;
import cl.anatomix.repository.AuditoriaPapeleraCursoRepository;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.RecursoCursoRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.AlmacenamientoMaterialesService;
import cl.anatomix.service.PurgaPapeleraService;
import jakarta.persistence.EntityManager;
import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA/SQL de {@link PurgaPapeleraService} para la purga definitiva D18.
 *
 * <p>Serializa la purga frente a restauraciones docentes mediante bloqueo pesimista
 * ({@code bloquearPorId}), limpia el contexto JPA ({@code em.clear()}) antes de ejecutar borrados
 * nativos ordenados bottom-up sobre las dependencias exclusivas del curso (exámenes, materiales,
 * fichas asignadas, inscripciones, invitaciones y vínculos anatómicos), desvincula actividades
 * reutilizables de la biblioteca, preserva auditorías inmutables y encola el borrado físico de
 * archivos exclusivos en {@link ArchivoPendientePurga}.
 */
@Service
public class PurgaPapeleraServiceImpl implements PurgaPapeleraService {
    private static final Logger LOG = LoggerFactory.getLogger(PurgaPapeleraServiceImpl.class);
    private static final String ACTOR_SCHEDULER = "SCHEDULER_D18";

    private final CursoRepository cursos;
    private final RecursoCursoRepository recursosCurso;
    private final UsuarioRepository usuarios;
    private final ActividadRepository actividades;
    private final AuditoriaPapeleraCursoRepository auditoriaPapelera;
    private final ArchivoPendientePurgaRepository archivosPendientes;
    private final AlmacenamientoMaterialesService almacenamiento;
    private final PapeleraD18Properties propiedades;
    private final PoliticaProteccionAcademicaCurso politicaProteccion;
    private final EntityManager em;

    public PurgaPapeleraServiceImpl(
            CursoRepository cursos,
            RecursoCursoRepository recursosCurso,
            UsuarioRepository usuarios,
            ActividadRepository actividades,
            AuditoriaPapeleraCursoRepository auditoriaPapelera,
            ArchivoPendientePurgaRepository archivosPendientes,
            AlmacenamientoMaterialesService almacenamiento,
            PapeleraD18Properties propiedades,
            PoliticaProteccionAcademicaCurso politicaProteccion,
            EntityManager em) {
        this.cursos = cursos;
        this.recursosCurso = recursosCurso;
        this.usuarios = usuarios;
        this.actividades = actividades;
        this.auditoriaPapelera = auditoriaPapelera;
        this.archivosPendientes = archivosPendientes;
        this.almacenamiento = almacenamiento;
        this.propiedades = propiedades;
        this.politicaProteccion = politicaProteccion;
        this.em = em;
    }

    /** {@inheritDoc} */
    @Override
    @Transactional(readOnly = true)
    public List<UUID> buscarCursosVencidos(Instant corte, int limite) {
        int tamano = Math.max(1, Math.min(limite, 200));
        return cursos.findIdsVencidosParaPurga(corte, PageRequest.of(0, tamano));
    }

    /**
     * {@inheritDoc}
     *
     * <p>Ejecuta la secuencia de desvinculación y borrado bottom-up en una única transacción SQL y
     * deja el registro {@code PURGADO_D18} en {@link AuditoriaPapeleraCurso}.
     */
    @Override
    @Transactional
    public ResultadoPurgaCurso purgarCursoSiVencido(UUID cursoId, Instant corte) {
        Curso curso = cursos.bloquearPorId(cursoId).orElse(null);
        if (curso == null) {
            return new ResultadoPurgaCurso(false, cursoId, List.of());
        }
        if (!Curso.ELIMINADO.equals(curso.getEstado())
                || curso.getEliminadoEn() == null
                || curso.getEliminadoEn().isAfter(corte)) {
            return new ResultadoPurgaCurso(false, cursoId, List.of());
        }
        if (politicaProteccion.tieneProteccionParaPurga(cursoId)) {
            LOG.warn("Purga D18 omitida para curso {} porque conserva inscripciones activas o historial académico protegido.", cursoId);
            return new ResultadoPurgaCurso(false, cursoId, List.of());
        }
        return ejecutarPurga(curso, null);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('DOCENTE') and #actor.toString() == authentication.name")
    public ResultadoPurgaCurso eliminarCursoPropio(UUID actor, UUID cursoId, long version) {
        if (usuarios.findById(actor).filter(u -> u.estaActivo() && u.getRoles().contains("DOCENTE")).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Se requiere acceso docente vigente.");
        }
        Curso curso = cursos.bloquearPorId(cursoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!actor.equals(curso.getDocenteId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Curso ajeno.");
        }
        if (!Curso.ELIMINADO.equals(curso.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El curso no está en la papelera.");
        }
        if (curso.getVersion() != version) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El curso cambió; actualiza la papelera.");
        }
        if (politicaProteccion.tieneProteccionParaPurga(cursoId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El curso conserva historial académico protegido y no puede eliminarse definitivamente.");
        }
        return ejecutarPurga(curso, actor);
    }

    private ResultadoPurgaCurso ejecutarPurga(Curso curso, UUID actorManual) {
        UUID cursoId = curso.getId();
        UUID docenteId = curso.getDocenteId();
        String cursoNombre = curso.getNombre();
        Instant eliminadoEn = curso.getEliminadoEn();
        Instant ahora = Instant.now();

        // 1. Identificar materiales/videos exclusivos del curso y encolar solo archivos físicos exclusivos.
        List<RecursoCurso> materiales = recursosCurso.findAllByCursoId(cursoId);
        List<UUID> recursoCursoIds = new ArrayList<>(materiales.size());
        Set<String> rutasExclusivas = new LinkedHashSet<>();
        for (RecursoCurso material : materiales) {
            recursoCursoIds.add(material.getId());
            String ruta = material.getRutaPrivada();
            if (material.esArchivo() && ruta != null && !ruta.isBlank()
                    && esClaveExclusivaDelCurso(cursoId, ruta)
                    && recursosCurso.countByRutaPrivadaAndCursoIdNot(ruta, cursoId) == 0) {
                rutasExclusivas.add(ruta);
            }
        }

        List<UUID> pendientesIds = new ArrayList<>(rutasExclusivas.size());
        for (String ruta : rutasExclusivas) {
            ArchivoPendientePurga cola = archivosPendientes.save(new ArchivoPendientePurga(cursoId, ruta));
            pendientesIds.add(cola.getId());
        }
        archivosPendientes.flush();

        // 2. Identificar exámenes finales exclusivos (modo = EXAMEN_CURSO) y contar actividades preservadas.
        List<UUID> examenIds = actividades.findTodosExamenIdsPorCurso(cursoId);
        long actividadesPreservadas = actividades.countActividadesNoExamenPorCurso(cursoId);

        // Limpia contexto JPA antes de SQL explícito bottom-up para evitar flush sobre entidades purgadas.
        em.clear();

        // 3. Preservar todas las actividades reutilizables/prácticas: solo se desvincula curso_id y asociación.
        em.createNativeQuery("UPDATE recurso_educativo SET curso_id = NULL, actualizado_en = :ahora "
                        + "WHERE curso_id = :cursoId AND tipo = 'ACTIVIDAD'")
                .setParameter("ahora", ahora)
                .setParameter("cursoId", cursoId)
                .executeUpdate();
        int asociacionesCursoActividad = em.createNativeQuery("DELETE FROM curso_actividad WHERE curso_id = :cursoId")
                .setParameter("cursoId", cursoId)
                .executeUpdate();

        // 4. Purgar examen final exclusivo del curso y sus registros dependientes en orden bottom-up.
        int examenesPurgados = 0;
        if (!examenIds.isEmpty()) {
            em.createNativeQuery("DELETE FROM respuesta_intento_opcion WHERE respuesta_intento_id IN ("
                            + "SELECT ri.id FROM respuesta_intento ri "
                            + "JOIN intento_actividad ia ON ia.id = ri.intento_id "
                            + "WHERE ia.actividad_id IN (:ids))")
                    .setParameter("ids", examenIds)
                    .executeUpdate();
            em.createNativeQuery("DELETE FROM respuesta_intento WHERE intento_id IN ("
                            + "SELECT ia.id FROM intento_actividad ia WHERE ia.actividad_id IN (:ids))")
                    .setParameter("ids", examenIds)
                    .executeUpdate();
            em.createNativeQuery("DELETE FROM intento_actividad WHERE actividad_id IN (:ids)")
                    .setParameter("ids", examenIds)
                    .executeUpdate();
            em.createNativeQuery("DELETE FROM opcion_respuesta WHERE pregunta_id IN ("
                            + "SELECT p.id FROM pregunta p WHERE p.actividad_id IN (:ids))")
                    .setParameter("ids", examenIds)
                    .executeUpdate();
            em.createNativeQuery("DELETE FROM pregunta WHERE actividad_id IN (:ids)")
                    .setParameter("ids", examenIds)
                    .executeUpdate();
            em.createNativeQuery("DELETE FROM actividad_estructura WHERE actividad_id IN (:ids)")
                    .setParameter("ids", examenIds)
                    .executeUpdate();
            em.createNativeQuery("DELETE FROM actividad WHERE id IN (:ids)")
                    .setParameter("ids", examenIds)
                    .executeUpdate();
            examenesPurgados = em.createNativeQuery("DELETE FROM recurso_educativo WHERE id IN (:ids)")
                    .setParameter("ids", examenIds)
                    .executeUpdate();
        }

        // 5. Purgar materiales y videos exclusivos del curso (recurso_curso -> recurso_educativo).
        int materialesPurgados = 0;
        if (!recursoCursoIds.isEmpty()) {
            em.createNativeQuery("DELETE FROM recurso_curso WHERE id IN (:ids)")
                    .setParameter("ids", recursoCursoIds)
                    .executeUpdate();
            materialesPurgados = em.createNativeQuery("DELETE FROM recurso_educativo WHERE id IN (:ids)")
                    .setParameter("ids", recursoCursoIds)
                    .executeUpdate();
        }

        // 5b. Purgar fichas asignadas exclusivas del curso (conservando auditoria_ficha_asignada inmutable).
        em.createNativeQuery("DELETE FROM ficha_asignada WHERE id IN ("
                        + "SELECT id FROM recurso_educativo WHERE curso_id = :cursoId AND tipo = 'FICHA_ASIGNADA')")
                .setParameter("cursoId", cursoId)
                .executeUpdate();
        em.createNativeQuery("DELETE FROM recurso_educativo WHERE curso_id = :cursoId AND tipo = 'FICHA_ASIGNADA'")
                .setParameter("cursoId", cursoId)
                .executeUpdate();

        // 6. Resguardo defensivo: desvincular cualquier otro recurso educativo compartido antes de borrar el curso.
        em.createNativeQuery("UPDATE recurso_educativo SET curso_id = NULL, actualizado_en = :ahora "
                        + "WHERE curso_id = :cursoId")
                .setParameter("ahora", ahora)
                .setParameter("cursoId", cursoId)
                .executeUpdate();

        // 7. Purgar solicitudes de ampliación, inscripciones e invitaciones exclusivas del curso.
        em.createNativeQuery("DELETE FROM solicitud_ampliacion_curso WHERE curso_id = :cursoId")
                .setParameter("cursoId", cursoId)
                .executeUpdate();
        int inscripcionesPurgadas = em.createNativeQuery("DELETE FROM inscripcion_curso WHERE curso_id = :cursoId")
                .setParameter("cursoId", cursoId)
                .executeUpdate();
        int invitacionesPurgadas = em.createNativeQuery("DELETE FROM invitacion_curso WHERE curso_id = :cursoId")
                .setParameter("cursoId", cursoId)
                .executeUpdate();

        // 8. Purgar solo asociaciones anatómicas del curso (nunca el catálogo ni modelos/estructuras).
        em.createNativeQuery("DELETE FROM curso_modelo_estructura WHERE curso_modelo_id IN ("
                        + "SELECT id FROM curso_modelo WHERE curso_id = :cursoId)")
                .setParameter("cursoId", cursoId)
                .executeUpdate();
        int modelosAsociadosPurgados = em.createNativeQuery("DELETE FROM curso_modelo WHERE curso_id = :cursoId")
                .setParameter("cursoId", cursoId)
                .executeUpdate();

        // 9. Eliminar definitivamente el registro del curso.
        em.createNativeQuery("DELETE FROM curso WHERE id = :cursoId")
                .setParameter("cursoId", cursoId)
                .executeUpdate();

        // 10. Conservar registro obligatorio e inmutable de auditoría de purga D18.
        String detalle = String.format(
                "Purga definitiva D18 completada. Asociaciones anatomía=%d, materiales=%d, archivosEncolados=%d, "
                        + "invitaciones=%d, inscripciones=%d, vinculosPracticas=%d, examenes=%d, actividadesPreservadas=%d.",
                modelosAsociadosPurgados, materialesPurgados, pendientesIds.size(), invitacionesPurgadas,
                inscripcionesPurgadas, asociacionesCursoActividad, examenesPurgados, actividadesPreservadas);
        auditoriaPapelera.saveAndFlush(actorManual == null
                ? AuditoriaPapeleraCurso.porSistema(cursoId, docenteId, cursoNombre,
                        AuditoriaPapeleraCurso.ACCION_PURGADO, ACTOR_SCHEDULER, eliminadoEn, detalle)
                : AuditoriaPapeleraCurso.porUsuario(cursoId, docenteId, cursoNombre,
                        AuditoriaPapeleraCurso.ACCION_PURGADO, actorManual, eliminadoEn, detalle));

        return new ResultadoPurgaCurso(true, cursoId, pendientesIds);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public void registrarErrorPurga(UUID cursoId, String motivoSanitizado) {
        Curso curso = cursos.findById(cursoId).orElse(null);
        if (curso == null) return;
        String motivo = motivoSanitizado == null || motivoSanitizado.isBlank()
                ? "Error interno controlado"
                : motivoSanitizado;
        auditoriaPapelera.saveAndFlush(AuditoriaPapeleraCurso.porSistema(
                curso.getId(),
                curso.getDocenteId(),
                curso.getNombre(),
                AuditoriaPapeleraCurso.ACCION_ERROR_PURGA,
                ACTOR_SCHEDULER,
                curso.getEliminadoEn(),
                "Fallo controlado al intentar purga D18 (" + motivo + "). El curso se reintentará en el próximo ciclo."));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional(readOnly = true)
    public List<UUID> buscarArchivosPendientes(Instant ahora, int limite) {
        int tamano = Math.max(1, Math.min(limite, 200));
        return archivosPendientes.findIdsPendientesParaReintento(ahora, PageRequest.of(0, tamano));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public boolean procesarArchivoPendiente(UUID pendienteId) {
        ArchivoPendientePurga pendiente = archivosPendientes.findById(pendienteId).orElse(null);
        if (pendiente == null || !ArchivoPendientePurga.PENDIENTE.equals(pendiente.getEstado())) {
            return true;
        }
        try {
            almacenamiento.eliminarVerificado(pendiente.getRutaPrivada());
            pendiente.marcarEliminado();
            archivosPendientes.saveAndFlush(pendiente);
            return true;
        } catch (IOException | RuntimeException ex) {
            String motivo = ex.getClass().getSimpleName();
            pendiente.registrarFallo(motivo, propiedades.getMaxReintentosArchivos());
            archivosPendientes.saveAndFlush(pendiente);
            LOG.warn("Reintento programado para limpieza de archivo privado en purga D18 (id={}, intento={}, tipo={})",
                    pendienteId, pendiente.getIntentos(), motivo);
            return false;
        }
    }

    private boolean esClaveExclusivaDelCurso(UUID cursoId, String ruta) {
        if (ruta.contains("..") || ruta.contains("\\") || ruta.startsWith("/") || ruta.indexOf('\0') >= 0) {
            return false;
        }
        return ruta.startsWith(cursoId.toString() + "/");
    }
}
