package cl.anatomix.service;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Contrato de servicio transaccional para la purga definitiva diferida (decisión D18) de cursos
 * que superaron su plazo de retención en papelera (168 horas por defecto).
 *
 * <p>Separa el borrado SQL atómico de las dependencias exclusivas del curso del borrado físico de
 * archivos en disco, que se encola en {@code ArchivoPendientePurga} para su ejecución post-commit
 * con reintentos recuperables.
 */
public interface PurgaPapeleraService {

    /** Resultado de intentar purgar un curso vencido individual. */
    record ResultadoPurgaCurso(boolean purgado, UUID cursoId, List<UUID> archivosPendientesIds) {}

    /** Lista un lote acotado de identificadores de cursos en papelera vencidos antes del instante de corte. */
    List<UUID> buscarCursosVencidos(Instant corte, int limite);

    /**
     * Purga en una transacción SQL un curso vencido adquiriendo bloqueo pesimista sobre su fila.
     *
     * <p>Preserva cuentas de usuarios, roles, catálogo anatómico, actividades reutilizables de la
     * biblioteca y registros inmutables de auditoría, encolando los archivos físicos exclusivos del
     * curso para su eliminación post-commit.
     */
    ResultadoPurgaCurso purgarCursoSiVencido(UUID cursoId, Instant corte);

    ResultadoPurgaCurso eliminarCursoPropio(UUID actor, UUID cursoId, long version);

    /** Registra en {@code AuditoriaPapeleraCurso} un fallo controlado de purga sin exponer secretos. */
    void registrarErrorPurga(UUID cursoId, String motivoSanitizado);

    /** Lista identificadores de archivos físicos encolados pendientes de eliminación o reintento. */
    List<UUID> buscarArchivosPendientes(Instant ahora, int limite);

    /** Intenta eliminar físicamente un archivo encolado y actualiza su estado a eliminado o programa un reintento. */
    boolean procesarArchivoPendiente(UUID pendienteId);
}
