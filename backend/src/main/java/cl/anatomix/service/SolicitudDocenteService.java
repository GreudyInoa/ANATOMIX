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
     * @throws org.springframework.web.server.ResponseStatusException 400 si los textos o la imagen PNG son inválidos; 401/403 si no es estudiante activo; 409 si ya posee rol docente o una solicitud pendiente.
     */
    SolicitudDocenteOut presentar(UUID actor, SolicitudDocenteIn datos, MultipartFile archivo);

    /**
     * Consulta el último expediente de solicitud docente presentado por la cuenta autenticada.
     *
     * @throws org.springframework.web.server.ResponseStatusException 401/403 si la sesión o rol no son vigentes; 404 si la cuenta aún no registra solicitudes.
     */
    SolicitudDocenteOut ultimaPropia(UUID actor);

    /**
     * Calcula el resumen de solicitudes docentes agrupado por estado para el panel administrativo.
     *
     * @throws org.springframework.web.server.ResponseStatusException 401/403 si no cuenta con rol {@code ADMIN} vigente.
     */
    AdminDtos.ResumenSolicitudesOut resumen(UUID actor);

    /**
     * Lista paginadamente las solicitudes docentes filtradas por estado y término de búsqueda.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si la paginación, búsqueda u orden son inválidos; 401/403 sin rol {@code ADMIN} vigente.
     */
    PageDto<SolicitudDocenteOut> listar(UUID actor, EstadoSolicitud estado, String q, int page, int size, String sort);

    /**
     * Consulta el detalle de una solicitud docente junto con el historial previo del mismo solicitante.
     *
     * @throws org.springframework.web.server.ResponseStatusException 401/403 sin rol {@code ADMIN} vigente; 404 si la solicitud no existe.
     */
    SolicitudDocenteOut detalle(UUID actor, UUID solicitudId);

    /**
     * Obtiene los bytes del comprobante PNG privado asociado a una solicitud docente.
     *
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
     * @throws org.springframework.web.server.ResponseStatusException 400 si el estado o motivo son inválidos; 401/403 sin rol {@code ADMIN} vigente; 404 si la solicitud no existe; 409 si ya fue resuelta o la cuenta no admite aprobación docente.
     */
    SolicitudDocenteOut decidir(UUID actor, UUID solicitudId, EstadoSolicitud estado, String motivo);
}
