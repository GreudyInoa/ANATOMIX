package cl.anatomix.service;

import java.util.UUID;
import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.SolicitudDocenteIn;
import cl.anatomix.dto.SolicitudDocenteOut;
import cl.anatomix.entity.EstadoSolicitud;
import org.springframework.web.multipart.MultipartFile;

/**
 * Contrato de servicio del módulo de habilitación docente y su revisión administrativa.
 *
 * <p>Permite que una cuenta estudiantil presente su solicitud con comprobante PNG privado y
 * consulte su último expediente, y que un administrador consulte métricas, revise comprobantes
 * y resuelva solicitudes concediendo la capacidad {@code DOCENTE} sobre la misma cuenta
 * permanente en caso de aprobación.
 */
public interface SolicitudDocenteService {

    /**
     * Registra una nueva solicitud docente con su comprobante PNG recodificado sin metadatos.
     *
     * @param actor identificador del estudiante autenticado solicitante.
     * @param datos institución, correo institucional y motivo de la postulación.
     * @param archivo comprobante PNG adjunto.
     * @return expediente creado en estado {@link EstadoSolicitud#PENDIENTE}.
     * @throws org.springframework.web.server.ResponseStatusException 400 si los textos o la imagen PNG son inválidos; 401/403 si no es estudiante activo; 409 si ya posee rol docente o una solicitud pendiente.
     */
    SolicitudDocenteOut presentar(UUID actor, SolicitudDocenteIn datos, MultipartFile archivo);

    /**
     * Consulta el último expediente de solicitud docente presentado por la cuenta autenticada.
     *
     * @param actor identificador del estudiante solicitante.
     * @return expediente más reciente del actor.
     * @throws org.springframework.web.server.ResponseStatusException 401/403 si la sesión o rol no son vigentes; 404 si la cuenta aún no registra solicitudes.
     */
    SolicitudDocenteOut ultimaPropia(UUID actor);

    /**
     * Calcula el resumen de solicitudes docentes agrupado por estado para el panel administrativo.
     *
     * @param actor identificador del administrador autenticado.
     * @return contadores totales y desglosados por {@link EstadoSolicitud}.
     * @throws org.springframework.web.server.ResponseStatusException 401/403 si no cuenta con rol {@code ADMIN} vigente.
     */
    AdminDtos.ResumenSolicitudesOut resumen(UUID actor);

    /**
     * Lista paginadamente las solicitudes docentes filtradas por estado y término de búsqueda.
     *
     * @param actor identificador del administrador autenticado.
     * @param estado filtro opcional por estado del expediente.
     * @param q término opcional de búsqueda (hasta 180 caracteres sin bytes nulos).
     * @param page número de página basado en cero.
     * @param size tamaño de página (entre 1 y 50).
     * @param sort criterio {@code campo,direccion} permitido ({@code creadoEn}, {@code estado} o {@code institucion}).
     * @return página de solicitudes enriquecidas con datos del solicitante y revisor.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la paginación, búsqueda u orden son inválidos; 401/403 sin rol {@code ADMIN} vigente.
     */
    PageDto<SolicitudDocenteOut> listar(UUID actor, EstadoSolicitud estado, String q, int page, int size, String sort);

    /**
     * Consulta el detalle de una solicitud docente junto con el historial previo del mismo solicitante.
     *
     * @param actor identificador del administrador autenticado.
     * @param solicitudId identificador del expediente consultado.
     * @return detalle de la solicitud y lista de expedientes anteriores del solicitante.
     * @throws org.springframework.web.server.ResponseStatusException 401/403 sin rol {@code ADMIN} vigente; 404 si la solicitud no existe.
     */
    SolicitudDocenteOut detalle(UUID actor, UUID solicitudId);

    /**
     * Obtiene los bytes del comprobante PNG privado asociado a una solicitud docente.
     *
     * @param actor identificador del administrador autenticado.
     * @param solicitudId identificador de la solicitud docente.
     * @return contenido binario del comprobante PNG almacenado.
     * @throws org.springframework.web.server.ResponseStatusException 401/403 sin rol {@code ADMIN} vigente; 404 si el comprobante no existe.
     */
    byte[] documento(UUID actor, UUID solicitudId);

    /**
     * Resuelve una solicitud docente pendiente ({@code APROBADA}, {@code RECHAZADA} o
     * {@code CORRECCION_SOLICITADA}) y registra la decisión en auditoría administrativa.
     *
     * <p>Si el estado destino es {@link EstadoSolicitud#APROBADA}, concede la capacidad
     * {@code DOCENTE} y crea {@code PerfilDocente} sobre la misma cuenta del solicitante.
     *
     * @param actor identificador del administrador revisor.
     * @param solicitudId identificador de la solicitud pendiente.
     * @param estado estado resolutivo distinto de {@link EstadoSolicitud#PENDIENTE}.
     * @param motivo observación o motivo de la resolución (obligatorio cuando no se aprueba).
     * @return solicitud actualizada tras aplicar la decisión.
     * @throws org.springframework.web.server.ResponseStatusException 400 si el estado o motivo son inválidos; 401/403 sin rol {@code ADMIN} vigente; 404 si la solicitud no existe; 409 si ya fue resuelta o la cuenta no admite aprobación docente.
     */
    SolicitudDocenteOut decidir(UUID actor, UUID solicitudId, EstadoSolicitud estado, String motivo);
}
