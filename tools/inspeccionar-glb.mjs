// Inspector de .glb: imprime mallas, materiales y tamaño (bounding box) de un
// modelo. Uso interno (no se publica). Ayuda a decidir como integrar cada asset.
//   node tools/inspeccionar-glb.mjs assets/edificios/building-a.glb
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const ruta = process.argv[2];
if (!ruta) { console.error('Falta la ruta del .glb'); process.exit(1); }

// GLTFLoader espera un ArrayBuffer; leemos el archivo del disco.
const buf = readFileSync(ruta);
const arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

const loader = new GLTFLoader();
loader.parse(arrayBuffer, '', (gltf) => {
  const root = gltf.scene;
  let mallas = 0, triangulos = 0;
  const materiales = new Set();

  root.traverse(o => {
    if (o.isMesh) {
      mallas++;
      const g = o.geometry;
      const idx = g.index ? g.index.count : g.attributes.position.count;
      triangulos += idx / 3;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => materiales.add(`${o.name || '(sin nombre)'} :: material="${m.name || '(sin nombre)'}" color=#${m.color ? m.color.getHexString() : '??'}`));
    }
  });

  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3(); box.getSize(size);

  console.log('ARCHIVO:', ruta);
  console.log('  mallas:', mallas, ' triangulos aprox:', Math.round(triangulos));
  console.log('  tamano (x,y,z) en unidades del modelo:',
    size.x.toFixed(2), size.y.toFixed(2), size.z.toFixed(2));
  console.log('  materiales / mallas:');
  materiales.forEach(m => console.log('    -', m));
}, (err) => {
  console.error('Error al parsear:', err);
});
