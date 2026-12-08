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
     * @param actor identificador del docente propietario.
     * @param q término opcional de búsqueda textual.
     * @param estado filtro opcional ({@code BORRADOR} o {@code PUBLICADA}).
     * @param tipo filtro opcional por modalidad práctica ({@code QUIZ}, {@code VERDADERO_FALSO} o {@code MIXTA}).
     * @param modeloId filtro opcional por modelo anatómico asociado.
     * @param pagina configuración de paginación y ordenamiento.
     * @return página de actividades propias con conteos de preguntas y cursos vinculados.
     * @throws org.springframework.web.server.ResponseStatusException 400 si los filtros son inválidos; 401/403 si el docente no está vigente.
     */
    PageDto<ActividadOut> propias(UUID actor, String q, String estado, String tipo, UUID modeloId, Pageable pagina);

    /**
     * Crea una nueva actividad educativa en estado borrador dentro de la biblioteca docente.
     *
     * @param actor identificador del docente creador.
     * @param entrada datos de la actividad, anatomía opcional y hasta 20 preguntas válidas.
     * @return detalle docente completo de la actividad creada.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la versión inicial no es 0 o los datos/preguntas son inválidos; 409 si ya posee otra actividad activa con el mismo título.
     */
    ActividadOut crear(UUID actor, ActividadIn entrada);

    /**
     * Consulta el detalle docente (incluidas claves correctas y explicaciones) de una actividad propia.
     *
     * @param actor identificador del docente propietario.
     * @param id identificador de la actividad.
     * @return detalle docente de la actividad.
     * @throws org.springframework.web.server.ResponseStatusException 403 si pertenece a otro docente; 404 si no existe, está eliminada o corresponde a un examen de curso.
     */
    ActividadOut detalleDocente(UUID actor, UUID id);

    /**
     * Edita una actividad propia en estado {@code BORRADOR} sin entregas registradas.
     *
     * @param actor identificador del docente propietario.
     * @param id identificador de la actividad a editar.
     * @param entrada nuevos datos, preguntas y versión optimista esperada.
     * @return detalle docente de la actividad actualizada.
     * @throws org.springframework.web.server.ResponseStatusException 400 por datos inválidos; 403 si es ajena; 404 si no existe; 409 si está publicada, registra entregas previas, existe título duplicado o hay conflicto de versión.
     */
    ActividadOut editar(UUID actor, UUID id, ActividadIn entrada);

    /**
     * Aplica baja lógica a una actividad propia cuando no tiene cursos activos vinculados.
     *
     * @param actor identificador del docente propietario.
     * @param id identificador de la actividad a eliminar.
     * @throws org.springframework.web.server.ResponseStatusException 403 si es ajena; 404 si no existe; 409 si sigue vinculada a algún curso activo.
     */
    void eliminar(UUID actor, UUID id);

    /**
     * Lista los cursos asociados a una actividad propia que el docente puede consultar, incluidos los cursos en papelera.
     *
     * @param actor identificador del docente propietario.
     * @param id identificador de la actividad.
     * @return cursos consultables, cantidad total de vínculos y si existen resultados académicos.
     * @throws org.springframework.web.server.ResponseStatusException 403 si es ajena; 404 si no existe.
     */
    ActividadCursosAsociadosOut cursosAsociados(UUID actor, UUID id);

    /**
     * Publica una actividad propia (exigiendo al menos una pregunta) o la devuelve a borrador.
     *
     * @param actor identificador del docente propietario.
     * @param id identificador de la actividad.
     * @param version versión optimista esperada.
     * @param publicada {@code true} para publicar; {@code false} para retirar a borrador.
     * @return detalle docente actualizado.
     * @throws org.springframework.web.server.ResponseStatusException 403 si es ajena; 404 si no existe; 409 si ya estaba en ese estado, no tiene preguntas al publicar o difiere la versión.
     */
    ActividadOut publicar(UUID actor, UUID id, long version, boolean publicada);

    /**
     * Lista paginadamente las actividades públicas publicadas para la unidad ocular sin exponer claves correctas.
     *
     * @param q término opcional de búsqueda textual.
     * @param pagina configuración de paginación y ordenamiento.
     * @return página de actividades públicas disponibles para usuarios autenticados.
     */
    PageDto<ActividadOut> publicadas(String q, Pageable pagina);

    /**
     * Consulta la representación pública (sin claves correctas ni explicaciones) de una actividad publicada.
     *
     * @param id identificador de la actividad pública.
     * @return detalle público seguro para consumo estudiantil.
     * @throws org.springframework.web.server.ResponseStatusException 403 si no está publicada o no es de modo público; 404 si no existe.
     */
    ActividadOut detallePublico(UUID id);

    /**
     * Registra y califica en servidor un intento único directo sobre una actividad pública publicada.
     *
     * @param actor identificador del usuario autenticado que responde.
     * @param id identificador de la actividad publicada.
     * @param entrada conjunto de respuestas (una opción por cada pregunta de la actividad).
     * @return puntaje obtenido, puntaje máximo y retroalimentación por pregunta.
     * @throws org.springframework.web.server.ResponseStatusException 400 si faltan preguntas, hay duplicados o alternativas inválidas; 403 si la actividad no está disponible; 404 si no existe; 409 si el usuario ya entregó esa actividad.
     */
    IntentoActividadOut responder(UUID actor, UUID id, IntentoActividadIn entrada);
}
