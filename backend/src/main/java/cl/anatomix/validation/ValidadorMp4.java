package cl.anatomix.validation;

import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class ValidadorMp4 {
    public static final long MAX_BYTES = 100L * 1024 * 1024;

    private ValidadorMp4() {}

    public static void validar(Path archivo) throws IOException {
        try (RandomAccessFile entrada = new RandomAccessFile(archivo.toFile(), "r")) {
            long total = entrada.length();
            if (total < 32 || total > MAX_BYTES) throw invalido();
            boolean ftyp = false;
            boolean moov = false;
            boolean mdat = false;
            long posicion = 0;
            while (posicion < total) {
                if (total - posicion < 8) throw invalido();
                entrada.seek(posicion);
                long tamano = Integer.toUnsignedLong(entrada.readInt());
                byte[] tipoBytes = new byte[4];
                entrada.readFully(tipoBytes);
                String tipo = new String(tipoBytes, StandardCharsets.US_ASCII);
                long cabecera = 8;
                if (tamano == 1) {
                    if (total - posicion < 16) throw invalido();
                    tamano = entrada.readLong();
                    cabecera = 16;
                } else if (tamano == 0) {
                    tamano = total - posicion;
                }
                if (tamano < cabecera || tamano > total - posicion) throw invalido();
                if (posicion == 0) {
                    if (!"ftyp".equals(tipo) || tamano < 16) throw invalido();
                    byte[] marca = new byte[4];
                    entrada.readFully(marca);
                    String brand = new String(marca, StandardCharsets.US_ASCII);
                    if (!brand.equals("isom") && !brand.equals("iso2") && !brand.equals("mp41")
                            && !brand.equals("mp42") && !brand.equals("avc1")) throw invalido();
                    ftyp = true;
                }
                if ("moov".equals(tipo)) moov = true;
                if ("mdat".equals(tipo) && tamano > cabecera) mdat = true;
                posicion += tamano;
            }
            if (!ftyp || !moov || !mdat) throw invalido();
        }
    }

    private static ResponseStatusException invalido() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "El archivo debe ser un MP4 válido con datos de video.");
    }
}
