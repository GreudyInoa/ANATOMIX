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

    /**
     * Resultado de intentar purgar un curso vencido individual.
     *
     * @param purgado {@code true} si el curso seguía vencido y fue purgado; {@code false} si ya no era elegible.
     * @param cursoId identificador del curso evaluado.
     * @param archivosPendientesIds identificadores de registros encolados para borrado físico post-commit.
     */
    record ResultadoPurgaCurso(boolean purgado, UUID cursoId, List<UUID> archivosPendientesIds) {}

    /**
     * Lista un lote acotado de identificadores de cursos en papelera vencidos antes del instante de corte.
     *
     * @param corte fecha/hora límite de retención ({@code eliminadoEn <= corte}).
     * @param limite cantidad máxima solicitada (acotada internamente entre 1 y 200).
     * @return lista de identificadores de cursos elegibles para purga definitiva.
     */
    List<UUID> buscarCursosVencidos(Instant corte, int limite);

    /**
     * Purga en una transacción SQL un curso vencido adquiriendo bloqueo pesimista sobre su fila.
     *
     * <p>Preserva cuentas de usuarios, roles, catálogo anatómico, actividades reutilizables de la
     * biblioteca y registros inmutables de auditoría, encolando los archivos físicos exclusivos del
     * curso para su eliminación post-commit.
     *
     * @param cursoId identificador del curso candidato.
     * @param corte instante de corte que debe cumplirse al momento del bloqueo.
     * @return resultado indicando si se purgó y qué archivos físicos quedaron pendientes de borrado.
     */
    ResultadoPurgaCurso purgarCursoSiVencido(UUID cursoId, Instant corte);

    ResultadoPurgaCurso eliminarCursoPropio(UUID actor, UUID cursoId, long version);

    /**
     * Registra en {@code AuditoriaPapeleraCurso} un fallo controlado de purga sin exponer secretos.
     *
     * @param cursoId identificador del curso que falló durante el ciclo de purga.
     * @param motivoSanitizado resumen seguro del tipo de error ocurrido.
     */
    void registrarErrorPurga(UUID cursoId, String motivoSanitizado);

    /**
     * Lista identificadores de archivos físicos encolados pendientes de eliminación o reintento.
     *
     * @param ahora instante de referencia para evaluar la fecha del próximo intento.
     * @param limite cantidad máxima solicitada (acotada internamente entre 1 y 200).
     * @return lista de identificadores de {@code ArchivoPendientePurga} listos para procesar.
     */
    List<UUID> buscarArchivosPendientes(Instant ahora, int limite);

    /**
     * Intenta eliminar físicamente un archivo encolado y actualiza su estado a eliminado o programa un reintento.
     *
     * @param pendienteId identificador del registro en {@code ArchivoPendientePurga}.
     * @return {@code true} si el archivo quedó eliminado o ya no estaba pendiente; {@code false} si falló y se reprogramó.
     */
    boolean procesarArchivoPendiente(UUID pendienteId);
}
