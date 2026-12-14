package cl.anatomix.service.impl;

import cl.anatomix.config.PapeleraD18Properties;
import cl.anatomix.dto.ActividadIn;
import cl.anatomix.dto.ActividadOut;
import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.ApunteIn;
import cl.anatomix.dto.ApunteOut;
import cl.anatomix.dto.AsociarPracticasIn;
import cl.anatomix.dto.CursoIn;
import cl.anatomix.dto.CursoOut;
import cl.anatomix.dto.EntregarEvaluacionIn;
import cl.anatomix.dto.EventoExploracionIn;
import cl.anatomix.dto.ExamenConfigIn;
import cl.anatomix.dto.ExamenCursoOut;
import cl.anatomix.dto.FichaAsignadaDtos;
import cl.anatomix.dto.IntentoEvaluacionActivoOut;
import cl.anatomix.dto.InvitacionCursoOut;
import cl.anatomix.dto.PracticaUnificadaDtos;
import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.dto.PreguntaMotorOut;
import cl.anatomix.dto.RespuestaEvaluacionIn;
import cl.anatomix.dto.SolicitudDocenteIn;
import cl.anatomix.dto.SolicitudDocenteOut;
import cl.anatomix.dto.VideoCursoIn;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.ApuntePersonal;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.EstadoSolicitud;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.FichaAsignada;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.SolicitudDocente;
import cl.anatomix.entity.TipoPregunta;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.exception.ServicioDocumentalNoDisponibleException;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.ApuntePersonalRepository;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.FichaAsignadaRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.SolicitudDocenteRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.repository.VideoEducativoRepository;
import cl.anatomix.service.ActividadService;
import cl.anatomix.service.AdminActividadService;
import cl.anatomix.service.AdminVideoService;
import cl.anatomix.service.ApuntePersonalService;
import cl.anatomix.service.CursoService;
import cl.anatomix.service.EvaluacionIntentoService;
import cl.anatomix.service.EventoExploracionService;
import cl.anatomix.service.ExamenCursoService;
import cl.anatomix.service.FichaAsignadaService;
import cl.anatomix.service.IdentidadService;
import cl.anatomix.service.InscripcionCursoService;
import cl.anatomix.service.InvitacionCursoService;
import cl.anatomix.service.PracticaCursoService;
import cl.anatomix.service.PracticaUnificadaService;
import cl.anatomix.service.ProvisionAdminService;
import cl.anatomix.service.RecursoCursoService;
import cl.anatomix.service.SemillaDemoService;
import cl.anatomix.service.SolicitudDocenteService;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.sql.Connection;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import javax.imageio.ImageIO;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/** Inicialización idempotente de demostración académica; exige perfil {@code demo} sin {@code prod}, bandera explícita, purga pausada y base {@code *_demo}. */
@Service
public class SemillaDemoServiceImpl implements SemillaDemoService {
    private static final Logger LOG = LoggerFactory.getLogger(SemillaDemoServiceImpl.class);

    public static final String CURSO_PUBLICADO = "Anatomía del Ojo Humano — 1.º Medio A (Demo)";
    public static final String CURSO_BORRADOR = "Óptica y Fotorecepción — Borrador (Demo)";
    public static final String CURSO_PAPELERA = "Taller Introductorio de Visión — Papelera (Demo)";

    public static final String ACT_DOCENTE_QUIZ = "Estructuras protectoras y enfoque ocular";
    public static final String ACT_DOCENTE_VF = "Verdadero o falso sobre retina y nervio óptico";
    public static final String ACT_DOCENTE_BORRADOR = "Medios transparentes del globo ocular (Borrador)";

    public static final String ACT_ADMIN_PUBLICADA = "Recorrido general del ojo humano";
    public static final String ACT_ADMIN_BORRADOR = "Guía de repaso: capas del globo ocular (Borrador)";
    public static final String VIDEO_ADMIN_OJO = "Introducción anatómica al ojo humano (Demo)";
    public static final String VIDEO_CURSO_OJO = "Cápsula guiada: refracción en córnea y cristalino (Demo)";
    public static final String EXAMEN_FINAL_TITULO = "Examen final: Anatomía funcional del ojo humano";

    public static final String APUNTE_EST1_CAT = "Resumen de córnea y cristalino";
    public static final String APUNTE_EST1_SIN_CAT = "Preguntas de repaso para la clase";
    public static final String APUNTE_EST1_PAPELERA = "Borrador inicial sobre capas del ojo";
    public static final String APUNTE_EST2_PRIVADO = "Apunte privado sobre retina y fóvea";

    public static final String FICHA_PUBLICADA = "Refuerzo guiado: enfoque en córnea y cristalino";
    public static final String FICHA_RESTAURADA_BORRADOR = "Plan de estudio: retina y nervio óptico";
    public static final String FICHA_PAPELERA = "Ficha preliminar: humor vítreo";

    private static final String YOUTUBE_ADMIN_DEMO = "https://www.youtube.com/watch?v=syaQgmxb5i0";
    private static final String YOUTUBE_CURSO_DEMO = "https://www.youtube.com/watch?v=o0DYP-u1rNM";

    private final Environment environment;
    private final JdbcTemplate jdbc;
    private final MongoTemplate mongoTemplate;
    private final PapeleraD18Properties propiedadesPapelera;
    private final boolean demoHabilitado;
    private final String seedHabilitada;
    private final String mongoUri;
    private final Set<String> hostsDemoPermitidos;

    private final ProvisionAdminService provisionAdminService;
    private final IdentidadService identidadService;
    private final SolicitudDocenteService solicitudDocenteService;
    private final CursoService cursoService;
    private final InvitacionCursoService invitacionCursoService;
    private final RecursoCursoService recursoCursoService;
    private final ActividadService actividadService;
    private final PracticaCursoService practicaCursoService;
    private final ExamenCursoService examenCursoService;
    private final AdminActividadService adminActividadService;
    private final AdminVideoService adminVideoService;
    private final InscripcionCursoService inscripcionCursoService;
    private final PracticaUnificadaService practicaUnificadaService;
    private final EvaluacionIntentoService evaluacionIntentoService;
    private final ApuntePersonalService apuntePersonalService;
    private final FichaAsignadaService fichaAsignadaService;
    private final EventoExploracionService eventoExploracionService;

    private final UsuarioRepository usuarios;
    private final SolicitudDocenteRepository solicitudes;
    private final UnidadAnatomicaRepository unidades;
    private final ModeloAnatomicoRepository modelos;
    private final EstructuraAnatomicaRepository estructurasRepo;
    private final CursoRepository cursos;
    private final ActividadRepository actividades;
    private final VideoEducativoRepository videos;
    private final ApuntePersonalRepository apuntes;
    private final FichaAsignadaRepository fichas;

    public SemillaDemoServiceImpl(
            Environment environment,
            JdbcTemplate jdbc,
            MongoTemplate mongoTemplate,
            PapeleraD18Properties propiedadesPapelera,
            @Value("${anatomix.demo.habilitado:false}") boolean demoHabilitado,
            @Value("${anatomix.demo.seed-habilitada:false}") String seedHabilitada,
            @Value("${anatomix.demo.hosts-permitidos:}") String hostsDemoPermitidosCsv,
            @Value("${spring.data.mongodb.uri:}") String mongoUri,
            ProvisionAdminService provisionAdminService,
            IdentidadService identidadService,
            SolicitudDocenteService solicitudDocenteService,
            CursoService cursoService,
            InvitacionCursoService invitacionCursoService,
            RecursoCursoService recursoCursoService,
            ActividadService actividadService,
            PracticaCursoService practicaCursoService,
            ExamenCursoService examenCursoService,
            AdminActividadService adminActividadService,
            AdminVideoService adminVideoService,
            InscripcionCursoService inscripcionCursoService,
            PracticaUnificadaService practicaUnificadaService,
            EvaluacionIntentoService evaluacionIntentoService,
            ApuntePersonalService apuntePersonalService,
            FichaAsignadaService fichaAsignadaService,
            EventoExploracionService eventoExploracionService,
            UsuarioRepository usuarios,
            SolicitudDocenteRepository solicitudes,
            UnidadAnatomicaRepository unidades,
            ModeloAnatomicoRepository modelos,
            EstructuraAnatomicaRepository estructurasRepo,
            CursoRepository cursos,
            ActividadRepository actividades,
            VideoEducativoRepository videos,
            ApuntePersonalRepository apuntes,
            FichaAsignadaRepository fichas) {
        this.environment = environment;
        this.jdbc = jdbc;
        this.mongoTemplate = mongoTemplate;
        this.propiedadesPapelera = propiedadesPapelera;
        this.demoHabilitado = demoHabilitado;
        this.seedHabilitada = seedHabilitada;
        this.hostsDemoPermitidos = ValidadorHostDemo.parsearHostsPermitidos(hostsDemoPermitidosCsv);
        this.mongoUri = mongoUri;
        this.provisionAdminService = provisionAdminService;
        this.identidadService = identidadService;
        this.solicitudDocenteService = solicitudDocenteService;
        this.cursoService = cursoService;
        this.invitacionCursoService = invitacionCursoService;
        this.recursoCursoService = recursoCursoService;
        this.actividadService = actividadService;
        this.practicaCursoService = practicaCursoService;
        this.examenCursoService = examenCursoService;
        this.adminActividadService = adminActividadService;
        this.adminVideoService = adminVideoService;
        this.inscripcionCursoService = inscripcionCursoService;
        this.practicaUnificadaService = practicaUnificadaService;
        this.evaluacionIntentoService = evaluacionIntentoService;
        this.apuntePersonalService = apuntePersonalService;
        this.fichaAsignadaService = fichaAsignadaService;
        this.eventoExploracionService = eventoExploracionService;
        this.usuarios = usuarios;
        this.solicitudes = solicitudes;
        this.unidades = unidades;
        this.modelos = modelos;
        this.estructurasRepo = estructurasRepo;
        this.cursos = cursos;
        this.actividades = actividades;
        this.videos = videos;
        this.apuntes = apuntes;
        this.fichas = fichas;
    }

    @Override
    public ResumenSemillaDemo inicializar(CredencialesDemo credenciales) {
        String baseDatosSql = validarEntornoSeguro();
        if (credenciales == null) {
            throw new IllegalArgumentException("Debes suministrar las credenciales de demostración.");
        }

        CatalogoOjo ojo = cargarCatalogoOjoExistente();
        Contadores contadores = new Contadores();
        List<CuentaDemoResumen> cuentasResumen = new ArrayList<>(5);

        CuentaResuelta admin = asegurarAdmin(credenciales.passwordAdmin(), cuentasResumen);
        CuentaResuelta docente = asegurarDocenteAprobado(admin.id(), credenciales.passwordDocente(), cuentasResumen);
        CuentaResuelta est1 = asegurarEstudiante(
                "Estudiante inscrito",
                "Mateo Silva (Demo Estudiante 1)",
                EMAIL_ESTUDIANTE_1,
                credenciales.passwordEstudiante1(),
                cuentasResumen);
        CuentaResuelta est2 = asegurarEstudiante(
                "Estudiante secundario (aislamiento)",
                "Valentina Muñoz (Demo Estudiante 2)",
                EMAIL_ESTUDIANTE_2,
                credenciales.passwordEstudiante2(),
                cuentasResumen);
        CuentaResuelta solicitante = asegurarSolicitantePendiente(credenciales.passwordSolicitante(), cuentasResumen);

        UUID cursoPublicadoId = asegurarCursoPublicado(docente.id(), ojo, contadores);
        asegurarCursoBorrador(docente.id(), ojo, contadores);
        asegurarCursoPapelera(docente.id(), ojo, contadores);

        asegurarVideoCurso(docente.id(), cursoPublicadoId, ojo, contadores);
        UUID actQuizId = asegurarActividadDocenteQuiz(docente.id(), ojo, contadores);
        UUID actVfId = asegurarActividadDocenteVf(docente.id(), ojo, contadores);
        asegurarActividadDocenteBorrador(docente.id(), ojo, contadores);
        boolean reglaNueva = cursoService.detalle(docente.id(), cursoPublicadoId).versionReglaEducativa() >= 2;
        asegurarPracticasAsociadas(docente.id(), cursoPublicadoId,
                reglaNueva ? List.of(actQuizId) : List.of(actQuizId, actVfId), contadores);
        asegurarExamenFinal(docente.id(), cursoPublicadoId, contadores);
        CursoOut cursoParaPublicar = cursoService.detalle(docente.id(), cursoPublicadoId);
        if (Curso.BORRADOR.equals(cursoParaPublicar.estado())) {
            cursoService.cambiarEstado(docente.id(), cursoPublicadoId, cursoParaPublicar.version(), Curso.PUBLICADO);
            contadores.creados++;
        }

        UUID actAdminPubId = ejecutarComo(admin.id(), List.of("ADMIN"),
                () -> asegurarActividadAdminPublicada(admin.id(), ojo, contadores));
        ejecutarComo(admin.id(), List.of("ADMIN"), () -> {
            asegurarActividadAdminBorrador(admin.id(), ojo, contadores);
            asegurarVideoAdmin(admin.id(), ojo, contadores);
            return null;
        });

        InvitacionCursoOut invitacion = invitacionCursoService.obtener(docente.id(), cursoPublicadoId);
        UUID inscripcionEst1Id = asegurarInscripcion(est1.id(), invitacion.codigo(), contadores);

        asegurarIntentoPracticaUnificada(est1.id(), cursoPublicadoId, contadores);
        asegurarIntentoExamenFinal(est1.id(), cursoPublicadoId, contadores);
        asegurarIntentoActividadPublica(est1.id(), actAdminPubId, contadores);

        asegurarApuntesPersonales(est1.id(), est2.id(), ojo, contadores);
        asegurarFichasAsignadas(docente.id(), inscripcionEst1Id, ojo, contadores);

        ResultadoMongo mongo = registrarEventosDemoMongo(est1.id(), cursoPublicadoId, ojo);

        LOG.info("Inicialización demo completada en {} (solicitante pendiente {}, creados {}, preservados {}, mongo={}).",
                baseDatosSql, solicitante.email(), contadores.creados, contadores.existentes, mongo.disponible());

        return new ResumenSemillaDemo(
                baseDatosSql,
                mongo.baseDatos(),
                List.copyOf(cuentasResumen),
                invitacion.codigo(),
                contadores.creados,
                contadores.existentes,
                mongo.registrados(),
                mongo.disponible());
    }

    private String validarEntornoSeguro() {
        if (environment.acceptsProfiles(Profiles.of("prod"))) {
            throw new IllegalStateException("La inicialización de demostración está prohibida en el perfil prod.");
        }
        if (!environment.acceptsProfiles(Profiles.of("demo"))) {
            throw new IllegalStateException("La inicialización de demostración requiere el perfil activo 'demo'.");
        }
        if (!demoHabilitado || !esFlagAfirmativo(seedHabilitada)) {
            throw new IllegalStateException(
                    "La inicialización de demostración está deshabilitada por defecto. "
                            + "Actívala explícitamente con ANATOMIX_DEMO_SEED_HABILITADA=SI.");
        }
        if (propiedadesPapelera.isPurgaHabilitada()) {
            throw new IllegalStateException(
                    "Pausa la purga automática durante la inicialización aislada de datos demo.");
        }
        String urlJdbc = jdbc.execute((Connection con) -> con.getMetaData().getURL());
        validarConexionPostgresDemo(urlJdbc);
        String baseDatos = jdbc.queryForObject("SELECT current_database()", String.class);
        if (baseDatos == null || baseDatos.isBlank()) {
            throw new IllegalStateException("No se pudo verificar el nombre de la base PostgreSQL activa.");
        }
        String norm = baseDatos.trim().toLowerCase(Locale.ROOT);
        if ("anatomix".equals(norm) || !norm.endsWith("_demo")) {
            throw new IllegalStateException(
                    "La base de datos activa (" + baseDatos + ") no corresponde a una base aislada de demostración "
                            + "(*_demo). Inicialización rechazada para proteger los datos habituales.");
        }
        return baseDatos.trim();
    }

    private void validarConexionPostgresDemo(String urlJdbc) {
        String host = ValidadorHostDemo.extraerHostJdbcPostgres(urlJdbc);
        if (!ValidadorHostDemo.esHostAutorizado(host, hostsDemoPermitidos)) {
            throw new IllegalStateException(
                    "La base PostgreSQL de demostración debe estar vinculada a localhost/127.0.0.1 o a un "
                            + "servicio privado *-demo explícitamente autorizado.");
        }
        String ipServidor = jdbc.queryForObject("SELECT host(inet_server_addr())", String.class);
        if (ipServidor != null && !ipServidor.isBlank()) {
            try {
                InetAddress direccion = InetAddress.getByName(ipServidor.trim());
                if (!ValidadorHostDemo.esDireccionPrivadaOLocal(direccion)) {
                    throw new IllegalStateException(
                            "El servidor PostgreSQL activo no responde en una red local o privada autorizada.");
                }
            } catch (UnknownHostException ex) {
                throw new IllegalStateException(
                        "No se pudo verificar la dirección privada del servidor PostgreSQL activo.");
            }
        }
    }

    private static boolean esFlagAfirmativo(String valor) {
        if (valor == null) {
            return false;
        }
        String limpio = valor.trim();
        return "SI".equalsIgnoreCase(limpio) || "true".equalsIgnoreCase(limpio);
    }

    private CatalogoOjo cargarCatalogoOjoExistente() {
        UnidadAnatomica unidad = unidades.findById(Actividad.OJO_ID)
                .orElseThrow(() -> new IllegalStateException("No se encontró la unidad anatómica del ojo humano."));
        ModeloAnatomico modelo = modelos.findByUnidadIdOrderByVersionActivoDesc(unidad.getId()).stream()
                .filter(ModeloAnatomico::estaUtilizable)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("No se encontró un modelo anatómico utilizable para el ojo."));
        Map<String, UUID> porMeshKey = new LinkedHashMap<>();
        for (EstructuraAnatomica e : estructurasRepo.findByModeloIdOrderByOrdenAsc(modelo.getId())) {
            porMeshKey.put(e.getMeshKey(), e.getId());
        }
        return new CatalogoOjo(unidad.getId(), unidad.getSlug(), modelo.getId(), modelo.getVersionActivo(), porMeshKey);
    }

    private CuentaResuelta asegurarAdmin(String password, List<CuentaDemoResumen> resumen) {
        Optional<Usuario> existente = usuarios.findByEmailNormalizado(EMAIL_ADMIN);
        if (existente.isPresent()) {
            Usuario admin = existente.get();
            if (!admin.getRoles().contains("ADMIN") || !admin.estaActivo()) {
                throw new IllegalStateException("La cuenta existente " + EMAIL_ADMIN + " no posee rol ADMIN activo.");
            }
            resumen.add(new CuentaDemoResumen("Administrador", EMAIL_ADMIN, List.copyOf(admin.getRoles()), false));
            return new CuentaResuelta(admin.getId(), EMAIL_ADMIN);
        }
        exigirPassword("ANATOMIX_DEMO_ADMIN_PASSWORD", password);
        if (usuarios.existeAdministrador()) {
            throw new IllegalStateException(
                    "Ya existe una cuenta administrativa distinta en la base. No se sobrescribirá ni creará otra.");
        }
        UUID id = provisionAdminService.provisionar(EMAIL_ADMIN, password);
        resumen.add(new CuentaDemoResumen("Administrador", EMAIL_ADMIN, List.of("ADMIN"), true));
        return new CuentaResuelta(id, EMAIL_ADMIN);
    }

    private CuentaResuelta asegurarDocenteAprobado(UUID adminId, String password, List<CuentaDemoResumen> resumen) {
        Optional<Usuario> existente = usuarios.findByEmailNormalizado(EMAIL_DOCENTE);
        boolean creada = false;
        UUID docenteId;
        if (existente.isPresent()) {
            docenteId = existente.get().getId();
        } else {
            exigirPassword("ANATOMIX_DEMO_DOCENTE_PASSWORD", password);
            docenteId = identidadService.registrar("Camila Rojas (Demo Docente)", EMAIL_DOCENTE, password);
            creada = true;
        }
        Usuario usuario = usuarios.findById(docenteId).orElseThrow();
        if (!usuario.getRoles().contains("DOCENTE")) {
            Optional<SolicitudDocente> ultima = solicitudes.findFirstBySolicitanteIdOrderByCreadoEnDescIdDesc(docenteId);
            UUID solicitudId;
            if (ultima.isPresent() && ultima.get().getEstado() == EstadoSolicitud.PENDIENTE) {
                solicitudId = ultima.get().getId();
            } else {
                SolicitudDocenteOut presentada = ejecutarComo(docenteId, List.of("ESTUDIANTE"), () ->
                        solicitudDocenteService.presentar(
                                docenteId,
                                new SolicitudDocenteIn(
                                        "Liceo Demostrativo ANATOMIX (Demo)",
                                        "Solicitud ficticia de demostración académica para evaluar cursos, actividades y fichas del ojo humano.",
                                        "docente.institucional@demo.anatomix.cl"),
                                generarComprobanteDemoPng("Docente Demo Aprobado")));
                solicitudId = presentada.id();
            }
            ejecutarComo(adminId, List.of("ADMIN"), () ->
                    solicitudDocenteService.decidir(
                            adminId,
                            solicitudId,
                            EstadoSolicitud.APROBADA,
                            "Aprobación real registrada durante la inicialización del entorno de demostración."));
            usuario = usuarios.findById(docenteId).orElseThrow();
        }
        resumen.add(new CuentaDemoResumen("Docente aprobado", EMAIL_DOCENTE, List.copyOf(usuario.getRoles()), creada));
        return new CuentaResuelta(docenteId, EMAIL_DOCENTE);
    }

    private CuentaResuelta asegurarEstudiante(
            String perfil, String nombre, String email, String password, List<CuentaDemoResumen> resumen) {
        Optional<Usuario> existente = usuarios.findByEmailNormalizado(email);
        if (existente.isPresent()) {
            Usuario u = existente.get();
            resumen.add(new CuentaDemoResumen(perfil, email, List.copyOf(u.getRoles()), false));
            return new CuentaResuelta(u.getId(), email);
        }
        exigirPassword("contraseña para " + email, password);
        UUID id = identidadService.registrar(nombre, email, password);
        resumen.add(new CuentaDemoResumen(perfil, email, List.of("ESTUDIANTE"), true));
        return new CuentaResuelta(id, email);
    }

    private CuentaResuelta asegurarSolicitantePendiente(String password, List<CuentaDemoResumen> resumen) {
        Optional<Usuario> existente = usuarios.findByEmailNormalizado(EMAIL_SOLICITANTE);
        boolean creada = false;
        UUID solicitanteId;
        if (existente.isPresent()) {
            solicitanteId = existente.get().getId();
        } else {
            exigirPassword("ANATOMIX_DEMO_SOLICITANTE_PASSWORD", password);
            solicitanteId = identidadService.registrar("Diego Paredes (Demo Solicitante)", EMAIL_SOLICITANTE, password);
            creada = true;
        }
        Usuario usuario = usuarios.findById(solicitanteId).orElseThrow();
        boolean tieneSolicitud = solicitudes.findFirstBySolicitanteIdOrderByCreadoEnDescIdDesc(solicitanteId).isPresent();
        if (!tieneSolicitud && !usuario.getRoles().contains("DOCENTE")) {
            ejecutarComo(solicitanteId, List.of("ESTUDIANTE"), () ->
                    solicitudDocenteService.presentar(
                            solicitanteId,
                            new SolicitudDocenteIn(
                                    "Colegio Experimental Sur (Demo)",
                                    "Postulación de demostración pendiente para verificar la revisión administrativa y el comprobante de prueba.",
                                    "diego.paredes@demo.anatomix.cl"),
                            generarComprobanteDemoPng("Solicitante Demo Pendiente")));
        }
        resumen.add(new CuentaDemoResumen(
                "Solicitante docente pendiente", EMAIL_SOLICITANTE, List.copyOf(usuario.getRoles()), creada));
        return new CuentaResuelta(solicitanteId, EMAIL_SOLICITANTE);
    }

    private UUID asegurarCursoPublicado(UUID docenteId, CatalogoOjo ojo, Contadores c) {
        Optional<Curso> existente = buscarCursoActivo(docenteId, CURSO_PUBLICADO);
        if (existente.isPresent()) {
            Curso curso = existente.get();
            if (!Curso.PUBLICADO.equals(curso.getEstado()) && !curso.usaReglaEducativaNueva()) {
                cursoService.cambiarEstado(docenteId, curso.getId(), curso.getVersion(), Curso.PUBLICADO);
                c.creados++;
            } else {
                c.existentes++;
            }
            return curso.getId();
        }
        CursoOut creado = cursoService.crear(docenteId, new CursoIn(
                CURSO_PUBLICADO,
                "Curso demostrativo de biología de 1.º medio centrado en las estructuras del ojo humano, su función visual y evaluación formativa.",
                6,
                List.of(new CursoIn.SeleccionAnatomica(
                        ojo.modeloId(),
                        ojo.ids("esclerotica", "cornea", "iris", "cristalino", "retina", "coroides", "nervio_optico"))),
                0L));
        c.creados++;
        return creado.id();
    }

    private void asegurarCursoBorrador(UUID docenteId, CatalogoOjo ojo, Contadores c) {
        if (buscarCursoActivo(docenteId, CURSO_BORRADOR).isPresent()) {
            c.existentes++;
            return;
        }
        cursoService.crear(docenteId, new CursoIn(
                CURSO_BORRADOR,
                "Curso en preparación para profundizar en refracción, mácula y fóvea antes de su publicación a estudiantes.",
                4,
                List.of(new CursoIn.SeleccionAnatomica(
                        ojo.modeloId(),
                        ojo.ids("cornea", "cristalino", "retina", "macula", "fovea"))),
                0L));
        c.creados++;
    }

    private void asegurarCursoPapelera(UUID docenteId, CatalogoOjo ojo, Contadores c) {
        if (buscarCursoEliminado(docenteId, CURSO_PAPELERA).isPresent()) {
            c.existentes++;
            return;
        }
        Optional<Curso> activoIncompleto = buscarCursoActivo(docenteId, CURSO_PAPELERA);
        if (activoIncompleto.isPresent()) {
            Curso pendiente = activoIncompleto.get();
            cursoService.eliminar(docenteId, pendiente.getId(), pendiente.getVersion());
            c.creados++;
            return;
        }
        CursoOut creado = cursoService.crear(docenteId, new CursoIn(
                CURSO_PAPELERA,
                "Curso demostrativo enviado a la papelera lógica para probar la recuperación docente dentro de la retención D18.",
                2,
                List.of(new CursoIn.SeleccionAnatomica(
                        ojo.modeloId(),
                        ojo.ids("esclerotica", "cornea", "iris"))),
                0L));
        cursoService.eliminar(docenteId, creado.id(), creado.version());
        c.creados++;
    }

    private void asegurarVideoCurso(UUID docenteId, UUID cursoId, CatalogoOjo ojo, Contadores c) {
        boolean existe = recursoCursoService.listar(docenteId, cursoId, VIDEO_CURSO_OJO, "VIDEO_YOUTUBE",
                        PageRequest.of(0, 10))
                .items().stream().anyMatch(r -> r.titulo().equalsIgnoreCase(VIDEO_CURSO_OJO));
        if (existe) {
            c.existentes++;
            return;
        }
        recursoCursoService.crearVideo(docenteId, cursoId, new VideoCursoIn(
                VIDEO_CURSO_OJO,
                "Video complementario de apoyo para comprender cómo la córnea y el cristalino enfocan la luz sobre la retina.",
                YOUTUBE_CURSO_DEMO,
                ojo.modeloId(),
                ojo.id("cornea"),
                0L));
        c.creados++;
    }

    private UUID asegurarActividadDocenteQuiz(UUID docenteId, CatalogoOjo ojo, Contadores c) {
        Optional<Actividad> existente = buscarActividadPropia(docenteId, ACT_DOCENTE_QUIZ);
        if (existente.isPresent()) {
            Actividad act = existente.get();
            if (!Actividad.ESTADO_PUBLICADA.equals(act.getEstado())) {
                actividadService.publicar(docenteId, act.getId(), act.getVersion(), true);
                c.creados++;
            } else {
                c.existentes++;
            }
            return act.getId();
        }
        ActividadOut creada = actividadService.crear(docenteId, new ActividadIn(
                ACT_DOCENTE_QUIZ,
                "Identifica la función de las capas externas y del sistema de enfoque del ojo humano.",
                Actividad.PRACTICA_QUIZ,
                ojo.modeloId(),
                ojo.ids("cornea", "iris", "cristalino"),
                0L,
                List.of(
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.ALTERNATIVAS.name(),
                                "¿Qué estructura transparente ubicada en la parte anterior del ojo realiza la mayor parte de la refracción inicial de la luz?",
                                "La córnea es la ventana transparente anterior y aporta aproximadamente dos tercios del poder refractivo ocular.",
                                new BigDecimal("2.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Córnea", true),
                                        new ActividadIn.OpcionIn("Esclerótica", false),
                                        new ActividadIn.OpcionIn("Nervio óptico", false),
                                        new ActividadIn.OpcionIn("Coroides", false))),
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.ALTERNATIVAS.name(),
                                "¿Cuál es la función principal del iris frente a los cambios de intensidad luminosa?",
                                "El iris regula el diámetro de la pupila contrayéndose con luz intensa y dilatándose en ambientes oscuros.",
                                new BigDecimal("2.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Regular la cantidad de luz que ingresa al ojo", true),
                                        new ActividadIn.OpcionIn("Transmitir impulsos eléctricos al encéfalo", false),
                                        new ActividadIn.OpcionIn("Nutrir los fotorreceptores de la retina", false),
                                        new ActividadIn.OpcionIn("Mantener la forma posterior del globo ocular", false))),
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.ALTERNATIVAS.name(),
                                "¿Qué estructura modifica su curvatura para enfocar objetos cercanos y lejanos (acomodación)?",
                                "El cristalino es una lente biconvexa elástica que cambia de curvatura gracias al músculo ciliar.",
                                new BigDecimal("2.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Cristalino", true),
                                        new ActividadIn.OpcionIn("Esclerótica", false),
                                        new ActividadIn.OpcionIn("Disco óptico", false),
                                        new ActividadIn.OpcionIn("Humor vítreo", false))))));
        actividadService.publicar(docenteId, creada.id(), creada.version(), true);
        c.creados++;
        return creada.id();
    }

    private UUID asegurarActividadDocenteVf(UUID docenteId, CatalogoOjo ojo, Contadores c) {
        Optional<Actividad> existente = buscarActividadPropia(docenteId, ACT_DOCENTE_VF);
        if (existente.isPresent()) {
            Actividad act = existente.get();
            if (!Actividad.ESTADO_PUBLICADA.equals(act.getEstado())) {
                actividadService.publicar(docenteId, act.getId(), act.getVersion(), true);
                c.creados++;
            } else {
                c.existentes++;
            }
            return act.getId();
        }
        ActividadOut creada = actividadService.crear(docenteId, new ActividadIn(
                ACT_DOCENTE_VF,
                "Evalúa afirmaciones clave sobre fotorrecepción en la retina y conducción por el nervio óptico.",
                Actividad.PRACTICA_VERDADERO_FALSO,
                ojo.modeloId(),
                ojo.ids("retina", "nervio_optico"),
                0L,
                List.of(
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.VERDADERO_FALSO.name(),
                                "La retina contiene conos y bastones encargados de transformar estímulos luminosos en señales nerviosas.",
                                "Verdadero: los conos participan en la visión de colores y detalle, mientras los bastones responden a baja luminosidad.",
                                new BigDecimal("2.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Verdadero", true),
                                        new ActividadIn.OpcionIn("Falso", false))),
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.VERDADERO_FALSO.name(),
                                "El nervio óptico se encarga de enfocar físicamente los rayos de luz antes de que lleguen al cristalino.",
                                "Falso: el enfoque lo realizan la córnea y el cristalino; el nervio óptico conduce los impulsos hacia el encéfalo.",
                                new BigDecimal("2.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Verdadero", false),
                                        new ActividadIn.OpcionIn("Falso", true))),
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.VERDADERO_FALSO.name(),
                                "La esclerótica corresponde a la capa fibrosa externa que protege y da soporte al globo ocular.",
                                "Verdadero: la esclerótica es resistente y opaca, y continúa anteriormente con la córnea.",
                                new BigDecimal("2.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Verdadero", true),
                                        new ActividadIn.OpcionIn("Falso", false))))));
        actividadService.publicar(docenteId, creada.id(), creada.version(), true);
        c.creados++;
        return creada.id();
    }

    private void asegurarActividadDocenteBorrador(UUID docenteId, CatalogoOjo ojo, Contadores c) {
        if (buscarActividadPropia(docenteId, ACT_DOCENTE_BORRADOR).isPresent()) {
            c.existentes++;
            return;
        }
        actividadService.crear(docenteId, new ActividadIn(
                ACT_DOCENTE_BORRADOR,
                "Actividad en borrador para repasar humor acuoso y humor vítreo antes de su publicación.",
                Actividad.PRACTICA_MIXTA,
                ojo.modeloId(),
                ojo.ids("humor_acuoso", "humor_vitreo"),
                0L,
                List.of(
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.ALTERNATIVAS.name(),
                                "¿Qué medio transparente ocupa la cámara posterior detrás del cristalino y ayuda a mantener la forma del ojo?",
                                "El humor vítreo es un gel transparente que mantiene la retina aplicada y conserva el volumen ocular.",
                                new BigDecimal("2.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Humor vítreo", true),
                                        new ActividadIn.OpcionIn("Iris", false),
                                        new ActividadIn.OpcionIn("Coroides", false),
                                        new ActividadIn.OpcionIn("Cuerpo ciliar", false))),
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.VERDADERO_FALSO.name(),
                                "El humor acuoso nutre estructuras avasculares del segmento anterior como la córnea y el cristalino.",
                                "Verdadero: el humor acuoso circula en el segmento anterior aportando nutrientes y manteniendo la presión intraocular.",
                                new BigDecimal("2.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Verdadero", true),
                                        new ActividadIn.OpcionIn("Falso", false))))));
        c.creados++;
    }

    private void asegurarPracticasAsociadas(UUID docenteId, UUID cursoId, List<UUID> actividadIds, Contadores c) {
        var actuales = practicaCursoService.listar(docenteId, cursoId, "", "", null, PageRequest.of(0, 50))
                .items().stream().map(p -> p.id()).toList();
        List<UUID> faltantes = actividadIds.stream().filter(id -> !actuales.contains(id)).toList();
        if (faltantes.isEmpty()) {
            c.existentes += actividadIds.size();
            return;
        }
        practicaCursoService.asociarExistentes(docenteId, cursoId, new AsociarPracticasIn(faltantes));
        c.creados += faltantes.size();
    }

    private void asegurarExamenFinal(UUID docenteId, UUID cursoId, Contadores c) {
        String instrucciones = "Responde todas las preguntas sobre estructuras y funciones del ojo humano. Dispones de 30 minutos y hasta 2 intentos.";
        List<PreguntaMotorIn> preguntas = new ArrayList<>(List.of(
                new PreguntaMotorIn(
                        TipoPregunta.ALTERNATIVAS.name(),
                        "¿Qué capa vascular pigmentada ubicada entre la esclerótica y la retina nutre a la retina y reduce reflejos internos?",
                        "La coroides es rica en vasos sanguíneos y melanina, aportando nutrición y evitando la dispersión de luz.",
                        new BigDecimal("2.50"),
                        false,
                        List.of(
                                new PreguntaMotorIn.OpcionIn("Coroides", true),
                                new PreguntaMotorIn.OpcionIn("Córnea", false),
                                new PreguntaMotorIn.OpcionIn("Cristalino", false),
                                new PreguntaMotorIn.OpcionIn("Esclerótica", false))),
                new PreguntaMotorIn(
                        TipoPregunta.ALTERNATIVAS.name(),
                        "¿En qué región especializada de la retina se concentra la mayor agudeza visual central?",
                        "La fóvea (en el centro de la mácula) concentra alta densidad de conos para visión nítida.",
                        new BigDecimal("2.50"),
                        false,
                        List.of(
                                new PreguntaMotorIn.OpcionIn("Fóvea", true),
                                new PreguntaMotorIn.OpcionIn("Disco óptico", false),
                                new PreguntaMotorIn.OpcionIn("Limbo", false),
                                new PreguntaMotorIn.OpcionIn("Ligamentos suspensorios", false))),
                new PreguntaMotorIn(
                        TipoPregunta.VERDADERO_FALSO.name(),
                        "El disco óptico carece de fotorreceptores, por lo que corresponde al punto ciego fisiológico del ojo.",
                        "Verdadero: en el disco óptico salen los axones que forman el nervio óptico sin conos ni bastones.",
                        new BigDecimal("2.50"),
                        false,
                        List.of(
                                new PreguntaMotorIn.OpcionIn("Verdadero", true),
                                new PreguntaMotorIn.OpcionIn("Falso", false))),
                new PreguntaMotorIn(
                        TipoPregunta.VERDADERO_FALSO.name(),
                        "La esclerótica es completamente transparente para permitir el paso directo de luz hacia la retina.",
                        "Falso: la esclerótica es blanca y opaca; la estructura anterior transparente es la córnea.",
                        new BigDecimal("2.50"),
                        false,
                        List.of(
                                new PreguntaMotorIn.OpcionIn("Verdadero", false),
                                new PreguntaMotorIn.OpcionIn("Falso", true)))));

        if (cursoService.detalle(docenteId, cursoId).versionReglaEducativa() >= 2) {
            List<String> afirmaciones = List.of(
                    "La córnea participa en la refracción inicial de la luz.",
                    "El cristalino ajusta su curvatura durante la acomodación.",
                    "La retina transforma la luz en señales nerviosas.",
                    "Los conos contribuyen a la visión de colores.",
                    "Los bastones son sensibles a la luz tenue.",
                    "El iris regula la cantidad de luz que entra al ojo.",
                    "La pupila es la abertura central del iris.",
                    "El nervio óptico conduce señales visuales hacia el encéfalo.",
                    "La esclerótica protege y da forma al globo ocular.",
                    "El humor vítreo ocupa gran parte de la cavidad posterior del ojo.",
                    "La fóvea participa en la visión central de alta resolución.",
                    "La coroides contiene vasos que nutren estructuras oculares.",
                    "La mácula es una región especializada de la retina.",
                    "La córnea es una estructura transparente en la parte anterior del ojo.",
                    "El cristalino se sitúa detrás del iris.",
                    "La retina contiene fotorreceptores llamados conos y bastones.");
            for (String afirmacion : afirmaciones) {
                preguntas.add(new PreguntaMotorIn(TipoPregunta.VERDADERO_FALSO.name(), afirmacion,
                        "Verdadero: " + afirmacion, new BigDecimal("2.50"), false,
                        List.of(new PreguntaMotorIn.OpcionIn("Verdadero", true),
                                new PreguntaMotorIn.OpcionIn("Falso", false))));
            }
        }

        ExamenCursoOut actual = examenCursoService.obtener(docenteId, cursoId);
        if (actual.tieneIntentos()
                || (actual.configurado()
                        && actual.cantidadPreguntas() >= preguntas.size()
                        && EXAMEN_FINAL_TITULO.equalsIgnoreCase(actual.titulo()))) {
            c.existentes++;
            return;
        }
        ExamenCursoOut estado = actual;
        if (!actual.configurado() || !EXAMEN_FINAL_TITULO.equalsIgnoreCase(actual.titulo())) {
            estado = examenCursoService.guardarConfiguracion(docenteId, cursoId, new ExamenConfigIn(
                    EXAMEN_FINAL_TITULO, instrucciones, 30, 2, 60, actual.version()));
        }
        Set<String> enunciadosExistentes = new HashSet<>();
        if (estado.preguntas() != null) {
            for (PreguntaMotorOut existente : estado.preguntas()) {
                enunciadosExistentes.add(existente.enunciado().trim().toLowerCase(Locale.ROOT));
            }
        }
        for (PreguntaMotorIn p : preguntas) {
            if (!enunciadosExistentes.contains(p.enunciado().trim().toLowerCase(Locale.ROOT))) {
                estado = examenCursoService.agregarPregunta(docenteId, cursoId, p);
            }
        }
        examenCursoService.finalizar(docenteId, cursoId, new ExamenConfigIn(
                EXAMEN_FINAL_TITULO, instrucciones, 30, 2, 60, estado.version()));
        c.creados++;
    }

    private UUID asegurarActividadAdminPublicada(UUID adminId, CatalogoOjo ojo, Contadores c) {
        Optional<Actividad> existente = buscarActividadAdmin(ACT_ADMIN_PUBLICADA);
        if (existente.isPresent()) {
            Actividad act = existente.get();
            if (Actividad.ESTADO_BORRADOR.equals(act.getEstado())) {
                adminActividadService.cambiarEstado(adminId, act.getId(), act.getVersion(), "PUBLICAR");
                c.creados++;
            } else {
                c.existentes++;
            }
            return act.getId();
        }
        ActividadOut creada = adminActividadService.crear(adminId, new ActividadIn(
                ACT_ADMIN_PUBLICADA,
                "Actividad general abierta para estudiantes autenticados tras explorar el modelo 3D del ojo humano.",
                Actividad.PRACTICA_QUIZ,
                ojo.modeloId(),
                ojo.ids("cornea", "iris", "retina"),
                0L,
                List.of(
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.ALTERNATIVAS.name(),
                                "¿Cuál es la primera estructura transparente que atraviesa la luz al ingresar al globo ocular?",
                                "La córnea recibe la luz en la superficie anterior y comienza su enfoque hacia la pupila.",
                                new BigDecimal("1.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Córnea", true),
                                        new ActividadIn.OpcionIn("Retina", false),
                                        new ActividadIn.OpcionIn("Coroides", false),
                                        new ActividadIn.OpcionIn("Nervio óptico", false))),
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.ALTERNATIVAS.name(),
                                "¿Qué estructura da color a los ojos y controla el tamaño de la pupila?",
                                "El iris contiene pigmento y fibras musculares que ajustan la abertura pupilar.",
                                new BigDecimal("1.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Iris", true),
                                        new ActividadIn.OpcionIn("Cristalino", false),
                                        new ActividadIn.OpcionIn("Esclerótica", false),
                                        new ActividadIn.OpcionIn("Humor acuoso", false))),
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.ALTERNATIVAS.name(),
                                "¿Dónde se forma la imagen invertida antes de convertirse en impulso nervioso?",
                                "La imagen se proyecta sobre la retina, donde los fotorreceptores inician la transducción visual.",
                                new BigDecimal("1.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Retina", true),
                                        new ActividadIn.OpcionIn("Limbo", false),
                                        new ActividadIn.OpcionIn("Cuerpo ciliar", false),
                                        new ActividadIn.OpcionIn("Esclerótica", false))))));
        adminActividadService.cambiarEstado(adminId, creada.id(), creada.version(), "PUBLICAR");
        c.creados++;
        return creada.id();
    }

    private void asegurarActividadAdminBorrador(UUID adminId, CatalogoOjo ojo, Contadores c) {
        if (buscarActividadAdmin(ACT_ADMIN_BORRADOR).isPresent()) {
            c.existentes++;
            return;
        }
        adminActividadService.crear(adminId, new ActividadIn(
                ACT_ADMIN_BORRADOR,
                "Borrador editorial de revisión administrativa sobre las tres capas concéntricas del globo ocular.",
                Actividad.PRACTICA_VERDADERO_FALSO,
                ojo.modeloId(),
                ojo.ids("esclerotica", "coroides", "retina"),
                0L,
                List.of(
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.VERDADERO_FALSO.name(),
                                "Las tres túnicas del globo ocular de afuera hacia adentro son fibrosa, vascular y nerviosa.",
                                "Verdadero: esclerótica/córnea (fibrosa), coroides/cuerpo ciliar/iris (vascular) y retina (nerviosa).",
                                new BigDecimal("1.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Verdadero", true),
                                        new ActividadIn.OpcionIn("Falso", false))),
                        new ActividadIn.PreguntaIn(
                                TipoPregunta.VERDADERO_FALSO.name(),
                                "El cristalino forma parte de la capa externa fibrosa del ojo.",
                                "Falso: el cristalino es una lente interna ubicada detrás del iris.",
                                new BigDecimal("1.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Verdadero", false),
                                        new ActividadIn.OpcionIn("Falso", true))))));
        c.creados++;
    }

    private void asegurarVideoAdmin(UUID adminId, CatalogoOjo ojo, Contadores c) {
        boolean existe = videos.buscarAdmin(VIDEO_ADMIN_OJO, "", ojo.unidadId(), null, PageRequest.of(0, 10))
                .getContent().stream().anyMatch(v -> v.getTitulo().equalsIgnoreCase(VIDEO_ADMIN_OJO));
        if (existe) {
            c.existentes++;
            return;
        }
        adminVideoService.crear(adminId, new AdminDtos.VideoIn(
                VIDEO_ADMIN_OJO,
                "Material audiovisual general de demostración asociado al explorador 3D del ojo humano.",
                ojo.unidadId(),
                ojo.modeloId(),
                null,
                YOUTUBE_ADMIN_DEMO,
                "Recurso educativo abierto de demostración (YouTube)",
                "Licencia estándar de YouTube (uso referencial académico)",
                true,
                0L));
        c.creados++;
    }

    private UUID asegurarInscripcion(UUID estudianteId, String codigoInvitacion, Contadores c) {
        var resultado = inscripcionCursoService.inscribirse(estudianteId, codigoInvitacion);
        if (resultado.creada()) {
            c.creados++;
        } else {
            c.existentes++;
        }
        return resultado.inscripcion().inscripcionId();
    }

    private void asegurarIntentoPracticaUnificada(UUID estudianteId, UUID cursoId, Contadores c) {
        PracticaUnificadaDtos.ResumenOut resumen = practicaUnificadaService.resumen(estudianteId, cursoId);
        if (resumen.cantidadIntentos() > 0 && !resumen.tieneIntentoActivo()) {
            c.existentes++;
            return;
        }
        PracticaUnificadaDtos.ActivoOut activo = practicaUnificadaService.iniciarOReanudar(estudianteId, cursoId);
        long versionActual = activo.version();
        List<RespuestaEvaluacionIn> respuestas = new ArrayList<>(activo.preguntas().size());
        for (int i = 0; i < activo.preguntas().size(); i++) {
            var preguntaOut = activo.preguntas().get(i);
            var yaComprobada = activo.comprobadas() != null
                    ? activo.comprobadas().get(preguntaOut.preguntaId())
                    : null;
            List<UUID> opcionIds;
            if (yaComprobada != null) {
                opcionIds = yaComprobada.opcionesSeleccionadasIds();
            } else {
                boolean responderBien = i < activo.preguntas().size() - 1;
                UUID opcionId = elegirOpcionId(preguntaOut.preguntaId(), responderBien);
                opcionIds = List.of(opcionId);
                var comprobada = practicaUnificadaService.comprobarPregunta(
                        estudianteId,
                        cursoId,
                        activo.intentoId(),
                        preguntaOut.preguntaId(),
                        new PracticaUnificadaDtos.ComprobarPreguntaIn(versionActual, opcionIds));
                versionActual = comprobada.version();
            }
            respuestas.add(new RespuestaEvaluacionIn(preguntaOut.preguntaId(), opcionIds));
        }
        practicaUnificadaService.entregar(
                estudianteId, cursoId, activo.intentoId(), new EntregarEvaluacionIn(versionActual, respuestas));
        c.creados++;
    }

    private void asegurarIntentoExamenFinal(UUID estudianteId, UUID cursoId, Contadores c) {
        var resumen = evaluacionIntentoService.resumenExamenCurso(estudianteId, cursoId);
        if (resumen.intentosUtilizados() > 0 && !resumen.tieneIntentoActivo()) {
            c.existentes++;
            return;
        }
        IntentoEvaluacionActivoOut activo = evaluacionIntentoService.iniciarOReanudarExamenCurso(estudianteId, cursoId);
        List<RespuestaEvaluacionIn> respuestas = new ArrayList<>(activo.preguntas().size());
        for (int i = 0; i < activo.preguntas().size(); i++) {
            var preguntaOut = activo.preguntas().get(i);
            boolean responderBien = i < activo.preguntas().size() - 1;
            UUID opcionId = elegirOpcionId(preguntaOut.id(), responderBien);
            respuestas.add(new RespuestaEvaluacionIn(preguntaOut.id(), List.of(opcionId)));
        }
        evaluacionIntentoService.entregarEnContexto(
                estudianteId,
                activo.actividadId(),
                activo.intentoId(),
                cursoId,
                new EntregarEvaluacionIn(activo.version(), respuestas));
        c.creados++;
    }

    private void asegurarIntentoActividadPublica(UUID estudianteId, UUID actividadId, Contadores c) {
        var resumen = evaluacionIntentoService.resumen(estudianteId, actividadId, null, false);
        if (resumen.intentosUtilizados() > 0 && !resumen.tieneIntentoActivo()) {
            c.existentes++;
            return;
        }
        IntentoEvaluacionActivoOut activo = evaluacionIntentoService.iniciar(estudianteId, actividadId);
        List<RespuestaEvaluacionIn> respuestas = new ArrayList<>(activo.preguntas().size());
        for (var preguntaOut : activo.preguntas()) {
            UUID opcionId = elegirOpcionId(preguntaOut.id(), true);
            respuestas.add(new RespuestaEvaluacionIn(preguntaOut.id(), List.of(opcionId)));
        }
        evaluacionIntentoService.entregar(
                estudianteId, actividadId, activo.intentoId(), new EntregarEvaluacionIn(activo.version(), respuestas));
        c.creados++;
    }

    private void asegurarApuntesPersonales(UUID est1Id, UUID est2Id, CatalogoOjo ojo, Contadores c) {
        asegurarApunteActivo(
                est1Id,
                APUNTE_EST1_CAT,
                "<p>La <strong>córnea</strong> realiza el primer desvío de la luz y el <strong>cristalino</strong> "
                        + "ajusta el enfoque según la distancia del objeto.</p>"
                        + "<ul><li>Acomodación: mayor curvatura para visión cercana.</li>"
                        + "<li>La córnea no tiene vasos sanguíneos.</li></ul>",
                "Ojo humano",
                ojo.id("cornea"),
                c);
        asegurarApunteActivo(
                est1Id,
                APUNTE_EST1_SIN_CAT,
                "<p>Revisar la diferencia entre <em>punto ciego</em> (disco óptico) y <em>fóvea</em> antes del examen final.</p>",
                null,
                null,
                c);
        asegurarApunteEnPapelera(
                est1Id,
                APUNTE_EST1_PAPELERA,
                "<p>Notas preliminares descartadas sobre las tres capas del ojo humano, conservadas en papelera para restauración.</p>",
                "Ojo humano",
                ojo.id("esclerotica"),
                c);
        asegurarApunteActivo(
                est2Id,
                APUNTE_EST2_PRIVADO,
                "<p>Apunte privado del segundo estudiante sobre los conos de la <strong>fóvea</strong> y la captación de luz en la retina.</p>",
                "Ojo humano",
                ojo.id("retina"),
                c);
    }

    private void asegurarApunteActivo(
            UUID estudianteId, String titulo, String contenido, String categoria, UUID estructuraId, Contadores c) {
        boolean existe = apuntes.buscarActivos(estudianteId, titulo, false, "", PageRequest.of(0, 10))
                .getContent().stream().anyMatch(a -> a.getTitulo().equalsIgnoreCase(titulo));
        if (existe) {
            c.existentes++;
            return;
        }
        apuntePersonalService.crear(estudianteId, new ApunteIn(titulo, contenido, categoria, estructuraId, null));
        c.creados++;
    }

    private void asegurarApunteEnPapelera(
            UUID estudianteId, String titulo, String contenido, String categoria, UUID estructuraId, Contadores c) {
        boolean enPapelera = apuntes.buscarEliminados(estudianteId, titulo, PageRequest.of(0, 10))
                .getContent().stream().anyMatch(a -> a.getTitulo().equalsIgnoreCase(titulo));
        if (enPapelera) {
            c.existentes++;
            return;
        }
        Optional<ApuntePersonal> activoIncompleto = apuntes.buscarActivos(estudianteId, titulo, false, "", PageRequest.of(0, 10))
                .getContent().stream().filter(a -> a.getTitulo().equalsIgnoreCase(titulo)).findFirst();
        if (activoIncompleto.isPresent()) {
            ApuntePersonal apunte = activoIncompleto.get();
            apuntePersonalService.eliminar(estudianteId, apunte.getId(), apunte.getVersion());
            c.creados++;
            return;
        }
        ApunteOut creado = apuntePersonalService.crear(
                estudianteId, new ApunteIn(titulo, contenido, categoria, estructuraId, null));
        apuntePersonalService.eliminar(estudianteId, creado.id(), creado.version());
        c.creados++;
    }

    private void asegurarFichasAsignadas(UUID docenteId, UUID inscripcionId, CatalogoOjo ojo, Contadores c) {
        Optional<FichaAsignada> pubActiva = buscarFichaActiva(inscripcionId, FICHA_PUBLICADA);
        Optional<FichaAsignada> pubEliminada = buscarFichaEliminada(inscripcionId, FICHA_PUBLICADA);
        if (pubActiva.isPresent()) {
            FichaAsignada f = pubActiva.get();
            if (Actividad.ESTADO_BORRADOR.equals(f.getEstado())) {
                fichaAsignadaService.cambiarPublicacion(
                        docenteId, f.getId(), new FichaAsignadaDtos.FichaAsignadaPublicarIn(true, f.getVersion()));
                c.creados++;
            } else {
                c.existentes++;
            }
        } else if (pubEliminada.isPresent()) {
            c.existentes++;
        } else {
            var creada = fichaAsignadaService.crear(docenteId, inscripcionId, new FichaAsignadaDtos.FichaAsignadaCrearIn(
                    FICHA_PUBLICADA,
                    "<p>Repasa cómo colaboran la <strong>córnea</strong> y el <strong>cristalino</strong> al enfocar objetos a distintas distancias.</p>",
                    ojo.unidadId(),
                    ojo.id("cornea"),
                    false));
            var editada = fichaAsignadaService.editar(docenteId, creada.id(), new FichaAsignadaDtos.FichaAsignadaEditarIn(
                    FICHA_PUBLICADA,
                    "<p>Repasa cómo colaboran la <strong>córnea</strong> y el <strong>cristalino</strong> al enfocar objetos a distintas distancias.</p>"
                            + "<ul><li>Observa ambas estructuras en el visor 3D usando aislamiento.</li>"
                            + "<li>Contrasta su función con la regulación pupilar del iris.</li></ul>",
                    ojo.unidadId(),
                    ojo.id("cornea"),
                    creada.version()));
            fichaAsignadaService.cambiarPublicacion(
                    docenteId, editada.id(), new FichaAsignadaDtos.FichaAsignadaPublicarIn(true, editada.version()));
            c.creados++;
        }

        Optional<FichaAsignada> restActiva = buscarFichaActiva(inscripcionId, FICHA_RESTAURADA_BORRADOR);
        Optional<FichaAsignada> restEliminada = buscarFichaEliminada(inscripcionId, FICHA_RESTAURADA_BORRADOR);
        if (restActiva.isPresent()) {
            c.existentes++;
        } else if (restEliminada.isPresent()) {
            FichaAsignada f = restEliminada.get();
            fichaAsignadaService.restaurarABorrador(docenteId, f.getId(), f.getVersion());
            c.creados++;
        } else {
            var creada = fichaAsignadaService.crear(docenteId, inscripcionId, new FichaAsignadaDtos.FichaAsignadaCrearIn(
                    FICHA_RESTAURADA_BORRADOR,
                    "<p>Guía en borrador sobre fotorreceptores de la <strong>retina</strong> y conducción del impulso por el nervio óptico.</p>",
                    ojo.unidadId(),
                    ojo.id("retina"),
                    false));
            fichaAsignadaService.eliminarLogicamente(docenteId, creada.id(), creada.version());
            var detalleEliminada = fichaAsignadaService.detalleDocente(docenteId, creada.id());
            fichaAsignadaService.restaurarABorrador(docenteId, creada.id(), detalleEliminada.version());
            c.creados++;
        }

        Optional<FichaAsignada> papActiva = buscarFichaActiva(inscripcionId, FICHA_PAPELERA);
        Optional<FichaAsignada> papEliminada = buscarFichaEliminada(inscripcionId, FICHA_PAPELERA);
        if (papEliminada.isPresent()) {
            c.existentes++;
        } else if (papActiva.isPresent()) {
            FichaAsignada f = papActiva.get();
            fichaAsignadaService.eliminarLogicamente(docenteId, f.getId(), f.getVersion());
            c.creados++;
        } else {
            var creada = fichaAsignadaService.crear(docenteId, inscripcionId, new FichaAsignadaDtos.FichaAsignadaCrearIn(
                    FICHA_PAPELERA,
                    "<p>Ficha de demostración conservada en papelera para probar la restauración docente a borrador.</p>",
                    ojo.unidadId(),
                    ojo.id("humor_vitreo"),
                    false));
            fichaAsignadaService.eliminarLogicamente(docenteId, creada.id(), creada.version());
            c.creados++;
        }
    }

    private Optional<FichaAsignada> buscarFichaActiva(UUID inscripcionId, String titulo) {
        return fichas.buscarActivasPorInscripcion(inscripcionId, "", titulo, PageRequest.of(0, 10))
                .getContent().stream().filter(f -> f.getTitulo().equalsIgnoreCase(titulo)).findFirst();
    }

    private Optional<FichaAsignada> buscarFichaEliminada(UUID inscripcionId, String titulo) {
        return fichas.buscarEliminadasPorInscripcion(inscripcionId, titulo, PageRequest.of(0, 10))
                .getContent().stream().filter(f -> f.getTitulo().equalsIgnoreCase(titulo)).findFirst();
    }

    private ResultadoMongo registrarEventosDemoMongo(UUID estudianteId, UUID cursoId, CatalogoOjo ojo) {
        String mongoDb = mongoTemplate.getDb().getName();
        if (mongoDb == null
                || !mongoDb.toLowerCase(Locale.ROOT).endsWith("_demo")
                || !ValidadorHostDemo.esMongoUriAutorizada(mongoUri, hostsDemoPermitidos)) {
            LOG.warn("MongoDB activo ({}) fuera de base *_demo autorizada; se omiten eventos de exploración de demostración.", mongoDb);
            return new ResultadoMongo(mongoDb, 0, false);
        }
        UUID sesionDemoId = UUID.nameUUIDFromBytes("anatomix-demo-sesion-ojo-1".getBytes(StandardCharsets.UTF_8));
        List<EventoExploracionIn> eventos = List.of(
                new EventoExploracionIn(
                        UUID.nameUUIDFromBytes("anatomix-demo-evento-1".getBytes(StandardCharsets.UTF_8)),
                        sesionDemoId,
                        ojo.unidadId(),
                        ojo.unidadSlug(),
                        ojo.modeloVersion(),
                        null,
                        cursoId,
                        "INICIO_EXPLORACION",
                        Map.of("modoVisual", "ensamblado", "tiempoCargaMs", 420)),
                new EventoExploracionIn(
                        UUID.nameUUIDFromBytes("anatomix-demo-evento-2".getBytes(StandardCharsets.UTF_8)),
                        sesionDemoId,
                        ojo.unidadId(),
                        ojo.unidadSlug(),
                        ojo.modeloVersion(),
                        "cornea",
                        cursoId,
                        "SELECCION_ESTRUCTURA",
                        Map.of("origenSeleccion", "malla_3d")),
                new EventoExploracionIn(
                        UUID.nameUUIDFromBytes("anatomix-demo-evento-3".getBytes(StandardCharsets.UTF_8)),
                        sesionDemoId,
                        ojo.unidadId(),
                        ojo.unidadSlug(),
                        ojo.modeloVersion(),
                        "cristalino",
                        cursoId,
                        "AISLAMIENTO_ESTRUCTURA",
                        Map.of("aislada", true, "origenSeleccion", "lista_estructuras")));
        int nuevos = 0;
        try {
            for (EventoExploracionIn evento : eventos) {
                var out = eventoExploracionService.registrar(estudianteId, evento);
                if (!out.duplicado()) {
                    nuevos++;
                }
            }
            return new ResultadoMongo(mongoDb, nuevos, true);
        } catch (ServicioDocumentalNoDisponibleException ex) {
            LOG.warn("MongoDB demo no disponible durante la inicialización; los datos PostgreSQL se conservaron íntegros.");
            return new ResultadoMongo(mongoDb, nuevos, false);
        }
    }

    private Optional<Curso> buscarCursoActivo(UUID docenteId, String nombre) {
        return cursos.buscarActivos(docenteId, nombre, "", PageRequest.of(0, 10)).getContent().stream()
                .filter(c -> c.getNombre().equalsIgnoreCase(nombre))
                .findFirst();
    }

    private Optional<Curso> buscarCursoEliminado(UUID docenteId, String nombre) {
        return cursos.buscarEliminados(docenteId, nombre, PageRequest.of(0, 10)).getContent().stream()
                .filter(c -> c.getNombre().equalsIgnoreCase(nombre))
                .findFirst();
    }

    private Optional<Actividad> buscarActividadPropia(UUID docenteId, String titulo) {
        return actividades.buscarPropias(docenteId, titulo, "", "", PageRequest.of(0, 10, Sort.by("id")))
                .getContent().stream()
                .filter(a -> a.getTitulo().equalsIgnoreCase(titulo))
                .findFirst();
    }

    private Optional<Actividad> buscarActividadAdmin(String titulo) {
        return actividades.buscarAdminGenerales(titulo, "", Actividad.OJO_ID, PageRequest.of(0, 10, Sort.by("id")))
                .getContent().stream()
                .filter(a -> a.getTitulo().equalsIgnoreCase(titulo))
                .findFirst();
    }

    private UUID elegirOpcionId(UUID preguntaId, boolean correcta) {
        List<UUID> coincidentes = jdbc.query(
                "SELECT id FROM opcion_respuesta WHERE pregunta_id = ? AND correcta = ? ORDER BY orden ASC",
                (rs, rowNum) -> rs.getObject("id", UUID.class),
                preguntaId,
                correcta);
        if (!coincidentes.isEmpty()) {
            return coincidentes.getFirst();
        }
        List<UUID> cualquiera = jdbc.query(
                "SELECT id FROM opcion_respuesta WHERE pregunta_id = ? ORDER BY orden ASC",
                (rs, rowNum) -> rs.getObject("id", UUID.class),
                preguntaId);
        if (cualquiera.isEmpty()) {
            throw new IllegalStateException("Pregunta sin alternativas disponibles: " + preguntaId);
        }
        return cualquiera.getFirst();
    }

    private void exigirPassword(String etiqueta, String password) {
        if (password == null || password.isBlank()) {
            throw new IllegalArgumentException(
                    "Falta la contraseña de demostración requerida (" + etiqueta + "). "
                            + "Suminístrala mediante variables de entorno o entrada segura.");
        }
    }

    private <T> T ejecutarComo(UUID actorId, Collection<String> roles, Supplier<T> accion) {
        SecurityContext previo = SecurityContextHolder.getContext();
        try {
            SecurityContext contexto = SecurityContextHolder.createEmptyContext();
            var autoridades = roles.stream().map(SimpleGrantedAuthority::new).toList();
            contexto.setAuthentication(new UsernamePasswordAuthenticationToken(actorId.toString(), null, autoridades));
            SecurityContextHolder.setContext(contexto);
            return accion.get();
        } finally {
            SecurityContextHolder.setContext(previo);
        }
    }

    private static MultipartFile generarComprobanteDemoPng(String etiqueta) {
        BufferedImage imagen = new BufferedImage(520, 180, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = imagen.createGraphics();
        try {
            g.setColor(new Color(15, 23, 42));
            g.fillRect(0, 0, 520, 180);
            g.setColor(new Color(56, 189, 248));
            g.drawRect(8, 8, 503, 163);
            g.setColor(Color.WHITE);
            g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 16));
            g.drawString("ANATOMIX · COMPROBANTE DE DEMOSTRACION", 24, 56);
            g.setColor(new Color(251, 191, 36));
            g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 13));
            g.drawString("MATERIAL FICTICIO DE PRUEBA - SIN VALIDEZ OFICIAL", 24, 92);
            g.setColor(new Color(203, 213, 225));
            g.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, 12));
            g.drawString("Escenario academico: " + etiqueta, 24, 132);
        } finally {
            g.dispose();
        }
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        try {
            if (!ImageIO.write(imagen, "PNG", salida)) {
                throw new IllegalStateException("Codificador PNG no disponible.");
            }
        } catch (IOException ex) {
            throw new IllegalStateException("No se pudo generar la imagen de prueba de demostración.", ex);
        }
        return new ArchivoMemoriaMultipart("comprobante", "comprobante-demo-sin-validez.png", "image/png", salida.toByteArray());
    }

    private record CatalogoOjo(
            UUID unidadId, String unidadSlug, UUID modeloId, String modeloVersion, Map<String, UUID> estructurasPorMesh) {
        UUID id(String meshKey) {
            UUID encontrado = estructurasPorMesh.get(meshKey);
            if (encontrado == null) {
                throw new IllegalStateException("Estructura anatómica requerida no encontrada: " + meshKey);
            }
            return encontrado;
        }

        List<UUID> ids(String... meshKeys) {
            List<UUID> lista = new ArrayList<>(meshKeys.length);
            for (String k : meshKeys) {
                lista.add(id(k));
            }
            return lista;
        }
    }

    private record CuentaResuelta(UUID id, String email) {}

    private record ResultadoMongo(String baseDatos, int registrados, boolean disponible) {}

    private static final class Contadores {
        int creados;
        int existentes;
    }

    private record ArchivoMemoriaMultipart(String name, String originalFilename, String contentType, byte[] bytes)
            implements MultipartFile {
        @Override public String getName() { return name; }
        @Override public String getOriginalFilename() { return originalFilename; }
        @Override public String getContentType() { return contentType; }
        @Override public boolean isEmpty() { return bytes.length == 0; }
        @Override public long getSize() { return bytes.length; }
        @Override public byte[] getBytes() { return bytes.clone(); }
        @Override public InputStream getInputStream() { return new ByteArrayInputStream(bytes); }
        @Override public void transferTo(File dest) throws IOException { Files.write(dest.toPath(), bytes); }
    }
}
