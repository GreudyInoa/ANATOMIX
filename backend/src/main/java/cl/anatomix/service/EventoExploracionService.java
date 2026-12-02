package cl.anatomix.service;

import cl.anatomix.dto.EventoExploracionIn;
import cl.anatomix.dto.EventoExploracionOut;
import java.util.UUID;

/**
 * Contrato de servicio del módulo de exploración anatómica para persistir eventos técnicos no
 * sensibles en MongoDB.
 *
 * <p>Valida referencias contra el catálogo relacional en PostgreSQL y almacena el documento de
 * telemetría de manera desacoplada en MongoDB, sin atomicidad transaccional conjunta entre ambos
 * motores.
 */
public interface EventoExploracionService {

    /**
     * Valida y registra un evento técnico de interacción en el explorador anatómico 3D.
     *
     * <p>La operación es idempotente por {@code eventoId}: si el documento ya existe en MongoDB,
     * devuelve el registro con {@code duplicado = true}.
     *
     * @param actorId identificador del usuario autenticado que origina el evento.
     * @param entrada carga útil técnica validada del evento de exploración.
     * @return confirmación del evento registrado o reconocido como duplicado.
     * @throws org.springframework.web.server.ResponseStatusException 400 por tipo de evento, unidad, estructura o metadatos inválidos; 403 si referencia un curso sin permiso; 429 si excede el límite de frecuencia por usuario.
     * @throws cl.anatomix.exception.ServicioDocumentalNoDisponibleException si MongoDB no está disponible temporalmente (HTTP 503).
     */
    EventoExploracionOut registrar(UUID actorId, EventoExploracionIn entrada);
}
