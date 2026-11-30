package cl.anatomix.service;

import java.util.UUID;
import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.SolicitudDocenteIn;
import cl.anatomix.dto.SolicitudDocenteOut;
import cl.anatomix.entity.EstadoSolicitud;
import org.springframework.web.multipart.MultipartFile;

public interface SolicitudDocenteService {
    SolicitudDocenteOut presentar(UUID actor, SolicitudDocenteIn datos, MultipartFile archivo);
    SolicitudDocenteOut ultimaPropia(UUID actor);
    AdminDtos.ResumenSolicitudesOut resumen(UUID actor);
    PageDto<SolicitudDocenteOut> listar(UUID actor, EstadoSolicitud estado, String q, int page, int size, String sort);
    SolicitudDocenteOut detalle(UUID actor, UUID solicitudId);
    byte[] documento(UUID actor, UUID solicitudId);
    SolicitudDocenteOut decidir(UUID actor, UUID solicitudId, EstadoSolicitud estado, String motivo);
}
