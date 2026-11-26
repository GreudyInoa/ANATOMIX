// Prueba de caja negra del JAR empaquetado, independiente de JUnit y de la BD local.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { setTimeout as esperar } from 'node:timers/promises'

const backend = fileURLToPath(new URL('../backend/', import.meta.url))
const jar = 'target/anatomix-backend-0.0.1-SNAPSHOT.jar'
assert(existsSync(backend + jar), 'Ejecutar Maven verify primero')
const nombre = 'anatomix-i12-http-' + randomUUID()
const secreto = () => randomBytes(32).toString('base64url')
const claveDb = secreto()
const admin = { email: 'admin@example.invalid', password: secreto() }
const estudiante = { email: 'estudiante@example.invalid', password: secreto() }
const sensibles = new Set([claveDb, admin.email, admin.password, estudiante.email, estudiante.password])
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGMISKkAAAI0AS3HG8jrAAAAAElFTkSuQmCC', 'base64')

function docker(args, opciones = {}) {
  return spawnSync('docker', args, { encoding: 'utf8', windowsHide: true, ...opciones })
}

function exigirProceso(resultado, descripcion) {
  assert.equal(resultado.status, 0, descripcion)
  return resultado.stdout.trim()
}

let contenedor
let servidor
let finServidor
let registros = ''
let origen

class Cliente {
  cookie = ''
  token = ''
  header = ''

  async pedir(metodo, ruta, esperado, cuerpo) {
    const headers = {}
    if (this.cookie) headers.Cookie = this.cookie
    if (metodo === 'POST' && this.token) headers[this.header] = this.token
    let body = cuerpo
    if (cuerpo && !(cuerpo instanceof FormData)) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(cuerpo)
    }
    const res = await fetch(origen + ruta, { method: metodo, headers, body, redirect: 'error' })
    const cookie = res.headers.getSetCookie().find(c => c.startsWith('JSESSIONID='))
    if (cookie) {
      this.cookie = cookie.split(';')[0]
      const valor = this.cookie.slice('JSESSIONID='.length)
      if (valor.length > 10) sensibles.add(valor)
    }
    assert.equal(res.status, esperado, metodo + ' ' + ruta.replace(/[0-9a-f-]{36}/g, '{id}'))
    console.log(metodo, ruta.replace(/[0-9a-f-]{36}/g, '{id}'), res.status)
    return res
  }

  async csrf() {
    const res = await this.pedir('GET', '/api/auth/csrf', 200)
    const { headerName, token } = await res.json()
    assert(token && headerName)
    this.header = headerName
    this.token = token
    sensibles.add(token)
    return res
  }
}

try {
  contenedor = exigirProceso(docker(['run', '--rm', '-d', '--name', nombre,
    '--label', 'cl.anatomix.prueba=http-i12', '--tmpfs', '/var/lib/postgresql/data',
    '-p', '127.0.0.1::5432', '-e', 'POSTGRES_PASSWORD', '-e', 'POSTGRES_DB=prueba_http',
    'postgres:17.12-alpine', '-c', 'log_error_verbosity=terse', '-c', 'log_min_error_statement=panic'],
  { env: { ...process.env, POSTGRES_PASSWORD: claveDb } }), 'Crear PostgreSQL de prueba')
  assert.match(contenedor, /^[0-9a-f]{64}$/)
  for (let i = 0; i < 60; i++) {
    if (docker(['exec', contenedor, 'pg_isready', '-h', '127.0.0.1', '-d', 'prueba_http']).status === 0) break
    await esperar(500)
  }
  const puerto = exigirProceso(docker(['port', contenedor, '5432/tcp']), 'Consultar puerto').match(/^127\.0\.0\.1:(\d+)$/)[1]
  const env = { ...process.env, SPRING_DATASOURCE_URL: 'jdbc:postgresql://127.0.0.1:' + puerto + '/prueba_http',
    SPRING_DATASOURCE_USERNAME: 'postgres', SPRING_DATASOURCE_PASSWORD: claveDb }
  const cli = () => spawnSync('java', ['-jar', jar, 'provisionar-admin'], { cwd: backend, encoding: 'utf8',
    windowsHide: true, timeout: 90000, env: { ...env, ANATOMIX_ADMIN_EMAIL: admin.email, ANATOMIX_ADMIN_PASSWORD: admin.password } })
  const inicial = cli()
  registros += inicial.stdout + inicial.stderr
  exigirProceso(inicial, 'Provisión local inicial')
  const repetido = cli()
  registros += repetido.stdout + repetido.stderr
  assert(repetido.status > 0, 'Rechazar segunda provisión')
  servidor = spawn('java', ['-jar', jar, '--server.port=0'], { cwd: backend, windowsHide: true, env,
    stdio: ['ignore', 'pipe', 'pipe'] })
  finServidor = new Promise(resolve => servidor.once('close', resolve))
  for (const flujo of [servidor.stdout, servidor.stderr]) flujo.on('data', d => { registros += d })
  for (let i = 0; i < 180; i++) {
    const puertoHttp = registros.match(/Tomcat started on port (\d+)/)?.[1]
    if (puertoHttp) { origen = 'http://127.0.0.1:' + puertoHttp; break }
    assert(servidor.exitCode === null, 'El JAR terminó durante el arranque')
    await esperar(500)
  }
  assert(origen, 'Tomcat debe escuchar en loopback')
  console.log('Puertos aislados PostgreSQL', puerto, 'y HTTP', new URL(origen).port)
  const alumno = new Cliente()
  await alumno.pedir('GET', '/api/estado', 200)
  const inicio = await alumno.csrf()
  const atributos = inicio.headers.getSetCookie()[0]
  for (const atributo of ['HttpOnly', 'SameSite=Lax', 'Path=/']) assert(atributos.includes(atributo))
  assert(!/;\s*(Domain=|Secure)/i.test(atributos))
  await alumno.pedir('POST', '/api/auth/registro', 201, { nombre: 'Estudiante de prueba', ...estudiante })
  const anterior = alumno.cookie
  const login = await (await alumno.pedir('POST', '/api/auth/login', 200, estudiante)).json()
  assert.equal(login.destino, '/catalogo')
  assert(alumno.cookie && alumno.cookie !== anterior, 'Rotar identificador en login')
  await alumno.pedir('POST', '/api/auth/logout', 403)
  await alumno.csrf()
  const me = async () => (await alumno.pedir('GET', '/api/auth/me', 200)).json()
  const cuenta = await me()
  assert.deepEqual(cuenta.capacidades, ['ESTUDIANTE'])
  const rutaAdmin = '/api/admin/solicitudes-docente'
  await alumno.pedir('GET', rutaAdmin, 403)
  const form = new FormData()
  form.append('datos', new Blob([JSON.stringify({ institucion: 'Institución de prueba', motivo: 'Solicitud de prueba',
    correoInstitucional: 'institucion@example.invalid' })], { type: 'application/json' }), 'datos.json')
  form.append('archivo', new Blob([png], { type: 'image/png' }), 'comprobante.png')
  const solicitud = await (await alumno.pedir('POST', '/api/solicitudes-docente', 201, form)).json()
  assert.equal(solicitud.estado, 'PENDIENTE')
  await alumno.pedir('GET', '/api/me/solicitud-docente', 200)
  const revisor = new Cliente()
  await revisor.csrf()
  await revisor.pedir('POST', '/api/auth/login', 200, admin)
  await revisor.csrf()
  await revisor.pedir('GET', rutaAdmin, 200)
  const expediente = rutaAdmin + '/' + solicitud.id
  const archivo = await revisor.pedir('GET', expediente + '/documento', 200)
  assert.equal(archivo.headers.get('content-type'), 'image/png')
  const decision = await (await revisor.pedir('POST', expediente + '/aprobar', 200, { motivo: 'Revisión de prueba' })).json()
  assert.equal(decision.estado, 'APROBADA')
  const promovida = await me()
  assert.equal(promovida.usuarioId, cuenta.usuarioId)
  assert(promovida.capacidades.includes('DOCENTE') && promovida.capacidades.includes('ESTUDIANTE'))
  const especificacion = await (await revisor.pedir('GET', '/v3/api-docs', 200)).json()
  assert(especificacion.paths['/api/auth/logout']?.post && especificacion.paths[rutaAdmin]?.get)
  const invalidada = alumno.cookie
  await alumno.pedir('POST', '/api/auth/logout', 204)
  alumno.cookie = invalidada
  await alumno.pedir('GET', '/api/auth/me', 401)
  await alumno.pedir('POST', '/api/auth/login', 403, estudiante)
  await revisor.pedir('POST', '/api/auth/logout', 204)
  for (const valor of sensibles) assert(!registros.includes(valor), 'Los logs contienen un valor sensible de prueba')
  console.log('Verificados fijación, CSRF anterior, cookie HTTP, promoción de la misma cuenta, logout y logs del JAR.')
} finally {
  if (servidor && servidor.exitCode === null) servidor.kill()
  if (finServidor) await finServidor
  if (contenedor) exigirProceso(docker(['stop', contenedor]), 'Detener el contenedor exclusivo de la prueba')
}
