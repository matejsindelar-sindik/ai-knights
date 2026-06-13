import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import fs from 'fs';
import { JSDOM } from 'jsdom';

// Setup basic global environment for Three.js GLTFLoader
const dom = new JSDOM();
global.window = dom.window;
global.document = dom.window.document;
global.self = global.window;

// Read GLB file
const glbData = fs.readFileSync('c:\\Matěj_soubory\\práce\\prace_2026\\AI_Knights\\public\\Knight_model.glb');
const arrayBuffer = glbData.buffer.slice(glbData.byteOffset, glbData.byteOffset + glbData.byteLength);

const loader = new GLTFLoader();
loader.parse(arrayBuffer, '', (gltf) => {
    let skinnedMesh = null;
    gltf.scene.traverse(c => {
        if (c.isSkinnedMesh) skinnedMesh = c;
    });

    if (skinnedMesh) {
        skinnedMesh.skeleton.bones.forEach(b => {
             const wPos = new THREE.Vector3();
             b.getWorldPosition(wPos);
             console.log(`${b.name}: ${wPos.x.toFixed(3)}, ${wPos.y.toFixed(3)}, ${wPos.z.toFixed(3)}`);
        });
    } else {
        console.log("No skinned mesh found.");
    }
}, (err) => {
    console.error(err);
});
