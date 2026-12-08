package cl.anatomix.service.impl;

import cl.anatomix.dto.ActividadDisponibleOut;
import cl.anatomix.dto.AsociarPracticasIn;
import cl.anatomix.dto.OrdenPracticaIn;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.PracticaCursoIn;
import cl.anatomix.dto.PracticaCursoOut;
import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.dto.ReordenarIdsIn;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.CursoActividad;
import cl.anatomix.entity.CursoModelo;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.OpcionRespuesta;
import cl.anatomix.entity.Pregunta;
import cl.anatomix.entity.TipoPregunta;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.CursoActividadRepository;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.IntentoActividadRepository;
import cl.anatomix.repository.IntentoPracticaCursoRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.MotorPreguntasService;
import cl.anatomix.service.PracticaCursoService;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link PracticaCursoService} reutilizando {@link Actividad} (herencia
 * {@code JOINED} sobre {@code recurso_educativo}) y el motor común {@link MotorPreguntasService}.
 *
 * <p>Precarga contexto de modelos, conteos de preguntas, cursos vinculados e intentos por lotes,
 * valida compatibilidad anatómica con el curso, aplica bloqueo optimista {@code @Version} y
 * desasocia {@code cursoId} en actividades compartidas o retiradas para protegerlas ante purga D18.
 */
@Service
@Transactional(readOnly = true)
public class PracticaCursoServiceImpl implements PracticaCursoService {
    private static final Set<String> TIPOS_VALIDOS = Set.of(
            Actividad.PRACTICA_QUIZ, Actividad.PRACTICA_VERDADERO_FALSO, Actividad.PRACTICA_MIXTA);

    private final CursoActividadRepository cursoActividades;
    private final ActividadRepository actividades;
    private final IntentoActividadRepository intentos;
    private final IntentoPracticaCursoRepository intentosPractica;
    private final CursoRepository cursos;
    private final UsuarioRepository usuarios;
    private final ModeloAnatomicoRepository modelos;
    private final UnidadAnatomicaRepository unidades;
    private final MotorPreguntasService motorPreguntas;
    private final PoliticaProteccionAcademicaCurso politicaProteccion;

    public PracticaCursoServiceImpl(
            CursoActividadRepository cursoActividades,
            ActividadRepository actividades,
            IntentoActividadRepository intentos,
            IntentoPracticaCursoRepository intentosPractica,
            CursoRepository cursos,
            UsuarioRepository usuarios,
            ModeloAnatomicoRepository modelos,
            UnidadAnatomicaRepository unidades,
            MotorPreguntasService motorPreguntas,
            PoliticaProteccionAcademicaCurso politicaProteccion) {
        this.cursoActividades = cursoActividades;
        this.actividades = actividades;
        this.intentos = intentos;
        this.intentosPractica = intentosPractica;
        this.cursos = cursos;
        this.usuarios = usuarios;
        this.modelos = modelos;
        this.unidades = unidades;
        this.motorPreguntas = motorPreguntas;
        this.politicaProteccion = politicaProteccion;
    }

    /** {@inheritDoc} */
    @Override
    public PageDto<PracticaCursoOut> listar(UUID actor, UUID cursoId, String q, String tipo, UUID modeloId,
            Pageable pagina) {
        docenteVigente(actor);
        cursoPropioActivo(actor, cursoId);
        String filtroTipo = limpiarTipo(tipo);
        String texto = limpiarBusqueda(q);
        Page<CursoActividad> resultado = modeloId != null
                ? cursoActividades.buscarActivasPorCursoYModelo(cursoId, texto, filtroTipo, modeloId, pagina)
                : cursoActividades.buscarActivasPorCurso(cursoId, texto, filtroTipo, pagina);
        List<Actividad> listaActividades = resultado.getContent().stream().map(CursoActividad::getActividad).toList();
        ContextoSalida ctx = cargarContexto(listaActividades);
        return PageDto.de(resultado.map(ca -> salida(actor, cursoId, ca, ca.getActividad(), ctx, false)));
    }

    /** {@inheritDoc} */
    @Override
    public PracticaCursoOut detalle(UUID actor, UUID cursoId, UUID actividadId) {
        docenteVigente(actor);
        cursoPropioActivo(actor, cursoId);
        CursoActividad vinculo = vinculoActivo(cursoId, actividadId);
        Actividad actividad = actividades.detalle(actividadId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Práctica no encontrada."));
        if (!actividad.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para acceder a esta práctica.");
        }
        ContextoSalida ctx = cargarContexto(List.of(actividad));
        return salida(actor, cursoId, vinculo, actividad, ctx, true);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public PracticaCursoOut crear(UUID actor, UUID cursoId, PracticaCursoIn entrada) {
        docenteVigente(actor);
        if (entrada.version() != 0) {
            throw error(HttpStatus.BAD_REQUEST, "La versión inicial debe ser cero.");
        }
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionPracticas(curso);
        validarCupoPracticaNueva(curso);
        List<PreguntaMotorIn> preguntasMotor = convertirPreguntasMotor(entrada);
        validarEntrada(curso, entrada, preguntasMotor);
        if (curso.usaPracticasPorModelo() && Curso.PUBLICADO.equals(curso.getEstado())
                && preguntasMotor.size() != objetivo(entrada)) {
            throw error(HttpStatus.CONFLICT,
                    "Pasa el curso a borrador antes de dejar la práctica incompleta.");
        }
        String tipo = motorPreguntas.derivarTipoPractica(preguntasMotor,
                limpiarTipoOpcional(entrada.tipoPractica()));
        AnatomiaResuelta anatomia = validarAnatomiaEnCurso(curso, entrada.modeloId(), entrada.estructuraIds());
        validarModeloDisponible(curso, anatomia.modeloId(), null);

        String tituloLimpio = entrada.titulo().trim();
        verificarTituloDisponibleEnBiblioteca(actor, tituloLimpio, UUID.randomUUID());

        Actividad nueva = Actividad.crearParaCurso(
                actor,
                curso.getId(),
                tituloLimpio,
                entrada.descripcion(),
                tipo,
                anatomia.unidadId(),
                anatomia.modeloId(),
                anatomia.estructuras());
        nueva.reemplazarPreguntas(motorPreguntas.construirPreguntas(preguntasMotor));
        if (curso.usaPracticasPorModelo()) nueva.configurarPreguntasObjetivo(objetivo(entrada));
        Actividad guardada = guardarActividad(nueva);

        int orden = entrada.orden() != null
                ? entrada.orden()
                : cursoActividades.findMaxOrdenByCursoId(curso.getId()).map(max -> max + 1).orElse(0);
        CursoActividad vinculo = cursoActividades.saveAndFlush(
                new CursoActividad(curso, guardada, orden, actor, CursoActividad.ORIGEN_CREADA));

        ContextoSalida ctx = cargarContexto(List.of(guardada));
        return salida(actor, cursoId, vinculo, guardada, ctx, true);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Ejecuta {@code flush()} al limpiar preguntas anteriores antes de insertar el nuevo listado.
     */
    @Override
    @Transactional
    public PracticaCursoOut editar(UUID actor, UUID cursoId, UUID actividadId, PracticaCursoIn entrada) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionPracticas(curso);
        CursoActividad vinculo = vinculoActivo(curso.getId(), actividadId);
        Actividad actividad = actividades.detalle(actividadId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Práctica no encontrada."));
        if (!actividad.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para editar esta práctica.");
        }
        if (vinculo.esVinculada()) {
            throw error(HttpStatus.CONFLICT,
                    "Esta práctica está vinculada desde Mi biblioteca y no puede editarse directamente desde el curso. Usa «Personalizar para este curso» para crear una copia editable.");
        }
        verificarVersion(actividad, entrada.version());
        if (intentos.existsByActividadId(actividadId) || intentosPractica.countRespuestasPorActividad(actividadId) > 0) {
            throw error(HttpStatus.CONFLICT, "La práctica ya tiene entregas registradas y no puede modificarse.");
        }
        if (cursoActividades.countCursosActivosPorActividad(actividadId) > 1) {
            throw error(HttpStatus.CONFLICT,
                    "La actividad se comparte con otros cursos. Crea una copia antes de editar su contenido.");
        }

        List<PreguntaMotorIn> preguntasMotor = convertirPreguntasMotor(entrada);
        validarEntrada(curso, entrada, preguntasMotor);
        if (curso.usaPracticasPorModelo() && Curso.PUBLICADO.equals(curso.getEstado())
                && preguntasMotor.size() != objetivo(entrada)) {
            throw error(HttpStatus.CONFLICT,
                    "Pasa el curso a borrador antes de dejar la práctica incompleta.");
        }
        String tipo = motorPreguntas.derivarTipoPractica(preguntasMotor,
                limpiarTipoOpcional(entrada.tipoPractica()));
        AnatomiaResuelta anatomia = validarAnatomiaEnCurso(curso, entrada.modeloId(), entrada.estructuraIds());
        validarModeloDisponible(curso, anatomia.modeloId(), actividadId);

        String tituloLimpio = entrada.titulo().trim();
        if (actividad.isDisponibleBiblioteca()) {
            verificarTituloDisponibleEnBiblioteca(actor, tituloLimpio, actividad.getId());
        } else if (actividades.existeEnCursoConTitulo(curso.getId(), tituloLimpio, actividad.getId())) {
            throw error(HttpStatus.CONFLICT,
                    "Ya existe otra práctica con el nombre «" + tituloLimpio + "» en este curso.");
        }

        actividad.editarPractica(
                actor,
                tituloLimpio,
                entrada.descripcion(),
                tipo,
                anatomia.unidadId(),
                anatomia.modeloId(),
                anatomia.estructuras());
        actividad.reemplazarPreguntas(List.of());
        actividades.flush();
        actividad.reemplazarPreguntas(motorPreguntas.construirPreguntas(preguntasMotor));
        if (curso.usaPracticasPorModelo()) actividad.configurarPreguntasObjetivo(objetivo(entrada));
        Actividad guardada = guardarActividad(actividad);

        if (entrada.orden() != null) {
            vinculo.actualizarOrden(entrada.orden());
            cursoActividades.saveAndFlush(vinculo);
        }

        ContextoSalida ctx = cargarContexto(List.of(guardada));
        return salida(actor, cursoId, vinculo, guardada, ctx, true);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public PracticaCursoOut actualizarOrden(UUID actor, UUID cursoId, UUID actividadId, OrdenPracticaIn entrada) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionPracticas(curso);
        CursoActividad vinculo = vinculoActivo(cursoId, actividadId);
        Actividad actividad = vinculo.getActividad();
        if (!actividad.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso sobre esta práctica.");
        }
        vinculo.actualizarOrden(entrada.orden());
        CursoActividad guardado = cursoActividades.saveAndFlush(vinculo);
        ContextoSalida ctx = cargarContexto(List.of(actividad));
        return salida(actor, cursoId, guardado, actividad, ctx, false);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public List<PracticaCursoOut> reordenar(UUID actor, UUID cursoId, ReordenarIdsIn entrada) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionPracticas(curso);

        Set<UUID> idsUnicos = new LinkedHashSet<>();
        for (UUID id : entrada.ids()) {
            if (!idsUnicos.add(id)) {
                throw error(HttpStatus.BAD_REQUEST, "No puedes repetir prácticas al reordenar.");
            }
        }

        List<CursoActividad> activas = cursoActividades.findActivasPorCurso(cursoId);
        Map<UUID, CursoActividad> porActividadId = activas.stream()
                .collect(Collectors.toMap(ca -> ca.getActividad().getId(), Function.identity()));

        List<CursoActividad> ordenadas = new ArrayList<>(activas.size());
        for (UUID id : idsUnicos) {
            CursoActividad ca = porActividadId.get(id);
            if (ca == null) {
                throw error(HttpStatus.BAD_REQUEST, "Una práctica indicada no pertenece a este curso.");
            }
            if (!ca.getActividad().getDocenteId().equals(actor)) {
                throw error(HttpStatus.FORBIDDEN, "No tienes permiso sobre una de las prácticas del curso.");
            }
            ordenadas.add(ca);
        }
        for (CursoActividad ca : activas) {
            if (!idsUnicos.contains(ca.getActividad().getId())) {
                ordenadas.add(ca);
            }
        }

        for (int i = 0; i < ordenadas.size(); i++) {
            ordenadas.get(i).actualizarOrden(i);
        }
        cursoActividades.saveAll(ordenadas);
        cursoActividades.flush();

        List<Actividad> listaActividades = ordenadas.stream().map(CursoActividad::getActividad).toList();
        ContextoSalida ctx = cargarContexto(listaActividades);
        List<PracticaCursoOut> respuesta = new ArrayList<>(ordenadas.size());
        for (CursoActividad ca : ordenadas) {
            respuesta.add(salida(actor, cursoId, ca, ca.getActividad(), ctx, false));
        }
        return respuesta;
    }

    /** {@inheritDoc} */
    @Override
    public PageDto<ActividadDisponibleOut> disponibles(UUID actor, UUID cursoId, String q, String tipo, UUID modeloId,
            Pageable pagina) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivo(actor, cursoId);
        String filtroTipo = limpiarTipo(tipo);
        String texto = limpiarBusqueda(q);
        Page<Actividad> resultado = modeloId != null
                ? actividades.buscarDisponiblesParaCursoPorModelo(actor, cursoId, texto, filtroTipo, modeloId, pagina)
                : actividades.buscarDisponiblesParaCurso(actor, cursoId, texto, filtroTipo, pagina);
        List<Actividad> items = resultado.getContent();
        ContextoSalida ctx = cargarContexto(items);
        Map<UUID, Set<UUID>> anatomiaCurso = mapaAnatomiaCurso(curso);
        Set<UUID> ocupados = curso.usaPracticasPorModelo()
                ? cursoActividades.findActivasPorCurso(cursoId).stream()
                        .map(vinculo -> vinculo.getActividad().getModeloId())
                        .collect(Collectors.toSet())
                : Set.of();
        return PageDto.de(resultado.map(a -> salidaDisponible(a, anatomiaCurso, ocupados,
                curso.usaPracticasPorModelo(), ctx)));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public List<PracticaCursoOut> asociarExistentes(UUID actor, UUID cursoId, AsociarPracticasIn entrada) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionPracticas(curso);
        if (curso.usaReglaEducativaNueva()) {
            if (!curso.usaPracticasPorModelo() && entrada.actividadIds().size() != 1) {
                throw error(HttpStatus.BAD_REQUEST, "Selecciona una sola práctica para este curso.");
            }
            validarCupoPracticaNueva(curso);
        }
        String modo = entrada.modoIncorporacion() == null ? "VINCULAR" : entrada.modoIncorporacion().trim().toUpperCase();
        if (!"VINCULAR".equals(modo) && !"COPIA".equals(modo)) {
            throw error(HttpStatus.BAD_REQUEST, "Modo de incorporación inválido.");
        }
        boolean crearCopia = "COPIA".equals(modo);
        boolean guardarCopiaEnBiblioteca = crearCopia && entrada.conservarEnBiblioteca();
        if (curso.usaPracticasPorModelo()) cursos.bloquearPorId(cursoId);

        Set<UUID> idsUnicos = new LinkedHashSet<>();
        Set<UUID> modelosSeleccionados = new HashSet<>();
        for (UUID id : entrada.actividadIds()) {
            if (!idsUnicos.add(id)) {
                throw error(HttpStatus.BAD_REQUEST, "No puedes repetir la misma actividad en la selección.");
            }
        }
        Map<UUID, Actividad> encontradas = new HashMap<>();
        if (crearCopia) {
            for (UUID id : idsUnicos) {
                actividades.detalle(id).ifPresent(act -> encontradas.put(act.getId(), act));
            }
        } else {
            actividades.findAllById(idsUnicos).forEach(act -> encontradas.put(act.getId(), act));
        }
        Map<UUID, Set<UUID>> anatomiaCurso = mapaAnatomiaCurso(curso);

        List<Actividad> ordenadas = new ArrayList<>(idsUnicos.size());
        for (UUID id : idsUnicos) {
            Actividad act = encontradas.get(id);
            if (act == null || Actividad.ESTADO_ELIMINADA.equals(act.getEstado())
                    || Actividad.MODO_EXAMEN_CURSO.equals(act.getModo())
                    || !act.isDisponibleBiblioteca()) {
                throw error(HttpStatus.NOT_FOUND, "Alguna actividad seleccionada no existe o no está disponible en Mi biblioteca.");
            }
            if (!act.getDocenteId().equals(actor)) {
                throw error(HttpStatus.FORBIDDEN, "No tienes permiso para asociar actividades privadas ajenas.");
            }
            if (!crearCopia && cursoActividades.existsByCursoIdAndActividadId(curso.getId(), act.getId())) {
                throw error(HttpStatus.CONFLICT, "Una o más actividades ya están asociadas a este curso.");
            }
            String motivo = evaluarIncompatibilidad(act, anatomiaCurso);
            if (motivo != null) {
                throw error(HttpStatus.BAD_REQUEST, motivo);
            }
            validarModeloDisponible(curso, act.getModeloId(), null);
            if (curso.usaPracticasPorModelo() && !modelosSeleccionados.add(act.getModeloId())) {
                throw error(HttpStatus.CONFLICT, "Selecciona una sola práctica por modelo anatómico.");
            }
            ordenadas.add(act);
        }

        int siguienteOrden = cursoActividades.findMaxOrdenByCursoId(curso.getId()).map(max -> max + 1).orElse(0);
        List<CursoActividad> creadas = new ArrayList<>(ordenadas.size());
        List<Actividad> resultantes = new ArrayList<>(ordenadas.size());
        for (Actividad act : ordenadas) {
            Actividad destino;
            if (crearCopia) {
                destino = clonarActividadParaCurso(actor, curso, act, guardarCopiaEnBiblioteca, UUID.randomUUID());
            } else {
                // D18: si la actividad era exclusiva de otro curso, pasa a ser compartida (curso_id = NULL)
                // para evitar que una purga futura del curso original elimine una actividad compartida.
                if (act.getCursoId() != null && !act.getCursoId().equals(curso.getId())) {
                    act.desasociarExclusividadCurso(actor);
                    actividades.saveAndFlush(act);
                }
                if (curso.usaPracticasPorModelo() && act.getPreguntasObjetivo() == null) {
                    act.configurarPreguntasObjetivo(Math.max(1, Math.min(20, act.getPreguntas().size())));
                    actividades.saveAndFlush(act);
                }
                destino = act;
            }
            String origenIncorporacion = crearCopia
                    ? CursoActividad.ORIGEN_COPIA
                    : CursoActividad.ORIGEN_VINCULADA;
            CursoActividad ca = new CursoActividad(curso, destino, siguienteOrden++, actor, origenIncorporacion);
            creadas.add(guardarVinculo(ca));
            resultantes.add(destino);
        }

        ContextoSalida ctx = cargarContexto(resultantes);
        List<PracticaCursoOut> respuesta = new ArrayList<>(creadas.size());
        for (CursoActividad ca : creadas) {
            respuesta.add(salida(actor, cursoId, ca, ca.getActividad(), ctx, false));
        }
        return respuesta;
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public void retirarDelCurso(UUID actor, UUID cursoId, UUID actividadId) {
        retirarDelCurso(actor, cursoId, actividadId, false, null);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public void retirarDelCurso(UUID actor, UUID cursoId, UUID actividadId, boolean guardarEnBiblioteca) {
        retirarDelCurso(actor, cursoId, actividadId, guardarEnBiblioteca, null);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public void retirarDelCurso(UUID actor, UUID cursoId, UUID actividadId, boolean guardarEnBiblioteca,
            String nuevoTitulo) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionPracticas(curso);
        if (curso.usaPracticasPorModelo() && Curso.PUBLICADO.equals(curso.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Pasa el curso a borrador antes de retirar una práctica.");
        }
        boolean tieneHistorial = intentos.existsByActividadId(actividadId)
                || intentosPractica.countRespuestasPorActividad(actividadId) > 0;
        if (curso.usaPracticasPorModelo() && tieneHistorial) {
            throw error(HttpStatus.CONFLICT, "La práctica conserva intentos y no puede retirarse de este curso.");
        }
        CursoActividad vinculo = vinculoActivo(cursoId, actividadId);
        Actividad actividad = vinculo.getActividad();
        if (!actividad.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso sobre esta práctica.");
        }
        if (guardarEnBiblioteca && !actividad.isDisponibleBiblioteca()) {
            String tituloFinal = resolverTituloParaBiblioteca(actividad, nuevoTitulo, tieneHistorial);
            verificarTituloDisponibleEnBiblioteca(actor, tituloFinal, actividad.getId());
            actividad.guardarEnBiblioteca(actor, tituloFinal);
            guardarActividad(actividad);
        }
        cursoActividades.delete(vinculo);
        cursoActividades.flush();

        if (!actividad.isDisponibleBiblioteca()) {
            long cursosRestantes = cursoActividades.countTodosLosCursosPorActividad(actividadId);
            if (cursosRestantes == 0 && !tieneHistorial) {
                actividad.eliminar(actor);
                guardarActividad(actividad);
                return;
            }
        }
        if (cursoId.equals(actividad.getCursoId())) {
            actividad.desasociarExclusividadCurso(actor);
            actividades.saveAndFlush(actividad);
        }
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public PracticaCursoOut guardarEnBiblioteca(UUID actor, UUID cursoId, UUID actividadId) {
        return guardarEnBiblioteca(actor, cursoId, actividadId, null);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public PracticaCursoOut guardarEnBiblioteca(UUID actor, UUID cursoId, UUID actividadId, String nuevoTitulo) {
        docenteVigente(actor);
        cursoPropioActivo(actor, cursoId);
        CursoActividad vinculo = vinculoActivo(cursoId, actividadId);
        Actividad actividad = vinculo.getActividad();
        if (!actividad.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso sobre esta práctica.");
        }
        if (!actividad.isDisponibleBiblioteca()) {
            boolean tieneHistorial = intentos.existsByActividadId(actividadId)
                    || intentosPractica.countRespuestasPorActividad(actividadId) > 0;
            String tituloFinal = resolverTituloParaBiblioteca(actividad, nuevoTitulo, tieneHistorial);
            verificarTituloDisponibleEnBiblioteca(actor, tituloFinal, actividad.getId());
            actividad.guardarEnBiblioteca(actor, tituloFinal);
            guardarActividad(actividad);
        }
        ContextoSalida ctx = cargarContexto(List.of(actividad));
        return salida(actor, cursoId, vinculo, actividad, ctx, false);
    }

    private String resolverTituloParaBiblioteca(Actividad actividad, String nuevoTitulo, boolean tieneHistorial) {
        if (nuevoTitulo == null) {
            return actividad.getTitulo().trim();
        }
        validarTextoSeguro(nuevoTitulo, "Ingresa un nombre válido para la actividad.");
        String limpio = nuevoTitulo.trim();
        if (limpio.length() > 200) {
            throw error(HttpStatus.BAD_REQUEST, "El nombre puede tener hasta 200 caracteres.");
        }
        if (tieneHistorial && !limpio.equalsIgnoreCase(actividad.getTitulo().trim())) {
            throw error(HttpStatus.CONFLICT,
                    "Esta práctica conserva entregas registradas y no puede cambiar de nombre.");
        }
        return limpio;
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public PracticaCursoOut crearCopiaPersonalizada(UUID actor, UUID cursoId, UUID actividadId,
            boolean guardarEnBiblioteca) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionPracticas(curso);
        if (curso.usaPracticasPorModelo() && Curso.PUBLICADO.equals(curso.getEstado())) {
            throw error(HttpStatus.CONFLICT,
                    "Pasa el curso a borrador antes de sustituir la práctica por una copia editable.");
        }
        CursoActividad vinculo = vinculoActivo(cursoId, actividadId);
        Actividad origen = actividades.detalle(actividadId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Práctica no encontrada."));
        if (!origen.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso sobre esta práctica.");
        }
        if (intentos.existsByCursoIdAndActividadId(cursoId, actividadId)
                || intentosPractica.countRespuestasPorCursoYActividad(cursoId, actividadId) > 0) {
            throw error(HttpStatus.CONFLICT,
                    "Esta práctica ya tiene entregas registradas en este curso y no puede sustituirse.");
        }

        int ordenActual = vinculo.getOrden();
        cursoActividades.delete(vinculo);
        cursoActividades.flush();
        if (cursoId.equals(origen.getCursoId())) {
            origen.desasociarExclusividadCurso(actor);
            actividades.saveAndFlush(origen);
        }

        Actividad copia = clonarActividadParaCurso(actor, curso, origen, guardarEnBiblioteca, origen.getId());
        CursoActividad nuevoVinculo = guardarVinculo(
                new CursoActividad(curso, copia, ordenActual, actor, CursoActividad.ORIGEN_COPIA));
        ContextoSalida ctx = cargarContexto(List.of(copia));
        return salida(actor, cursoId, nuevoVinculo, copia, ctx, true);
    }

    private Actividad clonarActividadParaCurso(UUID actor, Curso curso, Actividad origen,
            boolean guardarEnBiblioteca, UUID idExcluidoEnCurso) {
        String tituloCopia = origen.getTitulo() == null || origen.getTitulo().isBlank()
                ? "Práctica del curso"
                : origen.getTitulo().trim();
        if (guardarEnBiblioteca) {
            verificarTituloDisponibleEnBiblioteca(actor, tituloCopia, UUID.randomUUID());
        }
        if (actividades.existeEnCursoConTitulo(curso.getId(), tituloCopia, idExcluidoEnCurso)) {
            throw error(HttpStatus.CONFLICT,
                    "Ya existe una práctica con el nombre «" + tituloCopia
                            + "» en este curso. Cambia el nombre de la existente antes de crear otra copia.");
        }
        Integer objetivoCopia = origen.getPreguntasObjetivo();
        if (curso.usaPracticasPorModelo() && objetivoCopia == null) {
            objetivoCopia = Math.max(1, Math.min(20, origen.getPreguntas().size()));
        }
        Actividad copia = Actividad.crearCopiaParaCurso(
                actor, curso.getId(), origen, tituloCopia, guardarEnBiblioteca, objetivoCopia);
        List<Pregunta> preguntasClonadas = origen.getPreguntas().stream()
                .sorted(Comparator.comparingInt(Pregunta::getOrden))
                .map(p -> {
                    Pregunta nueva = new Pregunta(
                            p.getTipo(), p.getEnunciado(), p.getExplicacion(),
                            p.getPuntos(), p.getOrden(), p.isSeleccionMultiple());
                    p.getOpciones().stream()
                            .sorted(Comparator.comparingInt(OpcionRespuesta::getOrden))
                            .forEach(o -> nueva.agregar(new OpcionRespuesta(o.getTexto(), o.getOrden(), o.isCorrecta())));
                    return nueva;
                })
                .toList();
        copia.reemplazarPreguntas(preguntasClonadas);
        return guardarActividad(copia);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public void eliminarExclusiva(UUID actor, UUID cursoId, UUID actividadId, long version) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionPracticas(curso);
        if (curso.usaPracticasPorModelo()) {
            throw error(HttpStatus.CONFLICT,
                    "Retira la práctica del curso y elimínala desde Actividades si ya no la necesitas.");
        }
        CursoActividad vinculo = vinculoActivo(cursoId, actividadId);
        Actividad actividad = vinculo.getActividad();
        if (!actividad.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para eliminar esta práctica.");
        }
        verificarVersion(actividad, version);
        long cursosActivos = cursoActividades.countCursosActivosPorActividad(actividad.getId());
        boolean esExclusiva = esExclusivaDelCurso(cursoId, actividad, cursosActivos);
        if (!esExclusiva) {
            throw error(HttpStatus.CONFLICT,
                    "No puedes eliminar una actividad compartida desde este curso. Usa «Retirar del curso».");
        }
        cursoActividades.delete(vinculo);
        cursoActividades.flush();
        actividad.eliminar(actor);
        guardarActividad(actividad);
    }

    private void validarCupoPracticaNueva(Curso curso) {
        if (!curso.usaReglaEducativaNueva()) return;
        cursos.bloquearPorId(curso.getId());
        if (curso.usaPracticasPorModelo()) return;
        if (cursoActividades.countActivasPorCurso(curso.getId()) > 0) {
            throw error(HttpStatus.CONFLICT,
                    "Este curso ya tiene una práctica. Puedes consultar o editar la existente.");
        }
    }

    private void validarModeloDisponible(Curso curso, UUID modeloId, UUID actividadActual) {
        if (!curso.usaPracticasPorModelo()) return;
        if (modeloId == null) {
            throw error(HttpStatus.BAD_REQUEST, "Selecciona un modelo anatómico del curso para esta práctica.");
        }
        boolean ocupado = cursoActividades.findActivasPorCurso(curso.getId()).stream()
                .anyMatch(vinculo -> !vinculo.getActividad().getId().equals(actividadActual)
                        && modeloId.equals(vinculo.getActividad().getModeloId()));
        if (ocupado) {
            throw error(HttpStatus.CONFLICT, "Este modelo anatómico ya tiene una práctica en el curso.");
        }
    }

    private int objetivo(PracticaCursoIn entrada) {
        return entrada.preguntasObjetivo() == null ? 20 : entrada.preguntasObjetivo();
    }

    private void docenteVigente(UUID actor) {
        Usuario usuario = usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        if (!usuario.getRoles().contains("DOCENTE")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere acceso docente vigente.");
        }
    }

    private Curso cursoPropioActivo(UUID actor, UUID cursoId) {
        Curso curso = cursos.findById(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!curso.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para acceder a este curso.");
        }
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        return curso;
    }

    private Curso cursoPropioActivoBloqueado(UUID actor, UUID cursoId) {
        Curso curso = cursos.bloquearPorId(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!curso.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para acceder a este curso.");
        }
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        return curso;
    }

    private CursoActividad vinculoActivo(UUID cursoId, UUID actividadId) {
        return cursoActividades.findActivaPorCursoYActividad(cursoId, actividadId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "La práctica no está asociada a este curso."));
    }

    private String validarTipo(String tipo) {
        if (tipo == null || !TIPOS_VALIDOS.contains(tipo.trim())) {
            throw error(HttpStatus.BAD_REQUEST, "Tipo de práctica no soportado. Usa Quiz, Verdadero/Falso o Mixta.");
        }
        return tipo.trim();
    }

    private String limpiarTipoOpcional(String tipo) {
        if (tipo == null || tipo.isBlank()) return Actividad.PRACTICA_QUIZ;
        return validarTipo(tipo);
    }

    private String limpiarTipo(String tipo) {
        if (tipo == null || tipo.isBlank()) return "";
        return validarTipo(tipo);
    }

    private String limpiarBusqueda(String q) {
        if (q == null || q.isBlank()) return "";
        String limpia = q.trim();
        if (limpia.length() > 160 || limpia.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "Revisa el texto de búsqueda.");
        }
        return limpia;
    }

    private List<PreguntaMotorIn> convertirPreguntasMotor(PracticaCursoIn entrada) {
        String tipoPorDefecto = Actividad.PRACTICA_VERDADERO_FALSO.equals(
                entrada.tipoPractica() == null ? "" : entrada.tipoPractica().trim())
                ? TipoPregunta.VERDADERO_FALSO.name()
                : TipoPregunta.ALTERNATIVAS.name();
        if (entrada.preguntas() == null) {
            return List.of();
        }
        List<PreguntaMotorIn> lista = new ArrayList<>(entrada.preguntas().size());
        for (PracticaCursoIn.PreguntaPracticaIn p : entrada.preguntas()) {
            String tipoPregunta = (p.tipo() == null || p.tipo().isBlank()) ? tipoPorDefecto : p.tipo().trim();
            boolean multiple = Boolean.TRUE.equals(p.seleccionMultiple());
            List<PreguntaMotorIn.OpcionIn> opciones = p.opciones() == null
                    ? List.of()
                    : p.opciones().stream()
                            .map(o -> new PreguntaMotorIn.OpcionIn(o.texto(), o.correcta()))
                            .toList();
            lista.add(new PreguntaMotorIn(
                    tipoPregunta,
                    p.enunciado(),
                    p.explicacion(),
                    p.puntos(),
                    multiple,
                    opciones));
        }
        return lista;
    }

    private void validarEntrada(Curso curso, PracticaCursoIn entrada, List<PreguntaMotorIn> preguntasMotor) {
        validarTextoSeguro(entrada.titulo(), "Ingresa un nombre válido para la práctica.");
        validarTextoSeguro(entrada.descripcion(), "Ingresa una descripción válida para la práctica.");
        if (curso.usaPracticasPorModelo() && preguntasMotor.size() > objetivo(entrada)) {
            throw error(HttpStatus.BAD_REQUEST, "La práctica supera su cantidad objetivo de preguntas.");
        }
        if (!preguntasMotor.isEmpty() || !curso.usaPracticasPorModelo()) {
            motorPreguntas.validarListaPreguntas(preguntasMotor, 1, 20);
        }
    }

    private record AnatomiaResuelta(UUID unidadId, UUID modeloId, Set<EstructuraAnatomica> estructuras) {}

    private AnatomiaResuelta validarAnatomiaEnCurso(Curso curso, UUID modeloId, List<UUID> estructuraIds) {
        List<UUID> pedidas = estructuraIds == null ? List.of() : estructuraIds;
        if (modeloId == null) {
            if (!pedidas.isEmpty()) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Para asociar estructuras debes seleccionar primero un modelo anatómico del curso.");
            }
            return new AnatomiaResuelta(Actividad.OJO_ID, null, Set.of());
        }
        CursoModelo seleccion = curso.getModelos().stream()
                .filter(cm -> cm.getModeloId().equals(modeloId))
                .findFirst()
                .orElseThrow(() -> error(HttpStatus.BAD_REQUEST,
                        "El modelo anatómico seleccionado no forma parte de este curso."));
        ModeloAnatomico modelo = modelos.findById(modeloId)
                .filter(ModeloAnatomico::estaUtilizable)
                .orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "El modelo anatómico no está disponible."));

        Map<UUID, EstructuraAnatomica> disponibles = seleccion.getEstructuras().stream()
                .collect(Collectors.toMap(EstructuraAnatomica::getId, Function.identity()));
        Set<UUID> vistas = new HashSet<>();
        Set<EstructuraAnatomica> resueltas = new HashSet<>();
        for (UUID estId : pedidas) {
            if (!vistas.add(estId)) {
                throw error(HttpStatus.BAD_REQUEST, "No puedes repetir estructuras en la misma práctica.");
            }
            EstructuraAnatomica estructura = disponibles.get(estId);
            if (estructura == null) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Alguna estructura anatómica indicada no está incluida en este curso.");
            }
            resueltas.add(estructura);
        }
        return new AnatomiaResuelta(modelo.getUnidadId(), modelo.getId(), resueltas);
    }

    private Map<UUID, Set<UUID>> mapaAnatomiaCurso(Curso curso) {
        return curso.getModelos().stream().collect(Collectors.toMap(
                CursoModelo::getModeloId,
                cm -> cm.getEstructuras().stream().map(EstructuraAnatomica::getId).collect(Collectors.toSet())));
    }

    private String evaluarIncompatibilidad(Actividad act, Map<UUID, Set<UUID>> anatomiaCurso) {
        UUID modeloId = act.getModeloId();
        if (modeloId == null) return null;
        Set<UUID> estructurasCurso = anatomiaCurso.get(modeloId);
        if (estructurasCurso == null) {
            return "La actividad «" + act.getTitulo() + "» usa un modelo anatómico que no está incluido en este curso.";
        }
        for (EstructuraAnatomica est : act.getEstructuras()) {
            if (!estructurasCurso.contains(est.getId())) {
                return "La actividad «" + act.getTitulo() + "» usa estructuras que no están incluidas en este curso.";
            }
        }
        return null;
    }

    private boolean esExclusivaDelCurso(UUID cursoId, Actividad actividad, long cursosActivosVinculados) {
        return cursoId.equals(actividad.getCursoId())
                && Actividad.MODO_CURSO.equals(actividad.getModo())
                && cursosActivosVinculados <= 1;
    }

    private void verificarVersion(Actividad actividad, long version) {
        if (actividad.getVersion() != version) {
            throw error(HttpStatus.CONFLICT, "La práctica cambió; actualiza la lista e inténtalo de nuevo.");
        }
    }

    private void verificarTituloDisponibleEnBiblioteca(UUID actor, String titulo, UUID idExcluido) {
        String limpio = titulo == null ? "" : titulo.trim();
        if (actividades.existeEnBibliotecaConTitulo(actor, limpio, idExcluido)) {
            throw error(HttpStatus.CONFLICT, "Ya existe una actividad con este nombre. Elige otro.");
        }
    }

    private Actividad guardarActividad(Actividad actividad) {
        try {
            return actividades.saveAndFlush(actividad);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "La práctica cambió; actualiza la lista e inténtalo de nuevo.");
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT, "Ya tienes una actividad activa con ese título.");
        }
    }

    private CursoActividad guardarVinculo(CursoActividad ca) {
        try {
            return cursoActividades.saveAndFlush(ca);
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT, "La actividad ya está asociada a este curso.");
        }
    }

    private void validarTextoSeguro(String texto, String mensaje) {
        if (texto == null || texto.isBlank() || texto.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, mensaje);
        }
    }

    private record ModeloInfo(String nombre, String slug) {}

    private record ContextoSalida(
            Map<UUID, ModeloInfo> modelosPorId,
            Map<UUID, Integer> preguntasPorActividad,
            Map<UUID, Long> cursosPorActividad,
            Set<UUID> actividadesConIntentos) {}

    private ContextoSalida cargarContexto(Collection<Actividad> lista) {
        if (lista.isEmpty()) {
            return new ContextoSalida(Map.of(), Map.of(), Map.of(), Set.of());
        }
        Set<UUID> actividadIds = lista.stream().map(Actividad::getId).collect(Collectors.toSet());
        Set<UUID> modeloIds = lista.stream().map(Actividad::getModeloId).filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<UUID, ModeloInfo> modelosMap = new HashMap<>();
        if (!modeloIds.isEmpty()) {
            List<ModeloAnatomico> encontrados = modelos.findAllById(modeloIds);
            Set<UUID> unidadIds = encontrados.stream().map(ModeloAnatomico::getUnidadId).collect(Collectors.toSet());
            Map<UUID, UnidadAnatomica> unidadesMap = unidadIds.isEmpty()
                    ? Map.of()
                    : unidades.findAllById(unidadIds).stream()
                            .collect(Collectors.toMap(UnidadAnatomica::getId, Function.identity()));
            for (ModeloAnatomico m : encontrados) {
                UnidadAnatomica u = unidadesMap.get(m.getUnidadId());
                if (u != null) {
                    modelosMap.put(m.getId(), new ModeloInfo(u.getNombre(), u.getSlug()));
                }
            }
        }

        Map<UUID, Integer> conteoPreguntas = new HashMap<>();
        for (Object[] fila : actividades.contarPreguntasPorActividades(actividadIds)) {
            conteoPreguntas.put((UUID) fila[0], ((Number) fila[1]).intValue());
        }

        Map<UUID, Long> conteoCursos = new HashMap<>();
        for (Object[] fila : cursoActividades.contarCursosActivosPorActividades(actividadIds)) {
            conteoCursos.put((UUID) fila[0], ((Number) fila[1]).longValue());
        }

        Set<UUID> conIntentos = new HashSet<>(intentos.findActividadIdsConIntentos(actividadIds));
        conIntentos.addAll(intentosPractica.findActividadIdsConRespuestas(actividadIds));
        return new ContextoSalida(modelosMap, conteoPreguntas, conteoCursos, conIntentos);
    }

    private PracticaCursoOut salida(UUID actor, UUID cursoId, CursoActividad vinculo, Actividad a,
            ContextoSalida ctx, boolean incluirPreguntas) {
        ModeloInfo modeloInfo = a.getModeloId() != null ? ctx.modelosPorId().get(a.getModeloId()) : null;
        List<PracticaCursoOut.EstructuraOut> estructurasOut = a.getEstructuras().stream()
                .sorted(Comparator.comparingInt(EstructuraAnatomica::getOrden))
                .map(e -> new PracticaCursoOut.EstructuraOut(e.getId(), e.getNombre()))
                .toList();
        int cantidadPreguntas = incluirPreguntas
                ? a.getPreguntas().size()
                : ctx.preguntasPorActividad().getOrDefault(a.getId(), 0);
        long cursosVinculados = ctx.cursosPorActividad().getOrDefault(a.getId(), 1L);
        boolean disponibleBiblioteca = a.isDisponibleBiblioteca();
        boolean esVinculada = vinculo.esVinculada();
        boolean compartida = cursosVinculados > 1;
        boolean exclusiva = !esVinculada && (esExclusivaDelCurso(cursoId, a, cursosVinculados) || (!disponibleBiblioteca && !compartida));
        boolean tieneIntentos = ctx.actividadesConIntentos().contains(a.getId());
        boolean esPropietario = a.getDocenteId().equals(actor);
        boolean puedeEditar = esPropietario && !esVinculada && !tieneIntentos && !compartida;
        boolean puedeEliminar = esPropietario && exclusiva && !compartida;

        List<PracticaCursoOut.PreguntaOut> preguntasOut = incluirPreguntas
                ? a.getPreguntas().stream()
                        .sorted(Comparator.comparingInt(Pregunta::getOrden))
                        .map(p -> new PracticaCursoOut.PreguntaOut(
                                p.getId(),
                                p.getTipo(),
                                p.getEnunciado(),
                                p.getExplicacion(),
                                p.getPuntos(),
                                p.getOrden(),
                                p.isSeleccionMultiple(),
                                p.getOpciones().stream()
                                        .sorted(Comparator.comparingInt(OpcionRespuesta::getOrden))
                                        .map(o -> new PracticaCursoOut.OpcionOut(
                                                o.getId(), o.getTexto(), o.getOrden(), o.isCorrecta()))
                                        .toList()))
                        .toList()
                : List.of();

        return new PracticaCursoOut(
                a.getId(),
                cursoId,
                a.getTitulo(),
                a.getDescripcion(),
                a.getTipoPractica(),
                a.getModo(),
                a.getEstado(),
                vinculo.getOrden(),
                a.getVersion(),
                a.getModeloId(),
                modeloInfo != null ? modeloInfo.nombre() : null,
                modeloInfo != null ? modeloInfo.slug() : null,
                estructurasOut,
                cantidadPreguntas,
                a.getPreguntasObjetivo(),
                vinculo.getOrigenIncorporacion(),
                disponibleBiblioteca,
                exclusiva,
                compartida,
                (int) cursosVinculados,
                tieneIntentos,
                puedeEditar,
                puedeEliminar,
                a.getCreadoEn(),
                a.getActualizadoEn(),
                vinculo.getAgregadoEn(),
                preguntasOut);
    }

    private ActividadDisponibleOut salidaDisponible(Actividad a, Map<UUID, Set<UUID>> anatomiaCurso,
            Set<UUID> ocupados, boolean reglaPorModelo, ContextoSalida ctx) {
        ModeloInfo modeloInfo = a.getModeloId() != null ? ctx.modelosPorId().get(a.getModeloId()) : null;
        String motivo = evaluarIncompatibilidad(a, anatomiaCurso);
        if (reglaPorModelo && a.getModeloId() == null) motivo = "La práctica necesita un modelo anatómico del curso.";
        if (reglaPorModelo && ocupados.contains(a.getModeloId())) motivo = "Este modelo ya tiene una práctica en el curso.";
        return new ActividadDisponibleOut(
                a.getId(),
                a.getTitulo(),
                a.getDescripcion(),
                a.getTipoPractica(),
                a.getModo(),
                a.getEstado(),
                a.getModeloId(),
                modeloInfo != null ? modeloInfo.nombre() : null,
                modeloInfo != null ? modeloInfo.slug() : null,
                ctx.preguntasPorActividad().getOrDefault(a.getId(), 0),
                a.getPreguntasObjetivo(),
                a.getEstructuras().size(),
                ctx.cursosPorActividad().getOrDefault(a.getId(), 0L).intValue(),
                motivo == null,
                motivo,
                a.getActualizadoEn());
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
