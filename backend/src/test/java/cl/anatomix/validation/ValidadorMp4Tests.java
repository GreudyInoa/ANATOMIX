package cl.anatomix.validation;

import java.io.RandomAccessFile;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ValidadorMp4Tests {
    @Test
    void rechazaArchivoQueSuperaCienMiB() throws Exception {
        Path archivo = Files.createTempFile("video-limite-", ".mp4");
        try {
            try (RandomAccessFile salida = new RandomAccessFile(archivo.toFile(), "rw")) {
                salida.setLength(ValidadorMp4.MAX_BYTES + 1);
            }
            assertThatThrownBy(() -> ValidadorMp4.validar(archivo)).hasMessageContaining("400");
        } finally {
            Files.deleteIfExists(archivo);
        }
    }
}
