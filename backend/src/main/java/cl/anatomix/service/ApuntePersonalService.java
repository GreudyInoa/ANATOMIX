package cl.anatomix.service;

import cl.anatomix.dto.ApunteIn;
import cl.anatomix.dto.ApunteOut;
import cl.anatomix.dto.PageDto;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/**
 * Contrato de servicio del módulo estudiantil para gestionar apuntes personales privados.
 *
 * <p>Garantiza aislamiento estricto por propietario (el usuario autenticado con rol
 * {@code ESTUDIANTE} vigente), categoría anatómica opcional ({@code null} equivale a
 * «Sin categoría»), sanitización HTML, baja lógica, restauración y control optimista de versión.
 */
public interface ApuntePersonalService {

    /**
     * Lista paginadamente los apuntes propios del estudiante, activos o en papelera lógica.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si la cuenta no es estudiante activo; 400 si la búsqueda o categoría es inválida.
     */
    PageDto<ApunteOut> listar(UUID actor, String q, String categoria, boolean eliminados, Pageable pagina);

    /**
     * Consulta un apunte personal activo perteneciente al estudiante autenticado.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si la cuenta no es estudiante activo o el apunte pertenece a otro usuario; 404 si no existe o está eliminado.
     */
    ApunteOut detalle(UUID actor, UUID apunteId);

    /**
     * Crea un apunte personal privado sanitizando su contenido HTML y validando categoría y estructura.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si la cuenta no es estudiante activo; 400 si el contenido sanitizado queda vacío, excede 16 000 caracteres o las referencias no son válidas.
     */
    ApunteOut crear(UUID actor, ApunteIn entrada);

    /**
     * Actualiza un apunte personal activo propio exigiendo coincidencia de versión optimista.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si falta la versión o la entrada es inválida; 403 si no es propietario; 404 si no existe o está eliminado; 409 ante conflicto de versión.
     */
    ApunteOut editar(UUID actor, UUID apunteId, ApunteIn entrada);

    /**
     * Aplica baja lógica a un apunte personal activo perteneciente al estudiante.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es propietario; 404 si no existe o ya estaba eliminado; 409 ante conflicto de versión.
     */
    void eliminar(UUID actor, UUID apunteId, Long version);

    /**
     * Restaura un apunte personal previamente eliminado de forma lógica.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es propietario; 404 si no existe; 409 si ya se encontraba activo o existe conflicto de versión.
     */
    ApunteOut restaurar(UUID actor, UUID apunteId, Long version);
}
