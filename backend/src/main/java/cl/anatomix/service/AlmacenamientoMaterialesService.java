package cl.anatomix.service;

import java.io.IOException;
import java.util.UUID;
import org.springframework.core.io.Resource;

/** Almacenamiento privado local controlado para archivos de cursos (fuera de recursos estáticos). */
public interface AlmacenamientoMaterialesService {
    /** Guarda contenido validado bajo una clave relativa opaca sin exponer rutas del sistema. */
    String guardar(UUID cursoId, byte[] contenido);

    /** Carga un archivo previamente guardado verificando que permanezca dentro del directorio raíz. */
    Resource cargar(String claveRelativa);

    /** Elimina un archivo exclusivo de disco sin propagar fallos de E/S tras limpieza o rollback. */
    void eliminarSilencioso(String claveRelativa);

    /**
     * Elimina un archivo exclusivo verificando estrictamente que resuelve dentro de la raíz autorizada
     * y propagando errores de E/S para permitir reintentos recuperables post-commit (D18).
     */
    boolean eliminarVerificado(String claveRelativa) throws IOException;

    /** Elimina el subdirectorio exclusivo del curso solo si quedó vacío dentro de la raíz autorizada. */
    void eliminarDirectorioCursoSiVacio(UUID cursoId);
}
