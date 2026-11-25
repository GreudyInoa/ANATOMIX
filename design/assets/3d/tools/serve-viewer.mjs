import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { resolve, extname } from 'node:path';

const root = resolve('design/assets/3d');
const threeRoot = resolve('tmp/phase0/node_modules/three');
const routes = new Map([
  ['/models/hra.glb', resolve(root, 'originals/hra-eye-female-right-v1.3/3d-vh-f-eye-r.glb')],
  ['/models/organui.glb', resolve(root, 'originals/organui-eye-3d/eye.glb')],
  ['/viewer', resolve(root, 'tools/viewer.html')],
]);
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.glb': 'model/gltf-binary' };
createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = routes.get(path) ?? (path.startsWith('/three/') ? resolve(threeRoot, path.slice('/three/'.length)) : null);
  if (!file || (path.startsWith('/three/') && !file.startsWith(threeRoot))) { res.writeHead(404); res.end('Not found'); return; }
  try {
    const stat = statSync(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', 'Content-Length': stat.size, 'Cache-Control': 'no-store' });
    createReadStream(file).pipe(res);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(48321, '127.0.0.1', () => console.log('Asset inspection viewer: http://127.0.0.1:48321/viewer'));
