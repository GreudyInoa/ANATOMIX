package cl.anatomix.service.impl;

import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class ExtractorContenidoAnatomicoTests {
    private final ExtractorContenidoAnatomico extractor = new ExtractorContenidoAnatomico();

    @Test
    void separaDefinicionFuncionYDatosSinDuplicarNiInventar() {
        var articulo = articulo("Esclerótica", """
                La esclerótica es una membrana blanca y resistente que constituye la capa externa del ojo.
                Su función es darle forma y proteger los elementos internos.
                La esclerótica contiene abundantes fibras de colágeno.
                == Referencias ==
                Texto que no debe utilizarse.
                """, false);
        assertThat(extractor.identidadValida(articulo, List.of("Esclerótica"), List.of("ojo"))).isTrue();
        var salida = extractor.extraer(articulo, List.of("Esclerótica"));
        assertThat(salida.descripcion()).startsWith("La esclerótica es");
        assertThat(salida.funcion()).startsWith("Su función es");
        assertThat(salida.datos()).containsExactly("La esclerótica contiene abundantes fibras de colágeno.");
    }

    @Test
    void rechazaDesambiguacionYOrganosIncorrectos() {
        assertThat(extractor.identidadValida(articulo("Mácula", "La mácula es una mancha.", true),
                List.of("Mácula"), List.of("ojo"))).isFalse();
        assertThat(extractor.identidadValida(articulo("Iris", "El iris es una planta ornamental.", false),
                List.of("Iris"), List.of("ojo", "iris"))).isFalse();
    }

    @Test
    void camposSinRespaldoQuedanAusentesYNoConvierteVeaseTambienEnEnfermedades() {
        var salida = extractor.extraer(articulo("Pupila", """
                La pupila es el orificio situado en el centro del iris del ojo.
                == Véase también ==
                Glaucoma
                """, false), List.of("Pupila"));
        assertThat(salida.descripcion()).isNotBlank();
        assertThat(salida.funcion()).isNull();
        assertThat(salida.datos()).isEmpty();
        assertThat(salida.enfermedades()).isEmpty();
    }

    @Test
    void soloProponeEnlacesConRelacionPatologicaExplicita() {
        var salida = extractor.extraer(articulo("Retina", """
                La retina es un tejido sensible a la luz del ojo.
                == Enfermedades ==
                Glaucoma. Esta enfermedad afecta a los tejidos.
                == Enlaces externos ==
                Salud ocular.
                """, false), List.of("Retina"));
        assertThat(salida.enfermedades()).containsExactly("Glaucoma");
    }

    @Test
    void uneSaltosInternosYDescartaFragmentosIncompletos() {
        var salida = extractor.extraer(articulo("Retina", """
                La retina es un tejido del ojo sensible a la luz.
                La retina está en contacto con la cara interna de la
                coroides.
                La retina presenta un fragmento que termina en la
                """, false), List.of("Retina"));
        assertThat(salida.datos()).containsExactly("La retina está en contacto con la cara interna de la coroides.");
    }

    @Test
    void separaPredicadoFuncionalExplicitoDeLaDefinicion() {
        var salida = extractor.extraer(articulo("Nervio óptico",
                "El nervio óptico es un nervio del ojo encargado de transmitir información desde la retina al cerebro.", false),
                List.of("Nervio óptico"));
        assertThat(salida.descripcion()).isEqualTo("El nervio óptico es un nervio del ojo.");
        assertThat(salida.funcion()).isEqualTo("Su función es transmitir información desde la retina al cerebro.");
    }

    @Test
    void reconoceLaSeccionExplicitaDeFuncionSinExigirRepetirElNombre() {
        var salida = extractor.extraer(articulo("Procesos ciliares", """
                Los procesos ciliares son pliegues situados en el cuerpo ciliar del ojo.
                == Función ==
                Secretan el humor acuoso hacia la cámara anterior del ojo.
                """, false), List.of("Procesos ciliares"));
        assertThat(salida.funcion()).isEqualTo("Secretan el humor acuoso hacia la cámara anterior del ojo.");
    }

    private MediaWikiService.Articulo articulo(String titulo, String texto, boolean ambiguo) {
        return new MediaWikiService.Articulo(1, titulo, texto, "123", "https://es.wikipedia.org/w/index.php?oldid=123",
                Instant.now(), List.of("Glaucoma", "Salud ocular"), ambiguo);
    }
}
