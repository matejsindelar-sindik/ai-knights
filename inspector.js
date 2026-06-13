const fs = require('fs');

const filename = process.argv[2];
const buffer = fs.readFileSync(filename);

// GLB Header
const magic = buffer.readUInt32LE(0);
if (magic !== 0x46546C67) {
    console.error('Not a valid GLB file');
    process.exit(1);
}

const version = buffer.readUInt32LE(4);
const length = buffer.readUInt32LE(8);

// Chunk 0 (JSON)
const chunkLength = buffer.readUInt32LE(12);
const chunkType = buffer.readUInt32LE(16);

if (chunkType !== 0x4E4F534A) {
    console.error('First chunk is not JSON');
    process.exit(1);
}

const jsonBuffer = buffer.subarray(20, 20 + chunkLength);
const jsonString = jsonBuffer.toString('utf8');
const gltf = JSON.parse(jsonString);

console.log('--- Nodes ---');
if (gltf.nodes) {
    gltf.nodes.forEach((node, i) => {
        console.log(`Node ${i}: ${node.name || 'unnamed'} (children: ${node.children ? node.children.join(', ') : 'none'})`);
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

