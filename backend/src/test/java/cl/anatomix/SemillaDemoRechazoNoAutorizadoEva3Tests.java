package cl.anatomix;

import cl.anatomix.config.InicializarDemoComando;
import cl.anatomix.service.SemillaDemoService;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class SemillaDemoRechazoNoAutorizadoEva3Tests extends PostgresDePrueba {

    @Autowired
    SemillaDemoService semillaDemoService;

    @Autowired
    JdbcTemplate sql;

    @Test
    void rechazaInicializacionBajoPerfilNormalSinHabilitacionYNoModificaLaBase() {
        SemillaDemoService.CredencialesDemo claves = new SemillaDemoService.CredencialesDemo(
                "Clave-" + UUID.randomUUID(),
                "Clave-" + UUID.randomUUID(),
                "Clave-" + UUID.randomUUID(),
                "Clave-" + UUID.randomUUID(),
                "Clave-" + UUID.randomUUID());

        assertThatThrownBy(() -> semillaDemoService.inicializar(claves))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("demo");

        Long usuarios = sql.queryForObject("select count(*) from usuario", Long.class);
        assertThat(usuarios).isZero();
    }

    @Test
    void comandoCliRechazaArgumentosInvalidosYOmissionDeBanderaExplicita() {
        assertThat(InicializarDemoComando.ejecutar(
                new String[] {InicializarDemoComando.COMANDO, "--otro-arg"}, AnatomixApplication.class))
                .isEqualTo(3);

        assertThat(InicializarDemoComando.ejecutar(
                new String[] {InicializarDemoComando.COMANDO}, AnatomixApplication.class))
                .isEqualTo(2);
    }
}
