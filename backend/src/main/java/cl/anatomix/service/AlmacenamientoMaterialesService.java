package cl.anatomix.service;

import java.io.IOException;
import java.io.InputStream;
import java.util.UUID;
import org.springframework.core.io.Resource;

/**
 * Contrato de servicio para el almacenamiento privado en disco de materiales adjuntos de cursos,
 * fuera de cualquier directorio estático expuesto públicamente.
 *
 * <p>Garantiza claves opacas relativas, prevención de salto de directorio (path traversal) y
 * borrado verificado para soportar la purga diferida D18.
 */
public interface AlmacenamientoMaterialesService {

    /**
     * Guarda contenido binario validado bajo una clave relativa opaca sin exponer rutas del sistema.
     *
     * @throws org.springframework.web.server.ResponseStatusException 500 si falla la escritura en disco.
     */
    String guardar(UUID cursoId, byte[] contenido);

    String guardarVideo(UUID videoId, InputStream contenido) throws IOException;

    /**
     * Carga un archivo previamente guardado verificando que permanezca dentro del directorio raíz autorizado.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si la clave es inválida o escapa de la raíz; 404 si el archivo no existe o no es legible.
     */
    Resource cargar(String claveRelativa);

    /** Elimina un archivo exclusivo de disco sin propagar fallos de entrada/salida durante limpiezas o rollback. */
    void eliminarSilencioso(String claveRelativa);

    /**
     * Elimina un archivo exclusivo verificando estrictamente que resuelve dentro de la raíz autorizada
     * y propagando errores de E/S para permitir reintentos recuperables post-commit (D18).
     *
     * @throws IOException si la ruta es un enlace simbólico, apunta a un directorio, escapa de la raíz real o falla el borrado.
     */
    boolean eliminarVerificado(String claveRelativa) throws IOException;

    /** Elimina el subdirectorio exclusivo del curso únicamente si quedó vacío dentro de la raíz autorizada. */
    void eliminarDirectorioCursoSiVacio(UUID cursoId);
}
