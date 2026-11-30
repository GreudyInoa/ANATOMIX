package cl.anatomix.service;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Servicio transaccional de purga definitiva D18 para cursos vencidos en papelera (> 168 h). */
public interface PurgaPapeleraService {

    /** Resultado de intentar purgar un curso individual. */
    record ResultadoPurgaCurso(boolean purgado, UUID cursoId, List<UUID> archivosPendientesIds) {}

    /** Lista un lote acotado de identificadores de cursos vencidos elegibles para purga. */
    List<UUID> buscarCursosVencidos(Instant corte, int limite);

    /**
     * Purga en una transacción un curso vencido bloqueando su fila, preservando usuarios, catálogo,
     * biblioteca/actividades reutilizables y auditoría obligatoria, y encolando archivos exclusivos.
     */
    ResultadoPurgaCurso purgarCursoSiVencido(UUID cursoId, Instant corte);

    /** Registra en auditoría un error controlado de purga sin exponer secretos. */
    void registrarErrorPurga(UUID cursoId, String motivoSanitizado);

    /** Lista archivos privados exclusivos pendientes de eliminación física post-commit. */
    List<UUID> buscarArchivosPendientes(Instant ahora, int limite);

    /** Intenta eliminar un archivo encolado y actualiza su estado o programa reintento recuperable. */
    boolean procesarArchivoPendiente(UUID pendienteId);
}
