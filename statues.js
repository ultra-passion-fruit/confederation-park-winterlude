import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import RAPIER from '@dimforge/rapier3d-compat'

export class IceSculptures {
    constructor(scene, envMap) {
        this.scene = scene;
        this.envMap = envMap;
        this.gltfLoader = new GLTFLoader();
        this.objLoader = new OBJLoader();

        if (this.envMap) {
            this.envMap.mapping = THREE.CubeReflectionMapping; 
        }

        this.iceMaterial = new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            metalness: 0,
            roughness: 0.2,
            transmission: 0.6,
            ior: 1.45,
            thickness: 2.0,
            specularIntensity: 2,
            envMap: this.envMap,
            envMapIntensity: 2.5,
            transparent: true,
            opacity: 0.9
        });
    }

    async loadSculpture(path, type, position, scale = 1, world, lowPoly = null) {
        let object;
        let lowres;
        const lod = new THREE.LOD();

        if (type === 'glb' || type === 'gltf') {
            const gltf = await this.gltfLoader.loadAsync(path);
            object = gltf.scene;
            if (lowPoly) {
                const gltf2 = await this.gltfLoader.loadAsync(lowPoly);
                lowres = gltf2.scene;
            }
        } else {
            object = await this.objLoader.loadAsync(path);
            if (lowPoly) {
                lowres = await this.objLoader.loadAsync(lowPoly);
            }
        }

        lod.position.set(...position);
        object.scale.set(scale, scale, scale);
        lod.addLevel(new THREE.Object3D(), 250);
        if (lowPoly) {
            lowres.traverse((child) => {
                if (child.isMesh) {
                    child.material = this.iceMaterial;
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });
            lowres.scale.set(scale, scale, scale);
            lod.addLevel(lowres, 35);
        }
        lod.addLevel(object, 0);
        this.scene.add(lod);

        object.position.set(...position);
        object.scale.set(scale, scale, scale);

        object.traverse((child) => {
            if (child.isMesh) {
                child.material = this.iceMaterial;
                child.castShadow = true;
                child.receiveShadow = true;
            
                // Update matrices so Three.js knows where the vertices are in the world
                object.updateMatrixWorld(true);
        
                // Clone geometry so each object instance has its own unique physical shape
                let tempGeo = child.geometry
                
                // Merge vertices for better physics stability
                tempGeo = BufferGeometryUtils.mergeVertices(tempGeo);
                
                // BAKE the scale and rotation into the vertex coordinates
                // Makes the physics collider match the visual mesh
                tempGeo.applyMatrix4(child.matrixWorld);
        
                // Create Rapier Body 
                // Since we baked the position/rotation into the vertices via matrixWorld,
                // we can set the body position to 0,0,0 and rotation to identity (null).
                // const rbDesc = RAPIER.RigidBodyDesc.dynamic()
                    // .setTranslation(config.x, 1.0, config.z)
                    // .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
                    // .setCanSleep(false);
                const rbDesc = RAPIER.RigidBodyDesc.fixed()
                const objectBody = world.createRigidBody(rbDesc);
        
                // Create Collider from the "Baked" geometry
                const vertices = new Float32Array(tempGeo.attributes.position.array);
                const indices = new Uint32Array(tempGeo.index.array);
                
                const objectShape = RAPIER.ColliderDesc.trimesh(vertices, indices)
                    .setMass(5)
                    .setRestitution(0.1);
        
                world.createCollider(objectShape, objectBody);

            }
        });

        this.scene.add(object);

        // Add a small PointLight at the base
        const iceGlow = new THREE.PointLight(0x00ffff, 10, 5);
        iceGlow.position.set(position[0], position[1] + 0.5, position[2]);
        this.scene.add(iceGlow);

        return object;
    }
}