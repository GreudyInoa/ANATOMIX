package cl.anatomix.service;

import cl.anatomix.dto.ActividadIn;
import cl.anatomix.dto.ActividadOut;
import cl.anatomix.dto.PageDto;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/**
 * Contrato de servicio administrativo para administrar actividades educativas generales públicas
 * de ANATOMIX (sin acceso a actividades privadas de docentes ni exámenes de cursos).
 *
 * <p>Exige autoridad {@code ADMIN} vigente, unicidad de título activo, control optimista de
 * versión, validación de preguntas mediante {@link MotorPreguntasService} y registro de auditoría
 * administrativa en cada mutación.
 */
public interface AdminActividadService {

    /**
     * Lista paginadamente las actividades educativas generales administradas (excluye eliminadas).
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si los filtros son inválidos; 401/403 sin rol {@code ADMIN} vigente.
     */
    PageDto<ActividadOut> listar(UUID actor, String q, String estado, UUID unidadId, Pageable pagina);
    PageDto<ActividadOut> listarPorModelo(UUID actor, String q, String estado, UUID modeloId, Pageable pagina);

    /**
     * Crea una actividad educativa general en estado {@code BORRADOR} y registra su auditoría inicial.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si la versión inicial no es 0 o los datos/preguntas son inválidos; 409 si ya existe otra actividad general activa con el mismo título.
     */
    ActividadOut crear(UUID actor, ActividadIn entrada);

    /**
     * Consulta el detalle completo (incluidas preguntas y claves) de una actividad general activa.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si corresponde a un recurso privado de docente o curso; 404 si no existe o está eliminada.
     */
    ActividadOut detalle(UUID actor, UUID id);

    /**
     * Edita una actividad educativa general en estado {@code BORRADOR} que no registre entregas previas.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 por datos o preguntas inválidos; 403 si es un recurso docente/curso; 404 si no existe; 409 si no está en borrador, ya tiene intentos registrados, existe título duplicado o hay conflicto de versión.
     */
    ActividadOut editar(UUID actor, UUID id, ActividadIn entrada);

    /**
     * Ejecuta una transición editorial autorizada ({@code PUBLICAR}, {@code BORRADOR},
     * {@code ARCHIVAR} o {@code RESTAURAR}) con control optimista de versión y auditoría.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si la acción no está admitida; 409 si el estado actual no permite la transición, faltan preguntas al publicar o difiere la versión.
     */
    ActividadOut cambiarEstado(UUID actor, UUID id, long version, String accion);

    /**
     * Envía una actividad general activa a la papelera administrativa mediante baja lógica auditada.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si pertenece a un docente o curso; 404 si no existe o ya fue eliminada.
     */
    void eliminar(UUID actor, UUID id);
}
