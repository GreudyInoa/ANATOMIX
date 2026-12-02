package cl.anatomix.service;

import cl.anatomix.dto.ExamenConfigIn;
import cl.anatomix.dto.ExamenCursoOut;
import cl.anatomix.dto.PreguntaExamenUpdateIn;
import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.dto.ReordenarExamenPreguntasIn;
import java.util.UUID;

/**
 * Contrato de servicio del módulo docente para configurar el examen final de un curso privado.
 *
 * <p>Modela el examen sobre la entidad {@code Actividad} ({@code MODO_EXAMEN_CURSO}), verifica
 * rol {@code DOCENTE} vigente y propiedad del curso, bloquea modificaciones cuando el examen está
 * publicado o registra entregas estudiantiles y exige control optimista de versión.
 */
public interface ExamenCursoService {

    /**
     * Obtiene la configuración actual del examen final del curso o una plantilla por defecto si aún no se ha creado.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @return configuración, preguntas con claves docentes y metadatos de editabilidad del examen.
     * @throws org.springframework.web.server.ResponseStatusException 401/403 si no es docente propietario; 404 si el curso no existe o está eliminado.
     */
    ExamenCursoOut obtener(UUID actor, UUID cursoId);

    /**
     * Crea o actualiza la configuración general del examen final (título, instrucciones, tiempo, intentos y umbral).
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada parámetros de configuración (tiempo 5–180 min opcional, intentos 1–10, aprobación 1–100 %) y versión esperada.
     * @return estado actualizado del examen final.
     * @throws org.springframework.web.server.ResponseStatusException 400 por parámetros fuera de rango; 403/404 por acceso o inexistencia; 409 si cambió la versión, no está en borrador o ya registra intentos.
     */
    ExamenCursoOut guardarConfiguracion(UUID actor, UUID cursoId, ExamenConfigIn entrada);

    /**
     * Agrega una nueva pregunta del motor común al examen final (creando la configuración por defecto si aún no existía).
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada definición validada de la pregunta (máximo 50 preguntas por examen y enunciado único).
     * @return examen final actualizado con la pregunta agregada.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la pregunta es inválida o se alcanzó el límite de 50; 409 si el enunciado está repetido o el examen no es editable.
     */
    ExamenCursoOut agregarPregunta(UUID actor, UUID cursoId, PreguntaMotorIn entrada);

    /**
     * Edita una pregunta existente del examen final aplicando control optimista de versión.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param preguntaId identificador de la pregunta a editar.
     * @param entrada versión esperada del examen y nueva definición de la pregunta.
     * @return examen final actualizado.
     * @throws org.springframework.web.server.ResponseStatusException 400 por pregunta inválida; 404 si el examen o la pregunta no existen; 409 por conflicto de versión, enunciado duplicado o examen no editable.
     */
    ExamenCursoOut editarPregunta(UUID actor, UUID cursoId, UUID preguntaId, PreguntaExamenUpdateIn entrada);

    /**
     * Elimina una pregunta del examen final y renumera de forma contigua el orden de las restantes.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param preguntaId identificador de la pregunta a eliminar.
     * @param version versión optimista esperada del examen.
     * @return examen final actualizado tras la eliminación y renumeración.
     * @throws org.springframework.web.server.ResponseStatusException 404 si el examen o pregunta no existen; 409 si el examen no es editable o difiere la versión.
     */
    ExamenCursoOut eliminarPregunta(UUID actor, UUID cursoId, UUID preguntaId, long version);

    /**
     * Persiste una nueva secuencia completa de orden para todas las preguntas del examen final.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada lista exacta sin duplicados de todos los identificadores de preguntas y versión esperada.
     * @return examen final con el nuevo orden aplicado.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la lista omite, repite o contiene preguntas ajenas; 404 si no existe examen; 409 si el examen no es editable o cambió la versión.
     */
    ExamenCursoOut reordenarPreguntas(UUID actor, UUID cursoId, ReordenarExamenPreguntasIn entrada);

    /**
     * Valida que el examen posea al menos una pregunta y persiste su configuración final sin publicar el curso.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada configuración final y versión esperada.
     * @return examen final validado y guardado.
     * @throws org.springframework.web.server.ResponseStatusException 400 si no existen preguntas o la configuración es inválida; 409 si el examen no es editable o cambió la versión.
     */
    ExamenCursoOut finalizar(UUID actor, UUID cursoId, ExamenConfigIn entrada);
}
