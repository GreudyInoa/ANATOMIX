package cl.anatomix.service.impl;

import cl.anatomix.dto.*;
import cl.anatomix.entity.*;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.CursoActividadRepository;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.IntentoActividadRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.ActividadService;
import cl.anatomix.service.MotorPreguntasService;
import java.math.BigDecimal;
import java.util.*;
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
 * Implementación JPA de {@link ActividadService} para la biblioteca docente y entregas directas.
 *
 * <p>Verifica rol {@code DOCENTE} vigente y propiedad sobre la actividad, delega validación y
 * construcción de preguntas en {@link MotorPreguntasService}, precarga contexto de modelos,
 * conteos de preguntas, cursos vinculados e intentos por lotes, y ejecuta todas las escrituras y
 * calificaciones en transacciones SQL.
 */
@Service
@Transactional(readOnly = true)
public class ActividadServiceImpl implements ActividadService {
    private static final Set<String> ESTADOS_VALIDOS = Set.of(
            Actividad.ESTADO_BORRADOR, Actividad.ESTADO_PUBLICADA);
    private static final Set<String> TIPOS_VALIDOS = Set.of(
            Actividad.PRACTICA_QUIZ, Actividad.PRACTICA_VERDADERO_FALSO, Actividad.PRACTICA_MIXTA);

    private final ActividadRepository actividades;
    private final IntentoActividadRepository intentos;
    private final CursoActividadRepository cursoActividades;
    private final UsuarioRepository usuarios;
    private final ModeloAnatomicoRepository modelos;
    private final UnidadAnatomicaRepository unidades;
    private final EstructuraAnatomicaRepository estructurasRepo;
    private final MotorPreguntasService motorPreguntas;

    public ActividadServiceImpl(
            ActividadRepository actividades,
            IntentoActividadRepository intentos,
            CursoActividadRepository cursoActividades,
            UsuarioRepository usuarios,
            ModeloAnatomicoRepository modelos,
            UnidadAnatomicaRepository unidades,
            EstructuraAnatomicaRepository estructurasRepo,
            MotorPreguntasService motorPreguntas) {
        this.actividades = actividades;
        this.intentos = intentos;
        this.cursoActividades = cursoActividades;
        this.usuarios = usuarios;
        this.modelos = modelos;
        this.unidades = unidades;
        this.estructurasRepo = estructurasRepo;
        this.motorPreguntas = motorPreguntas;
    }

    /** {@inheritDoc} */
    @Override
    public PageDto<ActividadOut> propias(UUID actor, String q, String estado, String tipo, UUID modeloId,
            Pageable pagina) {
        docenteVigente(actor);
        String filtroEstado = limpiarEstado(estado);
        String filtroTipo = limpiarTipo(tipo);
        String texto = limpiar(q);
        Page<Actividad> resultado = modeloId != null
                ? actividades.buscarPropiasPorModelo(actor, texto, filtroEstado, filtroTipo, modeloId, pagina)
                : actividades.buscarPropias(actor, texto, filtroEstado, filtroTipo, pagina);
        ContextoSalida ctx = cargarContexto(resultado.getContent());
        return PageDto.de(resultado.map(a -> salida(a, ctx, false, true)));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public ActividadOut crear(UUID actor, ActividadIn entrada) {
        docenteVigente(actor);
        if (entrada.version() != 0) {
            throw error(HttpStatus.BAD_REQUEST, "La versión inicial debe ser cero.");
        }
        validarTextoSeguro(entrada.titulo(), "Ingresa un título válido.");
        validarTextoSeguro(entrada.descripcion(), "Ingresa una descripción válida.");
        List<PreguntaMotorIn> preguntasMotor = convertirPreguntasMotor(entrada);
        if (!preguntasMotor.isEmpty()) {
            motorPreguntas.validarListaPreguntas(preguntasMotor, 1, 20);
        }
        String tipoPractica = motorPreguntas.derivarTipoPractica(preguntasMotor,
                limpiarTipoOpcional(entrada.tipoPractica()));
        AnatomiaResuelta anatomia = validarAnatomia(entrada.modeloId(), entrada.estructuraIds());

        Actividad nueva = new Actividad(actor, entrada.titulo(), entrada.descripcion());
        duplicado(actor, nueva.getTitulo(), nueva.getId());
        nueva.editarPractica(actor, entrada.titulo(), entrada.descripcion(), tipoPractica,
                anatomia.unidadId(), anatomia.modeloId(), anatomia.estructuras());
        nueva.reemplazarPreguntas(motorPreguntas.construirPreguntas(preguntasMotor));
        Actividad guardada = guardar(nueva);
        ContextoSalida ctx = cargarContexto(List.of(guardada));
        return salida(guardada, ctx, true, true);
    }

    /** {@inheritDoc} */
    @Override
    public ActividadOut detalleDocente(UUID actor, UUID id) {
        docenteVigente(actor);
        Actividad actividad = propia(actor, id);
        ContextoSalida ctx = cargarContexto(List.of(actividad));
        return salida(actividad, ctx, true, true);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Aplica {@code flush()} tras vaciar las preguntas previas antes de persistir el nuevo
     * listado para respetar restricciones de unicidad de orden.
     */
    @Override
    @Transactional
    public ActividadOut editar(UUID actor, UUID id, ActividadIn entrada) {
        docenteVigente(actor);
        Actividad actividad = propia(actor, id);
        version(actividad, entrada.version());
        if (!Actividad.ESTADO_BORRADOR.equals(actividad.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Retira la publicación antes de editar.");
        }
        if (intentos.existsByActividadId(id)) {
            throw error(HttpStatus.CONFLICT,
                    "La actividad tiene entregas registradas; crea una nueva actividad para conservar el historial.");
        }
        validarTextoSeguro(entrada.titulo(), "Ingresa un título válido.");
        validarTextoSeguro(entrada.descripcion(), "Ingresa una descripción válida.");
        List<PreguntaMotorIn> preguntasMotor = convertirPreguntasMotor(entrada);
        if (!preguntasMotor.isEmpty()) {
            motorPreguntas.validarListaPreguntas(preguntasMotor, 1, 20);
        }
        String tipoPractica = motorPreguntas.derivarTipoPractica(preguntasMotor,
                limpiarTipoOpcional(entrada.tipoPractica()));
        AnatomiaResuelta anatomia = validarAnatomia(entrada.modeloId(), entrada.estructuraIds());

        duplicado(actor, entrada.titulo().trim(), id);
        actividad.editarPractica(actor, entrada.titulo(), entrada.descripcion(), tipoPractica,
                anatomia.unidadId(), anatomia.modeloId(), anatomia.estructuras());
        actividad.reemplazarPreguntas(List.of());
        actividades.flush();
        actividad.reemplazarPreguntas(motorPreguntas.construirPreguntas(preguntasMotor));
        Actividad guardada = guardar(actividad);
        ContextoSalida ctx = cargarContexto(List.of(guardada));
        return salida(guardada, ctx, true, true);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public void eliminar(UUID actor, UUID id) {
        docenteVigente(actor);
        Actividad actividad = propia(actor, id);
        if (cursoActividades.countCursosActivosPorActividad(id) > 0) {
            throw error(HttpStatus.CONFLICT,
                    "Esta actividad está vinculada a uno o más cursos activos. Retírala de esos cursos antes de eliminarla.");
        }
        actividad.eliminar(actor);
        guardar(actividad);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public ActividadOut publicar(UUID actor, UUID id, long version, boolean publicada) {
        docenteVigente(actor);
        Actividad actividad = propia(actor, id);
        version(actividad, version);
        if (publicada == Actividad.ESTADO_PUBLICADA.equals(actividad.getEstado())) {
            throw error(HttpStatus.CONFLICT, "La actividad ya tiene ese estado.");
        }
        if (publicada) {
            validarCompleta(actividad);
        }
        actividad.publicar(publicada);
        Actividad guardada = guardar(actividad);
        ContextoSalida ctx = cargarContexto(List.of(guardada));
        return salida(guardada, ctx, true, true);
    }

    /** {@inheritDoc} */
    @Override
    public PageDto<ActividadOut> publicadas(String q, Pageable pagina) {
        Page<Actividad> resultado = actividades.buscarPublicadas(Actividad.OJO_ID, limpiar(q), pagina);
        ContextoSalida ctx = cargarContexto(resultado.getContent());
        return PageDto.de(resultado.map(a -> salida(a, ctx, false, false)));
    }

    /** {@inheritDoc} */
    @Override
    public ActividadOut detallePublico(UUID id) {
        Actividad actividad = existente(id);
        if (!Actividad.ESTADO_PUBLICADA.equals(actividad.getEstado())
                || !Actividad.MODO_PUBLICA.equals(actividad.getModo())) {
            throw error(HttpStatus.FORBIDDEN, "Actividad no disponible.");
        }
        ContextoSalida ctx = cargarContexto(List.of(actividad));
        return salida(actividad, ctx, true, false);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Persiste el {@link IntentoActividad} calificado con {@code saveAndFlush} dentro de la transacción.
     */
    @Override
    @Transactional
    public IntentoActividadOut responder(UUID actor, UUID id, IntentoActividadIn entrada) {
        Actividad actividad = existente(id);
        if (!Actividad.ESTADO_PUBLICADA.equals(actividad.getEstado())
                || !Actividad.MODO_PUBLICA.equals(actividad.getModo())) {
            throw error(HttpStatus.FORBIDDEN, "Actividad no disponible.");
        }
        if (intentos.existsByUsuarioIdAndActividadId(actor, id)) {
            throw error(HttpStatus.CONFLICT, "Ya entregaste esta actividad.");
        }
        Map<UUID, UUID> elegidas = new HashMap<>();
        for (var r : entrada.respuestas()) {
            if (elegidas.putIfAbsent(r.preguntaId(), r.opcionId()) != null) {
                throw error(HttpStatus.BAD_REQUEST, "Cada pregunta debe responderse una vez.");
            }
        }
        if (elegidas.size() != actividad.getPreguntas().size()) {
            throw error(HttpStatus.BAD_REQUEST, "Responde todas las preguntas de la actividad.");
        }
        List<RespuestaIntento> respuestas = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (Pregunta pregunta : actividad.getPreguntas()) {
            UUID elegida = elegidas.get(pregunta.getId());
            OpcionRespuesta opcion = pregunta.getOpciones().stream().filter(o -> o.getId().equals(elegida))
                    .findFirst()
                    .orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "Una alternativa no pertenece a su pregunta."));
            var respuesta = new RespuestaIntento(pregunta, opcion);
            respuestas.add(respuesta);
            total = total.add(respuesta.getPuntos());
        }
        IntentoActividad intento = new IntentoActividad(actor, actividad, total);
        respuestas.forEach(intento::agregar);
        intentos.saveAndFlush(intento);
        BigDecimal maximo = actividad.getPreguntas().stream().map(Pregunta::getPuntos)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        List<IntentoActividadOut.RespuestaOut> detalle = respuestas.stream().map(r -> new IntentoActividadOut.RespuestaOut(
                r.getPregunta().getId(), r.isCorrecta(), r.getPuntos(),
                r.getPregunta().getOpciones().stream().filter(OpcionRespuesta::isCorrecta).findFirst().orElseThrow()
                        .getId(),
                r.getPregunta().getExplicacion())).toList();
        return new IntentoActividadOut(intento.getId(), total, maximo, detalle);
    }

    private void docenteVigente(UUID actor) {
        Usuario usuario = usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        if (!usuario.getRoles().contains("DOCENTE")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere acceso docente vigente.");
        }
    }

    private Actividad existente(UUID id) {
        return actividades.detalle(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Actividad no encontrada."));
    }

    private Actividad propia(UUID actor, UUID id) {
        Actividad actividad = existente(id);
        if (!actividad.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "Actividad ajena.");
        }
        if (Actividad.ESTADO_ELIMINADA.equals(actividad.getEstado())
                || Actividad.MODO_EXAMEN_CURSO.equals(actividad.getModo())) {
            throw error(HttpStatus.NOT_FOUND, "Actividad no encontrada.");
        }
        return actividad;
    }

    private void version(Actividad actividad, long version) {
        if (actividad.getVersion() != version) {
            throw error(HttpStatus.CONFLICT, "La actividad cambió; actualiza la vista e inténtalo nuevamente.");
        }
    }

    private void duplicado(UUID actor, String titulo, UUID id) {
        if (actividades.existsByDocenteIdAndTituloIgnoreCaseAndEstadoNotAndIdNot(
                actor, titulo, Actividad.ESTADO_ELIMINADA, id)) {
            throw error(HttpStatus.CONFLICT, "Ya tienes una actividad activa con ese título.");
        }
    }

    private void validarCompleta(Actividad actividad) {
        if (actividad.getPreguntas().isEmpty()) {
            throw error(HttpStatus.CONFLICT, "Agrega al menos una pregunta antes de publicar la actividad.");
        }
    }

    private Actividad guardar(Actividad actividad) {
        try {
            return actividades.saveAndFlush(actividad);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "La actividad cambió; actualiza la vista e inténtalo nuevamente.");
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT, "Ya tienes una actividad activa con ese título.");
        }
    }

    private String limpiarEstado(String estado) {
        if (estado == null || estado.isBlank()) return "";
        String limpio = estado.trim();
        if (!ESTADOS_VALIDOS.contains(limpio)) {
            throw error(HttpStatus.BAD_REQUEST, "Estado de filtro inválido.");
        }
        return limpio;
    }

    private String limpiarTipo(String tipo) {
        if (tipo == null || tipo.isBlank()) return "";
        String limpio = tipo.trim();
        if (!TIPOS_VALIDOS.contains(limpio)) {
            throw error(HttpStatus.BAD_REQUEST, "Modalidad de filtro inválida.");
        }
        return limpio;
    }

    private String limpiarTipoOpcional(String tipo) {
        if (tipo == null || tipo.isBlank()) return Actividad.PRACTICA_QUIZ;
        return limpiarTipo(tipo);
    }

    private String limpiar(String q) {
        if (q == null || q.isBlank()) return "";
        String limpia = q.trim();
        if (limpia.length() > 160 || limpia.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "Revisa el texto de búsqueda.");
        }
        return limpia;
    }

    private void validarTextoSeguro(String texto, String mensaje) {
        if (texto == null || texto.isBlank() || texto.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, mensaje);
        }
    }

    private List<PreguntaMotorIn> convertirPreguntasMotor(ActividadIn entrada) {
        if (entrada.preguntas() == null || entrada.preguntas().isEmpty()) {
            return List.of();
        }
        String tipoPorDefecto = Actividad.PRACTICA_VERDADERO_FALSO.equals(
                entrada.tipoPractica() == null ? "" : entrada.tipoPractica().trim())
                ? TipoPregunta.VERDADERO_FALSO.name()
                : TipoPregunta.ALTERNATIVAS.name();
        List<PreguntaMotorIn> lista = new ArrayList<>(entrada.preguntas().size());
        for (ActividadIn.PreguntaIn p : entrada.preguntas()) {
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

    private record AnatomiaResuelta(UUID unidadId, UUID modeloId, Set<EstructuraAnatomica> estructuras) {}

    private AnatomiaResuelta validarAnatomia(UUID modeloId, List<UUID> estructuraIds) {
        List<UUID> ids = estructuraIds == null ? List.of() : estructuraIds;
        if (modeloId == null) {
            if (!ids.isEmpty()) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Selecciona un modelo anatómico antes de vincular estructuras.");
            }
            return new AnatomiaResuelta(Actividad.OJO_ID, null, Set.of());
        }
        ModeloAnatomico modelo = modelos.findById(modeloId)
                .filter(ModeloAnatomico::estaUtilizable)
                .orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "El modelo anatómico seleccionado no está disponible."));
        if (ids.isEmpty()) {
            return new AnatomiaResuelta(modelo.getUnidadId(), modelo.getId(), Set.of());
        }
        Map<UUID, EstructuraAnatomica> permitidas = estructurasRepo.findByModeloIdOrderByOrdenAsc(modelo.getId())
                .stream()
                .collect(Collectors.toMap(EstructuraAnatomica::getId, Function.identity()));
        Set<EstructuraAnatomica> resueltas = new LinkedHashSet<>();
        for (UUID eid : ids) {
            EstructuraAnatomica estructura = permitidas.get(eid);
            if (estructura == null) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Una de las estructuras seleccionadas no pertenece al modelo elegido.");
            }
            resueltas.add(estructura);
        }
        return new AnatomiaResuelta(modelo.getUnidadId(), modelo.getId(), resueltas);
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
        return new ContextoSalida(modelosMap, conteoPreguntas, conteoCursos, conIntentos);
    }

    private ActividadOut salida(Actividad actividad, ContextoSalida ctx, boolean detalle, boolean docente) {
        ModeloInfo modeloInfo = actividad.getModeloId() != null
                ? ctx.modelosPorId().get(actividad.getModeloId())
                : null;
        List<ActividadOut.EstructuraOut> estructurasOut = detalle
                ? actividad.getEstructuras().stream()
                        .sorted(Comparator.comparingInt(EstructuraAnatomica::getOrden))
                        .map(e -> new ActividadOut.EstructuraOut(e.getId(), e.getNombre()))
                        .toList()
                : List.of();
        int cantidadPreguntas = detalle
                ? actividad.getPreguntas().size()
                : ctx.preguntasPorActividad().getOrDefault(actividad.getId(), 0);
        int cursosVinculados = ctx.cursosPorActividad().getOrDefault(actividad.getId(), 0L).intValue();
        boolean tieneIntentos = ctx.actividadesConIntentos().contains(actividad.getId());
        boolean puedeEditar = docente
                && Actividad.ESTADO_BORRADOR.equals(actividad.getEstado())
                && !tieneIntentos;
        boolean puedeEliminar = docente && cursosVinculados == 0;

        List<ActividadOut.PreguntaOut> preguntasOut = detalle
                ? actividad.getPreguntas().stream()
                        .sorted(Comparator.comparingInt(Pregunta::getOrden))
                        .map(p -> new ActividadOut.PreguntaOut(
                                p.getId(),
                                p.getTipo(),
                                p.getEnunciado(),
                                docente ? p.getExplicacion() : null,
                                p.getPuntos(),
                                p.getOrden(),
                                p.isSeleccionMultiple(),
                                p.getOpciones().stream()
                                        .sorted(Comparator.comparingInt(OpcionRespuesta::getOrden))
                                        .map(o -> new ActividadOut.OpcionOut(
                                                o.getId(), o.getTexto(), o.getOrden(),
                                                docente ? o.isCorrecta() : null))
                                        .toList()))
                        .toList()
                : List.of();

        return new ActividadOut(
                actividad.getId(),
                actividad.getTitulo(),
                actividad.getDescripcion(),
                actividad.getEstado(),
                actividad.getTipoPractica(),
                actividad.getModo(),
                actividad.getUnidadId(),
                actividad.getModeloId(),
                modeloInfo != null ? modeloInfo.nombre() : null,
                modeloInfo != null ? modeloInfo.slug() : null,
                estructurasOut,
                cantidadPreguntas,
                cursosVinculados,
                tieneIntentos,
                puedeEditar,
                puedeEliminar,
                actividad.getDocenteId(),
                actividad.getVersion(),
                actividad.getCreadoEn(),
                actividad.getActualizadoEn(),
                preguntasOut);
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
