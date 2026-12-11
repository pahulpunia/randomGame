// three.js r187 plus a few common addons, as one classic script that sets window.THREE
import * as THREE_NS from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
globalThis.THREE = Object.assign({}, THREE_NS, { GLTFLoader, OrbitControls, PointerLockControls, BufferGeometryUtils });
