ALTER TABLE video_educativo
    ALTER COLUMN url_externa DROP NOT NULL,
    ALTER COLUMN youtube_video_id DROP NOT NULL,
    ADD COLUMN ruta_privada varchar(200),
    ADD COLUMN tamano_bytes bigint;

ALTER TABLE video_educativo DROP CONSTRAINT ck_video_educativo_url;
ALTER TABLE video_educativo DROP CONSTRAINT ck_video_educativo_yt;
ALTER TABLE video_educativo ADD CONSTRAINT ck_video_educativo_origen CHECK (
    (ruta_privada IS NULL AND tamano_bytes IS NULL AND url_externa IS NOT NULL
        AND length(btrim(url_externa)) > 0 AND youtube_video_id IS NOT NULL
        AND length(btrim(youtube_video_id)) = 11)
    OR (ruta_privada IS NOT NULL AND length(btrim(ruta_privada)) > 0
        AND tamano_bytes > 0 AND url_externa IS NULL AND youtube_video_id IS NULL)
);
