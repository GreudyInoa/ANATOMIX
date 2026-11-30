const appDbName = process.env.MONGO_INITDB_DATABASE || 'anatomix';
const appPassword = process.env.ANATOMIX_MONGO_APP_PASSWORD;

if (!appPassword || appPassword.trim().length === 0) {
  throw new Error('Falta ANATOMIX_MONGO_APP_PASSWORD para aprovisionar el usuario de aplicacion.');
}

const appDb = db.getSiblingDB(appDbName);
const existing = appDb.getUser('anatomix_mongo_app');

if (!existing) {
  appDb.createUser({
    user: 'anatomix_mongo_app',
    pwd: appPassword,
    roles: [{ role: 'readWrite', db: appDbName }],
  });
}

appDb.createCollection('evento_exploracion');
appDb.evento_exploracion.createIndex({ eventoId: 1 }, { unique: true, name: 'ux_evento_exploracion_evento_id' });
appDb.evento_exploracion.createIndex({ unidadId: 1, ocurridoEn: -1 }, { name: 'ix_evento_exploracion_unidad_fecha' });
appDb.evento_exploracion.createIndex({ usuarioId: 1, ocurridoEn: -1 }, { name: 'ix_evento_exploracion_usuario_fecha' });
appDb.evento_exploracion.createIndex({ sesionExploracionId: 1, ocurridoEn: 1 }, { name: 'ix_evento_exploracion_sesion_fecha' });
