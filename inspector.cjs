const fs = require('fs');

const filename = process.argv[2];
const buffer = fs.readFileSync(filename);

const magic = buffer.readUInt32LE(0);
if (magic !== 0x46546C67) {
    console.error('Not a valid GLB file');
    process.exit(1);
}

const chunkLength = buffer.readUInt32LE(12);
const jsonBuffer = buffer.subarray(20, 20 + chunkLength);
const jsonString = jsonBuffer.toString('utf8');
const gltf = JSON.parse(jsonString);

console.log('--- Nodes ---');
if (gltf.nodes) {
    gltf.nodes.forEach((node, i) => {
        console.log(`Node ${i}: ${node.name || 'unnamed'} (children: ${node.children ? node.children.join(', ') : 'none'})`);
        if (node.mesh !== undefined) console.log(`  -> Mesh: ${node.mesh}`);
        if (node.skin !== undefined) console.log(`  -> Skin: ${node.skin}`);
    });
}

console.log('--- Animations ---');
if (gltf.animations) {
    gltf.animations.forEach((anim, i) => {
        console.log(`Animation ${i}: ${anim.name || 'unnamed'} with ${anim.channels ? anim.channels.length : 0} channels`);
    });
} else {
    console.log('No animations found.');
}

console.log('--- Skins ---');
if (gltf.skins) {
    gltf.skins.forEach((skin, i) => {
        console.log(`Skin ${i}: ${skin.name || 'unnamed'} with ${skin.joints ? skin.joints.length : 0} joints`);
    });
} else {
    console.log('No skins/armatures found.');
}

console.log('--- Meshes ---');
if (gltf.meshes) {
    gltf.meshes.forEach((mesh, i) => {
        console.log(`Mesh ${i}: ${mesh.name || 'unnamed'}`);
    });
} else {
    console.log('No meshes found.');
}
