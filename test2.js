import RAPIER from '@dimforge/rapier3d-compat';

async function run() {
    await RAPIER.init();
    const gravity = { x: 0.0, y: -9.81, z: 0.0 };
    const world = new RAPIER.World(gravity);

    const swordHalfExtents = { x: 0.05, y: 1.2 / 2, z: 0.1 };
    const swordBodyDesc = RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 2, 2);
    const swordBody = world.createRigidBody(swordBodyDesc);
    const SWORD_GROUP = 0x00020000 | 0xFFFE; 
    try {
        const swordColliderDesc = RAPIER.ColliderDesc.cuboid(swordHalfExtents.x, swordHalfExtents.y, swordHalfExtents.z).setMass(3).setCollisionGroups(SWORD_GROUP);
        world.createCollider(swordColliderDesc, swordBody);
        
        // Sphere joint
        const handTargetBodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 2, 2);
        const handTargetBody = world.createRigidBody(handTargetBodyDesc);
        const jointData = RAPIER.JointData.spherical(
            { x: 0.0, y: 0.0, z: 0.0 }, // Target center
            { x: 0.0, y: -swordHalfExtents.y, z: 0.0 } // Sword bottom (handle)
        );
        world.createImpulseJoint(jointData, handTargetBody, swordBody, true);
        
        world.step();
        console.log("Sword collider created and stepped");
    } catch (e) {
        console.error("Sword Error:", e);
    }
}
run();
