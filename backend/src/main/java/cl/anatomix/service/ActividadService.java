package cl.anatomix.service;

import cl.anatomix.dto.*;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/**
 * Contrato de servicio del módulo de actividades educativas para la biblioteca docente
 * («Mis actividades») y el consumo autenticado de actividades publicadas.
 *
 * <p>Asegura verificación de rol {@code DOCENTE} vigente y propiedad del recurso en operaciones
 * docentes, bloqueo de edición cuando existen entregas previas, protección frente a eliminación
 * si existen cursos activos vinculados, ocultación de claves en vistas públicas y cálculo de
 * puntajes en el servidor.
 */
public interface ActividadService {

    /**
     * Lista paginadamente las actividades creadas por el docente autenticado.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si los filtros son inválidos; 401/403 si el docente no está vigente.
     */
    PageDto<ActividadOut> propias(UUID actor, String q, String estado, String tipo, UUID modeloId, Pageable pagina);

    /**
     * Crea una nueva actividad educativa en estado borrador dentro de la biblioteca docente.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si la versión inicial no es 0 o los datos/preguntas son inválidos; 409 si ya posee otra actividad activa con el mismo título.
     */
    ActividadOut crear(UUID actor, ActividadIn entrada);

    /**
     * Consulta el detalle docente (incluidas claves correctas y explicaciones) de una actividad propia.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si pertenece a otro docente; 404 si no existe, está eliminada o corresponde a un examen de curso.
     */
    ActividadOut detalleDocente(UUID actor, UUID id);

    /**
     * Edita una actividad propia en estado {@code BORRADOR} sin entregas registradas.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 por datos inválidos; 403 si es ajena; 404 si no existe; 409 si está publicada, registra entregas previas, existe título duplicado o hay conflicto de versión.
     */
    ActividadOut editar(UUID actor, UUID id, ActividadIn entrada);

    /**
     * Aplica baja lógica a una actividad propia cuando no tiene cursos activos vinculados.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si es ajena; 404 si no existe; 409 si sigue vinculada a algún curso activo.
     */
    void eliminar(UUID actor, UUID id);

    /**
     * Lista los cursos asociados a una actividad propia que el docente puede consultar, incluidos los cursos en papelera.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si es ajena; 404 si no existe.
     */
    ActividadCursosAsociadosOut cursosAsociados(UUID actor, UUID id);

    /**
     * Publica una actividad propia (exigiendo al menos una pregunta) o la devuelve a borrador.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si es ajena; 404 si no existe; 409 si ya estaba en ese estado, no tiene preguntas al publicar o difiere la versión.
     */
    ActividadOut publicar(UUID actor, UUID id, long version, boolean publicada);

    /** Lista paginadamente las actividades públicas publicadas para la unidad ocular sin exponer claves correctas. */
    PageDto<ActividadOut> publicadas(String q, Pageable pagina);

    /**
     * Consulta la representación pública (sin claves correctas ni explicaciones) de una actividad publicada.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si no está publicada o no es de modo público; 404 si no existe.
     */
    ActividadOut detallePublico(UUID id);

    /**
     * Registra y califica en servidor un intento único directo sobre una actividad pública publicada.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si faltan preguntas, hay duplicados o alternativas inválidas; 403 si la actividad no está disponible; 404 si no existe; 409 si el usuario ya entregó esa actividad.
     */
    IntentoActividadOut responder(UUID actor, UUID id, IntentoActividadIn entrada);
}
