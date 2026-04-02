import * as THREE from 'three';

export function createCityline(scene) {
    const loader = new THREE.TextureLoader();
    
    // Use a silhouette texture with transparency
    const cityTexture = loader.load('/textures/skyline.png');
    cityTexture.wrapS = THREE.RepeatWrapping; // Allows it to loop around the circle
    cityTexture.repeat.set(4, 1); // Repeats the city 4 times around the ring

    const cityMaterial = new THREE.MeshBasicMaterial({
        map: cityTexture,
        transparent: true,
        side: THREE.DoubleSide, // Visible from the INSIDE of the cylinder
        fog: true,
        color: 0x050510 // Dark blue tint for night/evening
    });

    // Create a giant cylinder
    // Radius: 500, Height: 100
    const cityGeom = new THREE.CylinderGeometry(500, 500, 120, 64, 1, true);
    const cityMesh = new THREE.Mesh(cityGeom, cityMaterial);
    
    cityMesh.position.y = 40; // Adjust so the bottom is below the snow
    scene.add(cityMesh);
}
