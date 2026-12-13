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
     * @param actor identificador del administrador autenticado.
     * @param q término opcional de búsqueda textual.
     * @param estado filtro opcional ({@code BORRADOR}, {@code PUBLICADA} o {@code ARCHIVADA}).
     * @param unidadId filtro opcional por unidad anatómica.
     * @param pagina configuración de paginación y ordenamiento.
     * @return página de actividades administrativas con métricas agregadas.
     * @throws org.springframework.web.server.ResponseStatusException 400 si los filtros son inválidos; 401/403 sin rol {@code ADMIN} vigente.
     */
    PageDto<ActividadOut> listar(UUID actor, String q, String estado, UUID unidadId, Pageable pagina);
    PageDto<ActividadOut> listarPorModelo(UUID actor, String q, String estado, UUID modeloId, Pageable pagina);

    /**
     * Crea una actividad educativa general en estado {@code BORRADOR} y registra su auditoría inicial.
     *
     * @param actor identificador del administrador creador.
     * @param entrada datos de la actividad, anatomía opcional y hasta 20 preguntas válidas.
     * @return detalle completo de la actividad creada.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la versión inicial no es 0 o los datos/preguntas son inválidos; 409 si ya existe otra actividad general activa con el mismo título.
     */
    ActividadOut crear(UUID actor, ActividadIn entrada);

    /**
     * Consulta el detalle completo (incluidas preguntas y claves) de una actividad general activa.
     *
     * @param actor identificador del administrador autenticado.
     * @param id identificador de la actividad general.
     * @return detalle completo de la actividad.
     * @throws org.springframework.web.server.ResponseStatusException 403 si corresponde a un recurso privado de docente o curso; 404 si no existe o está eliminada.
     */
    ActividadOut detalle(UUID actor, UUID id);

    /**
     * Edita una actividad educativa general en estado {@code BORRADOR} que no registre entregas previas.
     *
     * @param actor identificador del administrador editor.
     * @param id identificador de la actividad a editar.
     * @param entrada nuevos datos, preguntas y versión esperada.
     * @return detalle actualizado de la actividad.
     * @throws org.springframework.web.server.ResponseStatusException 400 por datos o preguntas inválidos; 403 si es un recurso docente/curso; 404 si no existe; 409 si no está en borrador, ya tiene intentos registrados, existe título duplicado o hay conflicto de versión.
     */
    ActividadOut editar(UUID actor, UUID id, ActividadIn entrada);

    /**
     * Ejecuta una transición editorial autorizada ({@code PUBLICAR}, {@code BORRADOR},
     * {@code ARCHIVAR} o {@code RESTAURAR}) con control optimista de versión y auditoría.
     *
     * @param actor identificador del administrador autenticado.
     * @param id identificador de la actividad general.
     * @param version versión esperada para control optimista.
     * @param accion acción solicitada sobre el ciclo de vida.
     * @return actividad actualizada tras aplicar la transición.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la acción no está admitida; 409 si el estado actual no permite la transición, faltan preguntas al publicar o difiere la versión.
     */
    ActividadOut cambiarEstado(UUID actor, UUID id, long version, String accion);

    /**
     * Envía una actividad general activa a la papelera administrativa mediante baja lógica auditada.
     *
     * @param actor identificador del administrador autenticado.
     * @param id identificador de la actividad a dar de baja.
     * @throws org.springframework.web.server.ResponseStatusException 403 si pertenece a un docente o curso; 404 si no existe o ya fue eliminada.
     */
    void eliminar(UUID actor, UUID id);
}
