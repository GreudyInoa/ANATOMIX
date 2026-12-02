package cl.anatomix.service.impl;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Set;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ValidadorHostDemoTests {

    @Test
    void aceptaLoopbackSinListaPermitida() {
        assertThat(ValidadorHostDemo.esHostAutorizado("127.0.0.1", Set.of())).isTrue();
        assertThat(ValidadorHostDemo.esHostAutorizado("localhost", Set.of())).isTrue();
        assertThat(ValidadorHostDemo.esHostAutorizado("::1", Set.of())).isTrue();
    }

    @Test
    void aceptaServicioPrivadoDemoSoloSiEstaPermitidoYResuelveARedPrivada() throws Exception {
        Set<String> permitidos = ValidadorHostDemo.parsearHostsPermitidos("postgres-demo, mongodb-demo");
        assertThat(permitidos).containsExactlyInAnyOrder("postgres-demo", "mongodb-demo");

        ValidadorHostDemo.ResolvedorDns dnsPrivado = host -> new InetAddress[] {
            InetAddress.getByAddress(new byte[] {(byte) 172, 20, 0, 2})
        };
        ValidadorHostDemo.ResolvedorDns dnsPublico = host -> new InetAddress[] {
            InetAddress.getByAddress(new byte[] {8, 8, 8, 8})
        };
        ValidadorHostDemo.ResolvedorDns dnsMixto = host -> new InetAddress[] {
            InetAddress.getByAddress(new byte[] {10, 0, 0, 5}),
            InetAddress.getByAddress(new byte[] {1, 1, 1, 1})
        };

        assertThat(ValidadorHostDemo.esHostAutorizado("postgres-demo", permitidos, dnsPrivado)).isTrue();
        assertThat(ValidadorHostDemo.esHostAutorizado("postgres-demo", Set.of(), dnsPrivado)).isFalse();
        assertThat(ValidadorHostDemo.esHostAutorizado("postgres-demo", permitidos, dnsPublico)).isFalse();
        assertThat(ValidadorHostDemo.esHostAutorizado("postgres-demo", permitidos, dnsMixto)).isFalse();
        assertThat(ValidadorHostDemo.esHostAutorizado("postgres-demo", permitidos, host -> {
            throw new UnknownHostException(host);
        })).isFalse();
    }

    @Test
    void rechazaServiciosHabitualesDominiosExternosComodinesEIPsEnListaPermitida() throws Exception {
        Set<String> permitidos = ValidadorHostDemo.parsearHostsPermitidos(
                "postgres,mongodb,db.prod.example.com,10.0.0.5,*,anatomix,postgres-demo.internal,postgres-demo");
        assertThat(permitidos).containsExactly("postgres-demo");

        ValidadorHostDemo.ResolvedorDns dnsPrivado = host -> new InetAddress[] {
            InetAddress.getByAddress(new byte[] {(byte) 192, (byte) 168, 10, 4})
        };
        assertThat(ValidadorHostDemo.esHostAutorizado("postgres", Set.of("postgres"), dnsPrivado)).isFalse();
        assertThat(ValidadorHostDemo.esHostAutorizado("mongodb", Set.of("mongodb"), dnsPrivado)).isFalse();
        assertThat(ValidadorHostDemo.esHostAutorizado("db.demo.example.com", Set.of("db.demo.example.com"), dnsPrivado))
                .isFalse();
        assertThat(ValidadorHostDemo.esHostAutorizado("10.0.0.5", Set.of("10.0.0.5"), dnsPrivado)).isFalse();
    }

    @Test
    void validaUriMongoYRechazaSrvYMultihost() throws Exception {
        Set<String> permitidos = ValidadorHostDemo.parsearHostsPermitidos("mongodb-demo");
        ValidadorHostDemo.ResolvedorDns dnsPrivado = host -> new InetAddress[] {
            InetAddress.getByAddress(new byte[] {(byte) 172, 24, 0, 3})
        };

        assertThat(ValidadorHostDemo.esMongoUriAutorizada(
                "mongodb://anatomix_mongo_app:clave@mongodb-demo:27017/anatomix_demo?authSource=anatomix_demo",
                permitidos,
                dnsPrivado)).isTrue();
        assertThat(ValidadorHostDemo.esMongoUriAutorizada(
                "mongodb://anatomix_mongo_app:clave@mongodb:27017/anatomix_demo?authSource=anatomix_demo",
                permitidos,
                dnsPrivado)).isFalse();
        assertThat(ValidadorHostDemo.esMongoUriAutorizada(
                "mongodb+srv://anatomix_mongo_app:clave@mongodb-demo/anatomix_demo",
                permitidos,
                dnsPrivado)).isFalse();
        assertThat(ValidadorHostDemo.esMongoUriAutorizada(
                "mongodb://anatomix_mongo_app:clave@mongodb-demo:27017,otra:27017/anatomix_demo",
                permitidos,
                dnsPrivado)).isFalse();
    }

    @Test
    void rechazaMultiHostYEsquemasInvalidosEnJdbc() {
        assertThat(ValidadorHostDemo.extraerHostJdbcPostgres("jdbc:postgresql://postgres-demo:5432/anatomix_demo"))
                .isEqualTo("postgres-demo");
        assertThatThrownBy(() -> ValidadorHostDemo.extraerHostJdbcPostgres(
                "jdbc:postgresql://postgres-demo:5432,otro:5432/anatomix_demo"))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> ValidadorHostDemo.extraerHostJdbcPostgres("jdbc:mysql://localhost:3306/anatomix_demo"))
                .isInstanceOf(IllegalStateException.class);
    }
}
