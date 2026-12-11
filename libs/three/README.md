# three.js r187

[three.js](https://threejs.org) (MIT licence, see `LICENSE`), shared by every project in this repo. It's a straight copy of the `three@0.187.0` npm package's `build/` and `examples/jsm/` folders, plus one extra file made from them.

| File | What it is |
| --- | --- |
| `build/three.module.js`, `build/three.core.js` | three.js itself, as ES modules (`import * as THREE from ...`). |
| `examples/jsm/` | The official addons: loaders (GLTF, OBJ, FBX...), controls (orbit, first person, pointer lock...), post-processing, geometries, helpers. Tutorials call this folder `three/addons/`. |
| `three.global.min.js` | three.js plus `GLTFLoader`, `OrbitControls`, `PointerLockControls` and `BufferGeometryUtils` in one minified classic script that sets `window.THREE`. Grinwell's builds this into its single HTML file. |
| `global-entry.js` | The source of `three.global.min.js`. |

## Using it in a project

With ES modules (the usual way; the page has to be served, e.g. GitHub Pages or a local server, not opened as a file). Adjust the paths to where your page sits:

```html
<script type="importmap">
{ "imports": {
    "three": "../libs/three/build/three.module.js",
    "three/addons/": "../libs/three/examples/jsm/"
} }
</script>
<script type="module">
  import * as THREE from 'three';
  import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(innerWidth, innerHeight);
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(2, 2, 3);
  new OrbitControls(camera, renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2));
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: 0x44aa88 })));
  renderer.setAnimationLoop(() => renderer.render(scene, camera));
</script>
```

Without modules (also works from a file opened straight off disk): `<script src="../libs/three/three.global.min.js"></script>`, then use `THREE.Scene`, `THREE.GLTFLoader` and so on.

## Updating

```
npm pack three@<version>            # in any scratch folder; unpack it
# copy package/build/three.module.js, three.core.js, package/examples/jsm and LICENSE over these
npx esbuild global-entry.js --bundle --minify --format=iife --legal-comments=eof --target=es2020 --outfile=three.global.min.js
```

(`global-entry.js` imports `three` and `three/addons/...`, so run esbuild where the `three` package is installed.)
