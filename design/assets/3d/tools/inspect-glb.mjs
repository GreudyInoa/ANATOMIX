import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node inspect-glb.mjs input.glb output.json');
const bytes = readFileSync(input);
if (bytes.toString('ascii', 0, 4) !== 'glTF' || bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) {
  throw new Error('Invalid GLB 2 header or length');
}
let offset = 12;
let json;
while (offset < bytes.length) {
  const length = bytes.readUInt32LE(offset);
  const type = bytes.readUInt32LE(offset + 4);
  if (offset + 8 + length > bytes.length) throw new Error('Chunk outside GLB');
  if (type === 0x4e4f534a) json = JSON.parse(bytes.toString('utf8', offset + 8, offset + 8 + length));
  offset += 8 + length;
}
if (!json) throw new Error('Missing JSON chunk');
const accessors = json.accessors ?? [];
const meshes = (json.meshes ?? []).map((mesh, meshIndex) => ({
  index: meshIndex,
  name: mesh.name ?? null,
  primitives: (mesh.primitives ?? []).map((primitive) => {
    const positionAccessor = accessors[primitive.attributes?.POSITION];
    const indexAccessor = accessors[primitive.indices];
    const mode = primitive.mode ?? 4;
    const triangleCount = mode === 4 ? Math.floor((indexAccessor?.count ?? positionAccessor?.count ?? 0) / 3) : null;
    return { mode, vertices: positionAccessor?.count ?? null, indices: indexAccessor?.count ?? null, triangles: triangleCount, material: primitive.material ?? null, attributes: Object.keys(primitive.attributes ?? {}) };
  }),
}));
const nodes = (json.nodes ?? []).map((node, index) => ({
  index, name: node.name ?? null, mesh: node.mesh ?? null, children: node.children ?? [], translation: node.translation ?? null,
  rotation: node.rotation ?? null, scale: node.scale ?? null, matrix: node.matrix ?? null, extras: node.extras ?? null,
}));
const report = {
  source: resolve(input), bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'),
  asset: json.asset, scenes: json.scenes?.length ?? 0,
  nodeCount: nodes.length, meshCount: meshes.length, primitiveCount: meshes.reduce((n, m) => n + m.primitives.length, 0),
  vertexCount: meshes.reduce((n, m) => n + m.primitives.reduce((k, p) => k + (p.vertices ?? 0), 0), 0),
  triangleCount: meshes.reduce((n, m) => n + m.primitives.reduce((k, p) => k + (p.triangles ?? 0), 0), 0),
  materialCount: json.materials?.length ?? 0, textureCount: json.textures?.length ?? 0, imageCount: json.images?.length ?? 0,
  extensionsUsed: json.extensionsUsed ?? [], extensionsRequired: json.extensionsRequired ?? [],
  materials: (json.materials ?? []).map((m, index) => ({ index, name: m.name ?? null, alphaMode: m.alphaMode ?? 'OPAQUE', doubleSided: m.doubleSided ?? false, baseColorFactor: m.pbrMetallicRoughness?.baseColorFactor ?? null, baseColorTexture: m.pbrMetallicRoughness?.baseColorTexture?.index ?? null, metallicFactor: m.pbrMetallicRoughness?.metallicFactor ?? 1, roughnessFactor: m.pbrMetallicRoughness?.roughnessFactor ?? 1, normalTexture: m.normalTexture?.index ?? null })),
  images: (json.images ?? []).map((im, index) => ({ index, name: im.name ?? null, mimeType: im.mimeType ?? null, uri: im.uri ?? null, bufferView: im.bufferView ?? null })),
  nodes, meshes,
};
writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ output, bytes: report.bytes, sha256: report.sha256, nodes: report.nodeCount, meshes: report.meshCount, vertices: report.vertexCount, triangles: report.triangleCount, materials: report.materialCount, textures: report.textureCount, images: report.imageCount, extensions: report.extensionsUsed }));
