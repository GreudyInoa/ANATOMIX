package cl.anatomix.service.impl;

import cl.anatomix.entity.Curso;
import cl.anatomix.entity.InscripcionCurso;
import cl.anatomix.entity.IntentoPracticaCurso;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.IntentoActividadRepository;
import cl.anatomix.repository.IntentoPracticaCursoRepository;
import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class PoliticaProteccionAcademicaCurso {
    private final InscripcionCursoRepository inscripciones;
    private final IntentoActividadRepository intentosActividad;
    private final IntentoPracticaCursoRepository intentosPractica;
    private final PoliticaPlazosCurso politicaPlazos;

    public PoliticaProteccionAcademicaCurso(
            InscripcionCursoRepository inscripciones,
            IntentoActividadRepository intentosActividad,
            IntentoPracticaCursoRepository intentosPractica,
            PoliticaPlazosCurso politicaPlazos) {
        this.inscripciones = inscripciones;
        this.intentosActividad = intentosActividad;
        this.intentosPractica = intentosPractica;
        this.politicaPlazos = politicaPlazos;
    }

    public record EstadoProteccion(
            boolean finalizado,
            boolean tieneInscritosActivos,
            boolean tieneHistorialAcademico,
            boolean puedeVolverABorrador,
            boolean protegidoAcademicamente) {}

    public boolean tieneHistorialAcademico(UUID cursoId) {
        return intentosPractica.existsByCursoId(cursoId)
                || intentosActividad.existeHistorialEnCurso(cursoId);
    }

    public boolean tieneIntentosEnCurso(UUID cursoId) {
        return intentosPractica.existsByCursoIdAndEstado(cursoId, IntentoPracticaCurso.ESTADO_INICIADO)
                || intentosActividad.existeIntentoEnCurso(cursoId);
    }

    public boolean tieneProteccionParaPurga(UUID cursoId) {
        return inscripciones.countByCursoIdAndEstado(cursoId, InscripcionCurso.ACTIVA) > 0
                || tieneHistorialAcademico(cursoId);
    }

    public Set<UUID> cursosConHistorialAcademico(Collection<UUID> cursoIds) {
        if (cursoIds == null || cursoIds.isEmpty()) {
            return Set.of();
        }
        Set<UUID> resultado = new HashSet<>(intentosPractica.findCursoIdsConIntentos(cursoIds));
        for (UUID id : intentosActividad.findCursoIdsConIntentos(cursoIds)) {
            if (id != null) {
                resultado.add(id);
            }
        }
        return resultado;
    }

    public EstadoProteccion evaluar(Curso curso) {
        long inscritosActivos = inscripciones.countByCursoIdAndEstado(curso.getId(), InscripcionCurso.ACTIVA);
        boolean tieneHistorial = tieneHistorialAcademico(curso.getId());
        return evaluar(curso, inscritosActivos, tieneHistorial);
    }

    public EstadoProteccion evaluar(Curso curso, long inscritosActivos, boolean tieneHistorial) {
        boolean finalizado = politicaPlazos.estaFinalizadoGeneral(curso);
        boolean tieneInscritos = inscritosActivos > 0;
        boolean publicado = Curso.PUBLICADO.equals(curso.getEstado());
        boolean puedeVolverABorrador = publicado && !finalizado && !tieneInscritos && !tieneHistorial;
        // Incluye cursos históricos en borrador que conservan inscritos o historial para impedir desbloqueo indirecto.
        boolean protegido = finalizado || tieneInscritos || tieneHistorial;
        return new EstadoProteccion(finalizado, tieneInscritos, tieneHistorial, puedeVolverABorrador, protegido);
    }

    public void validarRegresoABorrador(Curso curso) {
        EstadoProteccion estado = evaluar(curso);
        if (estado.finalizado()) {
            throw conflicto("No puedes devolver a borrador un curso finalizado.");
        }
        if (estado.tieneInscritosActivos()) {
            throw conflicto("No puedes devolver a borrador un curso con estudiantes inscritos.");
        }
        if (estado.tieneHistorialAcademico()) {
            throw conflicto("Este curso conserva historial académico y no puede volver a borrador.");
        }
    }

    public void validarEnvioAPapelera(Curso curso) {
        EstadoProteccion estado = evaluar(curso);
        if (estado.finalizado()) {
            throw conflicto("No puedes eliminar un curso finalizado.");
        }
        if (estado.tieneInscritosActivos()) {
            throw conflicto("No puedes eliminar un curso con estudiantes inscritos.");
        }
        if (estado.tieneHistorialAcademico()) {
            throw conflicto("Este curso conserva historial académico y no puede enviarse a la papelera.");
        }
    }

    public Instant validarYCalcularNuevaFechaFin(Curso curso, Integer nuevaDuracionSemanas) {
        if (politicaPlazos.estaFinalizadoGeneral(curso)) {
            throw conflicto("No puedes modificar la duración de un curso finalizado.");
        }
        if (curso.getPrimeraPublicacionEn() == null || nuevaDuracionSemanas == null || nuevaDuracionSemanas <= 0) {
            return curso.getFechaFinGeneral();
        }
        Instant nuevaFechaFin = politicaPlazos.calcularFechaFinDesdePrimeraPublicacion(
                curso.getPrimeraPublicacionEn(), nuevaDuracionSemanas);
        if (!nuevaFechaFin.isAfter(politicaPlazos.ahora())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La nueva duración produce una fecha límite general ya vencida. Elige una duración mayor.");
        }
        Integer duracionActual = curso.getDuracionSemanas();
        if (duracionActual != null && nuevaDuracionSemanas < duracionActual && tieneIntentosEnCurso(curso.getId())) {
            throw conflicto("No puedes reducir la duración mientras existan intentos evaluativos en curso.");
        }
        return nuevaFechaFin;
    }

    public void validarCambioAnatomia(Curso curso) {
        EstadoProteccion estado = evaluar(curso);
        if (!estado.protegidoAcademicamente()) {
            return;
        }
        if (estado.finalizado()) {
            throw conflicto("No puedes modificar los modelos anatómicos de un curso finalizado.");
        }
        if (estado.tieneInscritosActivos()) {
            throw conflicto("No puedes modificar los modelos anatómicos de un curso con estudiantes inscritos.");
        }
        throw conflicto("No puedes modificar los modelos anatómicos de un curso que conserva historial académico.");
    }

    public void validarModificacionPracticas(Curso curso) {
        EstadoProteccion estado = evaluar(curso);
        if (!estado.protegidoAcademicamente()) {
            return;
        }
        if (estado.finalizado()) {
            throw conflicto("No puedes modificar las prácticas de un curso finalizado.");
        }
        if (estado.tieneInscritosActivos()) {
            throw conflicto("No puedes modificar las prácticas de un curso con estudiantes inscritos.");
        }
        throw conflicto("No puedes modificar las prácticas de un curso que conserva historial académico.");
    }

    public void validarModificacionExamen(Curso curso) {
        EstadoProteccion estado = evaluar(curso);
        if (!estado.protegidoAcademicamente()) {
            return;
        }
        if (estado.finalizado()) {
            throw conflicto("No puedes modificar el examen final de un curso finalizado.");
        }
        if (estado.tieneInscritosActivos()) {
            throw conflicto("No puedes modificar el examen final de un curso con estudiantes inscritos.");
        }
        throw conflicto("No puedes modificar el examen final de un curso que conserva historial académico.");
    }

    public void validarEliminacionOSustitucionMaterial(Curso curso, boolean esEliminacion) {
        EstadoProteccion estado = evaluar(curso);
        if (!estado.protegidoAcademicamente()) {
            return;
        }
        String accion = esEliminacion ? "eliminar" : "sustituir";
        if (estado.finalizado()) {
            throw conflicto("No puedes " + accion + " materiales educativos de un curso finalizado.");
        }
        if (estado.tieneInscritosActivos()) {
            throw conflicto("No puedes " + accion + " materiales educativos de un curso con estudiantes inscritos.");
        }
        throw conflicto("No puedes " + accion + " materiales educativos de un curso que conserva historial académico.");
    }

    public void validarCambioAsociacionMaterial(Curso curso) {
        EstadoProteccion estado = evaluar(curso);
        if (!estado.protegidoAcademicamente()) {
            return;
        }
        if (estado.finalizado()) {
            throw conflicto("No puedes cambiar la asociación anatómica de un material en un curso finalizado.");
        }
        if (estado.tieneInscritosActivos()) {
            throw conflicto("No puedes cambiar la asociación anatómica de un material en un curso con estudiantes inscritos.");
        }
        throw conflicto("No puedes cambiar la asociación anatómica de un material en un curso que conserva historial académico.");
    }

    private ResponseStatusException conflicto(String mensaje) {
        return new ResponseStatusException(HttpStatus.CONFLICT, mensaje);
    }
}
