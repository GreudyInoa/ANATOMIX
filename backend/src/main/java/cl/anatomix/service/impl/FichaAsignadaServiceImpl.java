package cl.anatomix.service.impl;

import cl.anatomix.dto.FichaAsignadaDtos.CambioFichaOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaCrearIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaEditarIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaPublicarIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaDocenteDetalleOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaDocenteResumenOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteDetalleOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteResumenOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.entity.AuditoriaFichaAsignada;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.FichaAsignada;
import cl.anatomix.entity.InscripcionCurso;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.AuditoriaFichaAsignadaRepository;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.FichaAsignadaRepository;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.FichaAsignadaService;
import cl.anatomix.validation.SanitizadorApunteHtml;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link FichaAsignadaService}.
 *
 * <p>Coordina transacciones de solo lectura para consultas paginadas (con precarga por lotes de
 * unidades y estructuras mediante {@code findAllById}) y transacciones atómicas de escritura que
 * persisten la entidad {@link FichaAsignada} junto con su registro de {@link AuditoriaFichaAsignada}.
 * Sanitiza el contenido HTML mediante {@link SanitizadorApunteHtml} y verifica la coherencia de la
 * jerarquía anatómica unidad-modelo-estructura.
 */
@Service
public class FichaAsignadaServiceImpl implements FichaAsignadaService {
    private final FichaAsignadaRepository fichas;
    private final AuditoriaFichaAsignadaRepository auditorias;
    private final InscripcionCursoRepository inscripciones;
    private final CursoRepository cursos;
    private final UsuarioRepository usuarios;
    private final UnidadAnatomicaRepository unidades;
    private final ModeloAnatomicoRepository modelos;
    private final EstructuraAnatomicaRepository estructuras;

    public FichaAsignadaServiceImpl(
            FichaAsignadaRepository fichas,
            AuditoriaFichaAsignadaRepository auditorias,
            InscripcionCursoRepository inscripciones,
            CursoRepository cursos,
            UsuarioRepository usuarios,
            UnidadAnatomicaRepository unidades,
            ModeloAnatomicoRepository modelos,
            EstructuraAnatomicaRepository estructuras) {
        this.fichas = fichas;
        this.auditorias = auditorias;
        this.inscripciones = inscripciones;
        this.cursos = cursos;
        this.usuarios = usuarios;
        this.unidades = unidades;
        this.modelos = modelos;
        this.estructuras = estructuras;
    }

    private record ContextoInscripcionDocente(InscripcionCurso inscripcion, Curso curso, Usuario titular, Usuario docente) {}
    private record ReferenciaAnatomica(UUID unidadId, UUID modeloId, UUID estructuraId) {}

    private static final Set<String> ESTADOS_ACTIVOS_FILTRO = Set.of(
            FichaAsignada.ESTADO_BORRADOR, FichaAsignada.ESTADO_PUBLICADA);

    /**
     * {@inheritDoc}
     *
     * <p>Ejecuta paginación en base de datos y precarga por lotes los nombres de unidades y estructuras.
     */
    @Override
    @Transactional(readOnly = true)
    public PageDto<FichaDocenteResumenOut> listarActivasPorInscripcion(
            UUID docenteActorId, UUID inscripcionId, String q, String estado, Pageable pageable) {
        ContextoInscripcionDocente ctx = verificarAccesoInscripcionDocente(docenteActorId, inscripcionId, false);
        String texto = limpiarBusqueda(q);
        String filtroEstado = limpiarEstadoActivo(estado);
        Page<FichaAsignada> pagina = fichas.buscarActivasPorInscripcion(
                ctx.inscripcion().getId(), filtroEstado, texto, pageable);
        return mapearPaginaDocente(pagina, ctx);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Ejecuta en transacción de solo lectura con precarga por lotes de nombres anatómicos.
     */
    @Override
    @Transactional(readOnly = true)
    public PageDto<FichaDocenteResumenOut> listarEliminadasPorInscripcion(
            UUID docenteActorId, UUID inscripcionId, String q, Pageable pageable) {
        ContextoInscripcionDocente ctx = verificarAccesoInscripcionDocente(docenteActorId, inscripcionId, false);
        String texto = limpiarBusqueda(q);
        Page<FichaAsignada> pagina = fichas.buscarEliminadasPorInscripcion(
                ctx.inscripcion().getId(), texto, pageable);
        return mapearPaginaDocente(pagina, ctx);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Persiste la ficha y su evento inicial {@code CREADA} o {@code PUBLICADA} en la misma transacción.
     */
    @Override
    @Transactional
    public FichaDocenteDetalleOut crear(UUID docenteActorId, UUID inscripcionId, FichaAsignadaCrearIn entrada) {
        ContextoInscripcionDocente ctx = verificarAccesoInscripcionDocente(docenteActorId, inscripcionId, true);
        String titulo = entrada.titulo().trim();
        verificarTituloUnico(ctx.inscripcion().getId(), titulo, null);

        ReferenciaAnatomica anat = resolverAnatomia(entrada.unidadId(), entrada.estructuraId());
        String contenidoSanitizado = sanitizarYVerificarContenido(entrada.contenido());
        String resumen = extraerResumenPlano(contenidoSanitizado);

        FichaAsignada nueva = FichaAsignada.crear(
                docenteActorId,
                ctx.curso().getId(),
                ctx.inscripcion().getId(),
                ctx.titular().getId(),
                titulo,
                resumen,
                contenidoSanitizado,
                anat.unidadId(),
                anat.modeloId(),
                anat.estructuraId(),
                entrada.publicar());

        FichaAsignada guardada = fichas.saveAndFlush(nueva);
        String accionInicial = entrada.publicar()
                ? AuditoriaFichaAsignada.ACCION_PUBLICADA
                : AuditoriaFichaAsignada.ACCION_CREADA;
        String detalle = entrada.publicar()
                ? "Ficha creada y publicada directamente para el estudiante inscrito."
                : "Ficha creada en estado borrador para el estudiante inscrito.";
        auditorias.save(new AuditoriaFichaAsignada(guardada, docenteActorId, accionInicial, null, detalle));

        return construirDetalleDocente(guardada, ctx);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional(readOnly = true)
    public FichaDocenteDetalleOut detalleDocente(UUID docenteActorId, UUID fichaId) {
        Usuario docente = docenteVigente(docenteActorId);
        FichaAsignada ficha = obtenerFichaPropiaDocente(docenteActorId, fichaId);
        ContextoInscripcionDocente ctx = verificarAccesoInscripcionDocente(docente, ficha.getInscripcionId(), false);
        return construirDetalleDocente(ficha, ctx);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Registra en la misma transacción el evento de auditoría {@code EDITADA} resumiendo cambios de título o anatomía.
     */
    @Override
    @Transactional
    public FichaDocenteDetalleOut editar(UUID docenteActorId, UUID fichaId, FichaAsignadaEditarIn entrada) {
        Usuario docente = docenteVigente(docenteActorId);
        FichaAsignada ficha = obtenerFichaPropiaDocente(docenteActorId, fichaId);
        ContextoInscripcionDocente ctx = verificarAccesoInscripcionDocente(docente, ficha.getInscripcionId(), false);

        if (FichaAsignada.ESTADO_ELIMINADA.equals(ficha.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "No se puede editar una ficha eliminada. Restáurala primero como borrador.");
        }
        verificarVersion(ficha, entrada.version());

        String nuevoTitulo = entrada.titulo().trim();
        verificarTituloUnico(ficha.getInscripcionId(), nuevoTitulo, ficha.getId());

        ReferenciaAnatomica anat = resolverAnatomia(entrada.unidadId(), entrada.estructuraId());
        String contenidoSanitizado = sanitizarYVerificarContenido(entrada.contenido());
        String resumen = extraerResumenPlano(contenidoSanitizado);

        boolean cambioTitulo = !ficha.getTitulo().equals(nuevoTitulo);
        boolean cambioAnatomia = !Objects.equals(ficha.getUnidadId(), anat.unidadId())
                || !Objects.equals(ficha.getEstructuraId(), anat.estructuraId());
        String estadoPrevio = ficha.getEstado();

        ficha.aplicarContenido(docenteActorId, nuevoTitulo, resumen, contenidoSanitizado,
                anat.unidadId(), anat.modeloId(), anat.estructuraId());
        FichaAsignada guardada = fichas.saveAndFlush(ficha);

        StringBuilder resumenCambios = new StringBuilder("Actualización de ficha asignada");
        if (cambioTitulo) resumenCambios.append(" (título modificado)");
        if (cambioAnatomia) resumenCambios.append(" (referencia anatómica actualizada)");
        resumenCambios.append('.');

        auditorias.save(new AuditoriaFichaAsignada(
                guardada, docenteActorId, AuditoriaFichaAsignada.ACCION_EDITADA, estadoPrevio, resumenCambios.toString()));

        return construirDetalleDocente(guardada, ctx);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Solo persiste y audita si existe transición efectiva entre {@code BORRADOR} y {@code PUBLICADA}.
     */
    @Override
    @Transactional
    public FichaDocenteDetalleOut cambiarPublicacion(UUID docenteActorId, UUID fichaId, FichaAsignadaPublicarIn entrada) {
        Usuario docente = docenteVigente(docenteActorId);
        FichaAsignada ficha = obtenerFichaPropiaDocente(docenteActorId, fichaId);
        boolean publicar = Boolean.TRUE.equals(entrada.publicar());
        ContextoInscripcionDocente ctx = verificarAccesoInscripcionDocente(docente, ficha.getInscripcionId(), publicar);

        if (FichaAsignada.ESTADO_ELIMINADA.equals(ficha.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Una ficha eliminada debe restaurarse como borrador antes de cambiar su publicación.");
        }
        verificarVersion(ficha, entrada.version());

        String estadoPrevio = ficha.getEstado();
        String estadoDeseado = publicar ? FichaAsignada.ESTADO_PUBLICADA : FichaAsignada.ESTADO_BORRADOR;
        if (!estadoDeseado.equals(estadoPrevio)) {
            ficha.cambiarPublicacion(docenteActorId, publicar);
            ficha = fichas.saveAndFlush(ficha);
            auditorias.save(new AuditoriaFichaAsignada(
                    ficha,
                    docenteActorId,
                    publicar ? AuditoriaFichaAsignada.ACCION_PUBLICADA : AuditoriaFichaAsignada.ACCION_DESPUBLICADA,
                    estadoPrevio,
                    publicar
                            ? "Ficha publicada y habilitada para consulta del estudiante titular."
                            : "Ficha retirada a borrador."));
        }
        return construirDetalleDocente(ficha, ctx);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public void eliminarLogicamente(UUID docenteActorId, UUID fichaId, Long versionEsperada) {
        Usuario docente = docenteVigente(docenteActorId);
        FichaAsignada ficha = obtenerFichaPropiaDocente(docenteActorId, fichaId);
        verificarAccesoInscripcionDocente(docente, ficha.getInscripcionId(), false);
        if (FichaAsignada.ESTADO_ELIMINADA.equals(ficha.getEstado())) {
            return;
        }
        if (versionEsperada != null) {
            verificarVersion(ficha, versionEsperada);
        }
        String estadoPrevio = ficha.getEstado();
        ficha.eliminarLogicamente(docenteActorId);
        FichaAsignada guardada = fichas.saveAndFlush(ficha);
        auditorias.save(new AuditoriaFichaAsignada(
                guardada,
                docenteActorId,
                AuditoriaFichaAsignada.ACCION_ELIMINADA,
                estadoPrevio,
                "Eliminación lógica de ficha asignada."));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public FichaDocenteDetalleOut restaurarABorrador(UUID docenteActorId, UUID fichaId, Long versionEsperada) {
        Usuario docente = docenteVigente(docenteActorId);
        FichaAsignada ficha = obtenerFichaPropiaDocente(docenteActorId, fichaId);
        ContextoInscripcionDocente ctx = verificarAccesoInscripcionDocente(docente, ficha.getInscripcionId(), false);
        if (!FichaAsignada.ESTADO_ELIMINADA.equals(ficha.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La ficha no se encuentra eliminada.");
        }
        if (versionEsperada != null) {
            verificarVersion(ficha, versionEsperada);
        }
        verificarTituloUnico(ficha.getInscripcionId(), ficha.getTitulo(), ficha.getId());

        String estadoPrevio = ficha.getEstado();
        ficha.restaurarABorrador(docenteActorId);
        FichaAsignada guardada = fichas.saveAndFlush(ficha);
        auditorias.save(new AuditoriaFichaAsignada(
                guardada,
                docenteActorId,
                AuditoriaFichaAsignada.ACCION_RESTAURADA,
                estadoPrevio,
                "Ficha restaurada desde la papelera a estado borrador."));

        return construirDetalleDocente(guardada, ctx);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Resuelve por lotes los nombres de unidades y estructuras de la página actual.
     */
    @Override
    @Transactional(readOnly = true)
    public PageDto<FichaEstudianteResumenOut> listarPublicadasEstudiante(
            UUID estudianteId, UUID cursoId, String q, Pageable pageable) {
        Curso curso = verificarAccesoEstudianteCurso(estudianteId, cursoId);
        String texto = limpiarBusqueda(q);
        Page<FichaAsignada> pagina = fichas.buscarPublicadasParaEstudianteEnCurso(cursoId, estudianteId, texto, pageable);
        List<FichaAsignada> lista = pagina.getContent();
        if (lista.isEmpty()) {
            return PageDto.de(pagina.map(f -> null));
        }
        String docenteNombre = usuarios.findById(curso.getDocenteId()).map(Usuario::getNombre).orElse("Docente");
        Map<UUID, String> nombresUnidad = cargarNombresUnidades(lista);
        Map<UUID, String> nombresEstructura = cargarNombresEstructuras(lista);
        return PageDto.de(pagina.map(f -> new FichaEstudianteResumenOut(
                f.getId(),
                f.getCursoId(),
                f.getTitulo(),
                f.getDescripcion(),
                docenteNombre,
                f.getUnidadId(),
                f.getUnidadId() != null ? nombresUnidad.get(f.getUnidadId()) : null,
                f.getEstructuraId(),
                f.getEstructuraId() != null ? nombresEstructura.get(f.getEstructuraId()) : null,
                f.getCreadoEn(),
                f.getActualizadoEn())));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional(readOnly = true)
    public FichaEstudianteDetalleOut detallePublicadaEstudiante(UUID estudianteId, UUID cursoId, UUID fichaId) {
        Curso curso = verificarAccesoEstudianteCurso(estudianteId, cursoId);
        FichaAsignada ficha = fichas.findById(fichaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La ficha solicitada no existe."));
        if (!cursoId.equals(ficha.getCursoId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "La ficha no pertenece a este curso.");
        }
        if (!estudianteId.equals(ficha.getTitularUsuarioId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No tienes permiso para consultar una ficha asignada a otro estudiante.");
        }
        if (!FichaAsignada.ESTADO_PUBLICADA.equals(ficha.getEstado())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "La ficha solicitada no está disponible.");
        }

        String docenteNombre = usuarios.findById(curso.getDocenteId()).map(Usuario::getNombre).orElse("Docente");
        String unidadNombre = ficha.getUnidadId() != null
                ? unidades.findById(ficha.getUnidadId()).map(UnidadAnatomica::getNombre).orElse(null)
                : null;
        String estructuraNombre = ficha.getEstructuraId() != null
                ? estructuras.findById(ficha.getEstructuraId()).map(EstructuraAnatomica::getNombre).orElse(null)
                : null;

        return new FichaEstudianteDetalleOut(
                ficha.getId(),
                curso.getId(),
                curso.getNombre(),
                ficha.getTitulo(),
                ficha.getContenido(),
                docenteNombre,
                ficha.getUnidadId(),
                unidadNombre,
                ficha.getEstructuraId(),
                estructuraNombre,
                ficha.getCreadoEn(),
                ficha.getActualizadoEn());
    }

    private ContextoInscripcionDocente verificarAccesoInscripcionDocente(
            UUID docenteActorId, UUID inscripcionId, boolean exigirInscripcionActiva) {
        return verificarAccesoInscripcionDocente(docenteVigente(docenteActorId), inscripcionId, exigirInscripcionActiva);
    }

    private ContextoInscripcionDocente verificarAccesoInscripcionDocente(
            Usuario docente, UUID inscripcionId, boolean exigirInscripcionActiva) {
        UUID docenteActorId = docente.getId();
        InscripcionCurso inscripcion = inscripciones.findById(inscripcionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La inscripción indicada no existe."));
        Curso curso = cursos.findById(inscripcion.getCursoId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El curso asociado no existe."));

        if (!docenteActorId.equals(curso.getDocenteId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No tienes permiso para gestionar recursos de estudiantes en cursos de otro docente.");
        }
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "El curso se encuentra en la papelera y no admite operaciones sobre fichas.");
        }
        if (exigirInscripcionActiva && !inscripcion.estaActiva()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La inscripción del estudiante no se encuentra activa en este curso.");
        }

        Usuario titular = usuarios.findById(inscripcion.getEstudianteId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El estudiante titular no existe."));

        return new ContextoInscripcionDocente(inscripcion, curso, titular, docente);
    }

    private FichaAsignada obtenerFichaPropiaDocente(UUID docenteActorId, UUID fichaId) {
        FichaAsignada ficha = fichas.findById(fichaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La ficha asignada no existe."));
        if (!docenteActorId.equals(ficha.getDocenteId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No tienes permiso para acceder o modificar una ficha de otro docente.");
        }
        return ficha;
    }

    private Curso verificarAccesoEstudianteCurso(UUID estudianteId, UUID cursoId) {
        estudianteVigente(estudianteId);
        Curso curso = cursos.findById(cursoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El curso solicitado no existe."));
        if (!Curso.PUBLICADO.equals(curso.getEstado())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "El curso no se encuentra disponible.");
        }
        boolean inscritoActivo = inscripciones.existsByCursoIdAndEstudianteIdAndEstado(
                cursoId, estudianteId, InscripcionCurso.ACTIVA);
        if (!inscritoActivo) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No cuentas con una inscripción activa en este curso.");
        }
        return curso;
    }

    private Usuario docenteVigente(UUID docenteActorId) {
        Usuario docente = usuarios.findById(docenteActorId).filter(Usuario::estaActivo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sesión docente no válida."));
        if (!docente.getRoles().contains("DOCENTE")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Se requiere acceso docente vigente.");
        }
        return docente;
    }

    private void estudianteVigente(UUID estudianteId) {
        Usuario estudiante = usuarios.findById(estudianteId).filter(Usuario::estaActivo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        if (!estudiante.getRoles().contains("ESTUDIANTE")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Se requiere una cuenta estudiantil vigente.");
        }
    }

    private ReferenciaAnatomica resolverAnatomia(UUID unidadIdEntrada, UUID estructuraIdEntrada) {
        if (unidadIdEntrada == null && estructuraIdEntrada == null) {
            return new ReferenciaAnatomica(null, null, null);
        }
        if (estructuraIdEntrada != null && unidadIdEntrada == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Selecciona primero la unidad anatómica antes de indicar una estructura.");
        }

        UnidadAnatomica unidad = unidades.findById(unidadIdEntrada)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "La unidad anatómica seleccionada no existe."));

        if (estructuraIdEntrada == null) {
            return new ReferenciaAnatomica(unidad.getId(), null, null);
        }

        EstructuraAnatomica estructura = estructuras.findById(estructuraIdEntrada)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "La estructura anatómica seleccionada no existe."));
        ModeloAnatomico modelo = modelos.findById(estructura.getModeloId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "El modelo anatómico asociado a la estructura no existe."));

        if (!unidad.getId().equals(modelo.getUnidadId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La estructura anatómica seleccionada no pertenece a la unidad indicada.");
        }
        return new ReferenciaAnatomica(unidad.getId(), modelo.getId(), estructura.getId());
    }

    private void verificarTituloUnico(UUID inscripcionId, String titulo, UUID excluirId) {
        if (fichas.existeTituloActivoEnInscripcion(inscripcionId, titulo, excluirId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Ya existe una ficha activa con ese mismo título para este estudiante en el curso.");
        }
    }

    private void verificarVersion(FichaAsignada ficha, Long versionEsperada) {
        if (versionEsperada == null || ficha.getVersion() != versionEsperada) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La ficha fue modificada recientemente. Recarga la vista e inténtalo de nuevo.");
        }
    }

    private String sanitizarYVerificarContenido(String entrada) {
        String limpio = SanitizadorApunteHtml.sanitizar(entrada);
        String visible = SanitizadorApunteHtml.extraerTextoVisible(limpio);
        if (visible.length() < 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Ingresa un contenido educativo con al menos 5 caracteres visibles.");
        }
        return limpio;
    }

    private String extraerResumenPlano(String contenidoSanitizado) {
        String plano = SanitizadorApunteHtml.extraerTextoVisible(contenidoSanitizado);
        if (plano.isBlank()) {
            return "Ficha educativa de apoyo";
        }
        return plano.length() <= 200 ? plano : plano.substring(0, 197).trim() + "…";
    }

    private PageDto<FichaDocenteResumenOut> mapearPaginaDocente(
            Page<FichaAsignada> pagina, ContextoInscripcionDocente ctx) {
        List<FichaAsignada> lista = pagina.getContent();
        if (lista.isEmpty()) {
            return PageDto.de(pagina.map(f -> null));
        }
        Map<UUID, String> nombresUnidad = cargarNombresUnidades(lista);
        Map<UUID, String> nombresEstructura = cargarNombresEstructuras(lista);
        return PageDto.de(pagina.map(f -> new FichaDocenteResumenOut(
                f.getId(),
                f.getInscripcionId(),
                f.getCursoId(),
                ctx.curso().getNombre(),
                f.getTitularUsuarioId(),
                ctx.titular().getNombre(),
                f.getDocenteId(),
                f.getTitulo(),
                f.getDescripcion(),
                f.getEstado(),
                f.getUnidadId(),
                f.getUnidadId() != null ? nombresUnidad.get(f.getUnidadId()) : null,
                f.getEstructuraId(),
                f.getEstructuraId() != null ? nombresEstructura.get(f.getEstructuraId()) : null,
                f.getVersion(),
                f.getCreadoEn(),
                f.getActualizadoEn(),
                f.getEliminadoEn())));
    }

    private String limpiarBusqueda(String q) {
        if (q == null || q.isBlank()) return "";
        String limpio = q.trim();
        if (limpio.length() > 160 || limpio.indexOf('\0') >= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Revisa el texto de búsqueda.");
        }
        return limpio;
    }

    private String limpiarEstadoActivo(String estado) {
        if (estado == null || estado.isBlank()) return "";
        String limpio = estado.trim().toUpperCase(Locale.ROOT);
        if (!ESTADOS_ACTIVOS_FILTRO.contains(limpio)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Estado de filtro inválido.");
        }
        return limpio;
    }

    private FichaDocenteDetalleOut construirDetalleDocente(FichaAsignada f, ContextoInscripcionDocente ctx) {
        String unidadNombre = f.getUnidadId() != null
                ? unidades.findById(f.getUnidadId()).map(UnidadAnatomica::getNombre).orElse(null)
                : null;
        String estructuraNombre = f.getEstructuraId() != null
                ? estructuras.findById(f.getEstructuraId()).map(EstructuraAnatomica::getNombre).orElse(null)
                : null;

        List<AuditoriaFichaAsignada> eventos = auditorias.findByFichaIdOrderByOcurridoEnDesc(f.getId());
        Set<UUID> actorIds = new HashSet<>();
        for (AuditoriaFichaAsignada ev : eventos) {
            actorIds.add(ev.getActorUsuarioId());
        }
        Map<UUID, String> nombresActores = new HashMap<>();
        if (!actorIds.isEmpty()) {
            for (Usuario u : usuarios.findAllByIdIn(actorIds)) {
                nombresActores.put(u.getId(), u.getNombre());
            }
        }

        List<CambioFichaOut> historial = eventos.stream()
                .map(ev -> new CambioFichaOut(
                        ev.getId(),
                        ev.getAccion(),
                        ev.getEstadoAnterior(),
                        ev.getEstadoNuevo(),
                        nombresActores.getOrDefault(ev.getActorUsuarioId(), "Docente"),
                        ev.getDetalleCambio(),
                        ev.getOcurridoEn()))
                .toList();

        return new FichaDocenteDetalleOut(
                f.getId(),
                f.getInscripcionId(),
                f.getCursoId(),
                ctx.curso().getNombre(),
                f.getTitularUsuarioId(),
                ctx.titular().getNombre(),
                ctx.titular().getEmailNormalizado(),
                f.getDocenteId(),
                ctx.docente().getNombre(),
                f.getTitulo(),
                f.getDescripcion(),
                f.getContenido(),
                f.getEstado(),
                f.getUnidadId(),
                unidadNombre,
                f.getEstructuraId(),
                estructuraNombre,
                f.getVersion(),
                f.getCreadoEn(),
                f.getActualizadoEn(),
                f.getEliminadoEn(),
                historial);
    }

    private Map<UUID, String> cargarNombresUnidades(List<FichaAsignada> lista) {
        Set<UUID> ids = new HashSet<>();
        for (FichaAsignada f : lista) {
            if (f.getUnidadId() != null) ids.add(f.getUnidadId());
        }
        Map<UUID, String> mapa = new HashMap<>();
        if (!ids.isEmpty()) {
            for (UnidadAnatomica u : unidades.findAllById(ids)) {
                mapa.put(u.getId(), u.getNombre());
            }
        }
        return mapa;
    }

    private Map<UUID, String> cargarNombresEstructuras(List<FichaAsignada> lista) {
        Set<UUID> ids = new HashSet<>();
        for (FichaAsignada f : lista) {
            if (f.getEstructuraId() != null) ids.add(f.getEstructuraId());
        }
        Map<UUID, String> mapa = new HashMap<>();
        if (!ids.isEmpty()) {
            for (EstructuraAnatomica e : estructuras.findAllById(ids)) {
                mapa.put(e.getId(), e.getNombre());
            }
        }
        return mapa;
    }
}
