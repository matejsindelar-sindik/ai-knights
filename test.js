import RAPIER from '@dimforge/rapier3d-compat';

async function run() {
    await RAPIER.init();
    const gravity = { x: 0.0, y: -9.81, z: 0.0 };
    const world = new RAPIER.World(gravity);

    const playerBodyDesc = RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 5, 0).lockRotations();
    const playerBody = world.createRigidBody(playerBodyDesc);
    const PLAYER_GROUP = 0x00010000 | 0xFFFD;
    try {
        const playerColliderDesc = RAPIER.ColliderDesc.capsule(0.6, 0.4).setFriction(0.0).setMass(70).setCollisionGroups(PLAYER_GROUP);
        world.createCollider(playerColliderDesc, playerBody);
        console.log("Player collider created");
    } catch (e) {
        console.error("Player Error:", e);
    }
}
run();
