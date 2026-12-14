package cl.anatomix.service;

import java.util.List;

/**
 * Servicio para inicializar de forma segura, explícita e idempotente el entorno aislado de
 * demostración académica de ANATOMIX sobre la unidad del ojo humano.
 *
 * <p>Reutiliza los servicios transaccionales del dominio para garantizar integridad referencial,
 * contraseñas cifradas con BCrypt, auditoría auténtica de operaciones ejecutadas y preservación
 * íntegra de cualquier registro preexistente.
 */
public interface SemillaDemoService {

    String EMAIL_ADMIN = "admin.demo@demo.anatomix.cl";
    String EMAIL_DOCENTE = "docente.demo@demo.anatomix.cl";
    String EMAIL_ESTUDIANTE_1 = "estudiante1.demo@demo.anatomix.cl";
    String EMAIL_ESTUDIANTE_2 = "estudiante2.demo@demo.anatomix.cl";
    String EMAIL_SOLICITANTE = "solicitante.demo@demo.anatomix.cl";

    /**
     * Credenciales suministradas en tiempo de ejecución para crear cuentas de demostración ausentes.
     * Sobrescribe {@link #toString()} para impedir la exposición accidental de contraseñas en trazas.
     */
    record CredencialesDemo(
            String passwordAdmin,
            String passwordDocente,
            String passwordEstudiante1,
            String passwordEstudiante2,
            String passwordSolicitante) {

        @Override
        public String toString() {
            return "CredencialesDemo[protegidas]";
        }
    }

    /** Descriptor no sensible de una cuenta ficticia del entorno de demostración. */
    record CuentaDemoResumen(String perfil, String email, List<String> roles, boolean creada) {}

    /** Resultado estructurado y libre de secretos de una ejecución de inicialización de demostración. */
    record ResumenSemillaDemo(
            String baseDatosSql,
            String baseDatosMongo,
            List<CuentaDemoResumen> cuentas,
            String codigoInvitacionCursoPublicado,
            int recursosCreados,
            int recursosExistentes,
            int eventosMongoRegistrados,
            boolean mongoDisponible) {}

    /**
     * Ejecuta la inicialización idempotente de cuentas y contenidos educativos de demostración tras
     * comprobar el perfil activo, la habilitación explícita, el aislamiento de base de datos y las
     * reglas de seguridad vigentes.
     *
     * @throws IllegalStateException si el perfil, la habilitación o la base de datos activa no están autorizados.
     * @throws IllegalArgumentException si faltan credenciales requeridas para crear cuentas nuevas.
     */
    ResumenSemillaDemo inicializar(CredencialesDemo credenciales);
}
