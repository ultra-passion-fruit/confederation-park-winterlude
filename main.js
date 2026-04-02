import * as THREE from 'three';

import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer, RenderPass, GodRaysEffect, EffectPass } from 'postprocessing';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { createSky } from './sky';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { FlyControls } from 'three/examples/jsm/Addons.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mod } from 'three/tsl';
import RAPIER from '@dimforge/rapier3d-compat'

import { Skater } from './character.js';
import { IceSculptures } from './statues.js';
import { createCityline } from './cityscape.js';

let camera, scene, renderer, controls, lines, composer;
export let particles = new Map();

export let timer;

let skaterPlayer;

// rapier physic initialization
await RAPIER.init();
const gravity = new RAPIER.Vector3(0.0, -9.81, 0.0);
const world = new RAPIER.World(gravity);
const dynamicBodies = [];

await init();

async function init() {
    timer = new THREE.Timer();
    camera = new THREE.PerspectiveCamera( 60, window.innerWidth / window.innerHeight, 0.1, 40);
    
    camera.position.z = 5;
    camera.position.x = -10;
    camera.position.y = 5;
    
    // scene
    
    scene = new THREE.Scene();
    
    // Set the background color to white
    scene.background = new THREE.Color(0xADD8E6);
    const axesHelper = new THREE.AxesHelper( 10 ); // Creates axes of size 5
    scene.add (axesHelper)

    const ambientLight = new THREE.AmbientLight( 0xffffff, 0.5);
    scene.add(ambientLight);
    
    const pointLight = new THREE.PointLight( 0xffffff, 1 );
    camera.add( pointLight );
    scene.add( camera );

    // Objects

    // Add a bright DirectionalLight from the same spot
    const sunLight = new THREE.DirectionalLight(0xffffff, 10);
    sunLight.position.set(100, 1000, 0);
    scene.add(sunLight);


    // Ice Rink Object

    // snow ground geometry
    const discGeometry = new RoundedBoxGeometry(10, 0.5, 10, 6, 5)
    // ice texture s
    const iceTexture = await loadTexture('IceTexture.png');
    const newIce = new THREE.MeshStandardMaterial({
        map: iceTexture,
        color: 0x99ddff, // Light blue for the rink
        transparent: true,
        opacity: 0.8,
        roughness: 0.1,
        depthWrite: false // THIS TO PREVENT Z-FIGHT WITH REFLECTOR!!! >:(
    });

    // ice rink
    createIceRink(scene, newIce);

    // add trees:
    const tree8Lod = new THREE.LOD();
    const otherTree8Lod = new THREE.LOD();
    const tree14Lod = new THREE.LOD();
    const otherTree14Lod = new THREE.LOD();
    const tree8 = await loadFBX("source\\tree_8_high.fbx", "tree_8_");
    const tree14 = await loadFBX("source\\tree_14_high.fbx", "tree_14_");
    const tree8Low = await loadFBX("source\\tree_8_low.fbx", "tree_8_");
    const tree14Low = await loadFBX("source\\tree_14_low.fbx", "tree_14_");
    tree8.scale.set(0.1,0.1,0.1);
    tree14.scale.set(0.1,0.1,0.1);
    tree8Low.scale.set(0.1, 0.1, 0.1);
    tree14Low.scale.set(0.1, 0.1, 0.1);
    tree14Lod.position.x = -18;
    tree14Lod.position.z = 18;
    otherTree14Lod.position.x = 18;
    otherTree14Lod.position.z = -18;
    tree8Lod.position.x = -18;
    tree8Lod.position.z = -18;
    otherTree8Lod.position.x = 18;
    otherTree8Lod.position.z = 18;

    const other_tree_8 = tree8.clone();
    const other_tree_14 = tree14.clone();
    const otherTree8Low = tree8Low.clone();
    const otherTree14Low = tree14Low.clone();

    tree8Lod.addLevel(new THREE.Object3D, 250);
    tree8Lod.addLevel(tree8Low, 35);
    tree8Lod.addLevel(tree8, 0);
    otherTree8Lod.addLevel(new THREE.Object3D, 250);
    otherTree8Lod.addLevel(otherTree8Low, 35);
    otherTree8Lod.addLevel(other_tree_8, 0);
    tree14Lod.addLevel(new THREE.Object3D, 250);
    tree14Lod.addLevel(tree14Low, 35);
    tree14Lod.addLevel(tree14, 0);
    otherTree14Lod.addLevel(new THREE.Object3D, 250);
    otherTree14Lod.addLevel(otherTree14Low, 35);
    otherTree14Lod.addLevel(other_tree_14, 0);

    scene.add(tree8Lod);
    scene.add(tree14Lod);
    scene.add(otherTree8Lod);
    scene.add(otherTree14Lod);

    // snow
    const snowMaterial = new THREE.MeshPhongMaterial({
        color: 0xffffff,       // Pure white base
        specular: 0x333333,    // Low-intensity grey highlights
        shininess: 5,          // Very low shine for a "powdery" feel
        flatShading: false     // Keeps the surface smooth
    });

    // mesh for ground
    const ground = new THREE.Mesh(discGeometry, snowMaterial);
    let groundScale = 150;
    ground.scale.x *= groundScale;
    ground.scale.z *= groundScale;
    ground.position.y = -0.01;

    // physic collider for ground
    const floorBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0,-0.2, 0))
    const floorShape = RAPIER.ColliderDesc.cuboid(50, 0.5, 50)
    world.createCollider(floorShape, floorBody)

    // adding ground to scene
    scene.add(ground);
    
    // places to drop snowballs from
    const spawnPoints = [
        { x: 0, z: 0 },    // 1. Center / Origin (Fountain)
        { x: -10, z: -10 }, // 2. Corner (Bench 1)
        { x: 10, z: 10 },   // 3. Corner (Bench 2)
        { x: -10, z: 10 },  // 4. Corner (Bench 3)
        { x: 10, z: -10 },   // 5. Corner (Bench 4)
        { x: 4, z: 3.2} // antler guy
    ];

    // snowball settings params
    const cubesPerPoint = 30;
    const cubeSize = 0.3;
    const scatterRange = 2.0;

    // snowball spawner
    spawnPoints.forEach((point) => {
        for (let i = 0; i < cubesPerPoint; i++) {
            // geometry and material
            // const geometry = new THREE.BoxGeometry(cubeSize * 2, cubeSize * 2, cubeSize * 2);
            let size = 0.1 + cubeSize*Math.random();
            const geometry = new THREE.SphereGeometry(size);
            // random shade of white/grey
            const material = new THREE.MeshStandardMaterial({ 
                color: new THREE.Color(`hsl(0, ${Math.random()}, ${Math.random()})`) 
            });
            const cubeMesh = new THREE.Mesh(geometry, material);
            scene.add(cubeMesh);

            // scatter balls around scene
            // Add a random offset between -scatterRange and +scatterRange
            const offsetX = (Math.random() - 0.5) * scatterRange;
            const offsetZ = (Math.random() - 0.5) * scatterRange;
            
            // Stack them slightly on Y so they don't spawn inside each other
            const initialY = 0.5 + (i * 0.5); 

            // rigibody for snowball
            const rbDesc = RAPIER.RigidBodyDesc.dynamic()
                .setTranslation(point.x + offsetX, initialY, point.z + offsetZ)
                .setCanSleep(false);
            const cubeBody = world.createRigidBody(rbDesc);

            // collider
            const cubeShape = RAPIER.ColliderDesc.ball(size)
                .setMass(0.1)
                .setRestitution(1.1);
            
            // add to phycsi world
            world.createCollider(cubeShape, cubeBody);

            // adding to dynamic bodies array
            dynamicBodies.push([cubeMesh, cubeBody]);
            
        }
    });

    // Fountain rim
    const fountainRimMesh = createFountainRing(3.5, 0.5, 0.64);
    const fountainMesh = await loadFBX("source\\Fountain.fbx", "Fountain_DefaultMaterial_");
    // making index for fountain mesh
    fountainMesh.scale.set(0.01, 0.01, 0.01);
    fountainMesh.children[0].geometry = BufferGeometryUtils.mergeVertices(fountainMesh.children[0].geometry);
    fountainMesh.position.y = 0.25
    fountainMesh.updateMatrixWorld();
    fountainRimMesh.updateMatrixWorld();
    console.log(fountainMesh);
    scene.add(fountainMesh)
    scene.add(fountainRimMesh);

    // Fountain Collider
    const fountainBody = world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed()
        .setTranslation(
            fountainMesh.position.x, fountainMesh.position.y , fountainMesh.position.z)
        .setRotation({ w: 0.7071068, x: -0.7071068, y: 0, z: 0 })
    );
    const fountainVertices = new Float32Array(fountainMesh.children[0].geometry.attributes.position.array)
    let fountainIndices = new Uint32Array((fountainMesh.children[0].geometry.index).array)
    const fountainShape = (RAPIER.ColliderDesc.trimesh(fountainVertices, fountainIndices))
      .setMass(1)
      .setRestitution(0.5)
    world.createCollider(fountainShape, fountainBody)

    // Fountain Rim Collider
    const fountainRimBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed()
        .setTranslation(fountainRimMesh.position.x, fountainRimMesh.position.y, fountainRimMesh.position.z))
    const fountainRimVertices = new Float32Array(fountainRimMesh.geometry.attributes.position.array)
    let fountainRimIndices = new Uint32Array((fountainRimMesh.geometry.index).array)
    const fountainRimShape = (RAPIER.ColliderDesc.trimesh(fountainRimVertices, fountainRimIndices))
      .setMass(1)
      .setRestitution(0.5)
    world.createCollider(fountainRimShape, fountainRimBody)

     // benches
    await deployBenches(scene);

    // Line Matieral helper to see colliders
    const material = new THREE.LineBasicMaterial({ color: 0xffffff, vertexColors: true });
    const geometry = new THREE.BufferGeometry();
    lines = new THREE.LineSegments(geometry, material);
    scene.add(lines);

	// snowflake particles
    const textureLoader = new THREE.TextureLoader();
    const snowtex = textureLoader.load('textures/snowflake.svg');
	const snowflakeMaterial = new THREE.ShaderMaterial({
        uniforms:
        {
            uStartTime: {value: 0},
            uTime: {value: 0},
            uPixelRatio: {value: window.devicePixelRatio},
            uSize: {value: 45},
            uRadius: {value: 50},
            uTexture: {value: snowtex},
        },
        vertexShader: `
        uniform float uStartTime;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uSize;
        uniform float uRadius;

        void main() {
            vec4 modelPosition = modelMatrix * vec4(position, 1.0);
            modelPosition.x = mod(modelPosition.x + (cos((uTime + modelPosition.z ) * 0.5)) * uRadius, 100.0) - 50.0;
            modelPosition.y = mod(modelPosition.y - uTime * 100.0, 20.0) - 1.0;
            modelPosition.z = mod(modelPosition.z + (sin((uTime + modelPosition.x ) * 0.5)) * uRadius, 100.0) - 50.0;

            vec4 viewPosition = viewMatrix * modelPosition;
            vec4 projectionPosition = projectionMatrix * viewPosition;

            gl_Position = projectionPosition ;
            gl_PointSize = uSize * uPixelRatio * (-1.0 / viewPosition.z);
        }
        `,
        fragmentShader: `
        uniform sampler2D uTexture;

        void main() {
            float distanceToCenter = distance(gl_PointCoord, vec2(0.5));
            //float strength = 0.5 / distanceToCenter - 1.0;
            float strength = 1.0;
            vec4 texture = texture2D(uTexture, gl_PointCoord);
            gl_FragColor = texture;
            //gl_FragColor = vec4 (1.0, 1.0, 1.0, strength);
        }
        `,
        transparent: true,
        depthWrite: false
    });

    // ------------ Ice Sculptures ------------
    const sculptures = new IceSculptures(scene, scene.background);
    const sculptureHeight = 0.3;
    

    const angel = await sculptures.loadSculpture('/models/source/stone_angel.gltf', 'gltf', [10, sculptureHeight, 0], 0.05, world);
    angel.updateMatrixWorld(true);

    const griffin = await sculptures.loadSculpture('/models/source/griffin.obj', 'obj', [-10, sculptureHeight, 0], 0.03, world);
    griffin.updateMatrixWorld(true);


    const deer = await sculptures.loadSculpture('/models/source/deer.gltf', 'gltf', [2, sculptureHeight, 10], 1.0, world);
    deer.updateMatrixWorld(true);


    const sled = await sculptures.loadSculpture('/models/source/sled.gltf', 'gltf', [-2, sculptureHeight, 12], 0.05, world);
    sled.updateMatrixWorld(true);


    const tree = await sculptures.loadSculpture('/models/source/tree.gltf', 'gltf', [-2, sculptureHeight, -10], 0.01, world, '/models/source/tree_lowpoly.glb');
    tree.updateMatrixWorld(true);


    // -----------------------------------------

    const snowflakeGeometry = new THREE.BufferGeometry();
    let n = 50000;
    const snowflakePosition = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
        snowflakePosition[i * 3] = Math.random() * 100 - 20;
        snowflakePosition[i * 3 + 1] = Math.random() * 100 - 20;
        snowflakePosition[i * 3 + 2] = Math.random() * 100 - 20;
    }
    snowflakeGeometry.setAttribute("position", new THREE.BufferAttribute(snowflakePosition, 3));
    const snowflakes = new THREE.Points(snowflakeGeometry, snowflakeMaterial);
    scene.add(snowflakes);
    particles.set(particles.size, {mat: snowflakeMaterial, geo: snowflakeGeometry});

    // renderer stuff
    renderer = new THREE.WebGLRenderer( { antialias: true } );
    renderer.setPixelRatio( window.devicePixelRatio );
    renderer.setSize( window.innerWidth, window.innerHeight );
    renderer.setAnimationLoop( animate );
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 0.1918;
    document.body.appendChild( renderer.domElement );
    
    createSky(scene, renderer);
    // Take over the render using the composer for other effects
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    //addGodRays(composer, camera, sunMesh)

    // -------------- Fog --------------
    scene.fog = new THREE.Fog(0xADD8E6, 100, 600);

    // -------------- Cityscape --------------
    createCityline(scene);

    // 1. Create a Generator that can "capture" the sky
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();

    // 2. Capture the current sky state into a texture
    const skyEnv = pmremGenerator.fromScene(scene).texture;

    // 3. Tell the scene (and the sculptures) to use this as the reflection source
    scene.environment = skyEnv;

    // 4. Update sculptures to use this new texture
    sculptures.envMap = skyEnv;

    console.log(scene.environment);


    // Orbit Controls:
    controls = new OrbitControls( camera, renderer.domElement );
    controls.enableDamping = true;
    controls.minDistance = -100;
    controls.maxDistance = 1000;
    
    // ------ Load Antler Guy ------
    skaterPlayer = new Skater(scene);
    await skaterPlayer.init();

    // antler guy physics
    let antlerModel = skaterPlayer.model
    // 1. Create a Capsule (Height 1.0, Radius 0.5 for example)
    const characterShape = RAPIER.ColliderDesc.capsule(0.5, 0.5)
        .setMass(5);

    // 2. Create the Dynamic Body
    const characterBody = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(6, 2, 0)
            .lockRotations()
    );

    // setting object rigid body
    skaterPlayer.rigidBody = characterBody;
    world.createCollider(characterShape, characterBody);

    // Arch
    const archGeometry = new THREE.TorusGeometry(16, Math.PI, 12, 38, Math.PI)
    const shinyRubber = new THREE.MeshStandardMaterial({
        color: 0x4b66ab,      // Deep red rubber
        roughness: 0.2,       // Low roughness = glossy reflections
        metalness: 0.0,       // Keep at 0 to avoid looking like metal
        clearcoat: 0.5,       // Optional: adds a secondary "wax" layer
        clearcoatRoughness: 0.1
    });
    const archMesh = new THREE.Mesh(archGeometry, shinyRubber)
    archMesh.position.set(0,0,0)
    scene.add(archMesh)

    const archBody = world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed()
        .setTranslation(0, 0 , 0)
    );
    const archVertices = new Float32Array(archMesh.geometry.attributes.position.array)
    const archIndices = new Float32Array((archMesh.geometry.index).array)
    const archShape = (RAPIER.ColliderDesc.trimesh(archVertices, archIndices))
      .setMass(1)
      .setRestitution(0.5)
    world.createCollider(archShape, archBody)


    /// Map Boundary

    const boundaryBody = world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed()
        .setTranslation(
            0, 0 , 0)
        .setRotation({ w: 0.7071068, x: -0.7071068, y: 0, z: 0 })
    );
    const boundaryGeometry = new THREE.TorusGeometry(18, 1.3, 3, 18, 6.28)
    const boundaryMesh = new THREE.Mesh(boundaryGeometry, new THREE.MeshBasicMaterial())
    boundaryMesh.position.set(0,0,0)

    const boundaryVertices = new Float32Array(boundaryMesh.geometry.attributes.position.array)
    const boundaryIndices = new Float32Array((boundaryMesh.geometry.index).array)
    const boundaryShape = (RAPIER.ColliderDesc.trimesh(boundaryVertices, boundaryIndices))
      .setMass(1)
      .setRestitution(0.5)
    world.createCollider(boundaryShape, boundaryBody)

    window.skaterPlayer = skaterPlayer;
    window.addEventListener( 'resize', onWindowResize );   
}

// Very possible this can return multiple meshes,
// Try accessing obj.children[i] to get the mesh you want, or treat it as a group
async function loadObj(modelName, material){
    const objLoader = new OBJLoader();
    let objMaterial = false;
    if (material instanceof THREE.Material) {
        // check for three material
        objMaterial = material;
    }
    else if (typeof material === 'string') {
        // try to load mat file
        const mtlLoader = new MTLLoader();
	    mtlLoader.setPath('/models/');          
	    mtlLoader.setResourcePath('/models/'); 
	    const materials = await mtlLoader.loadAsync(material);
        materials.preload();
        objLoader.setMaterials(materials);
    }

    objLoader.setPath('/models/');
    const mesh_group = await objLoader.loadAsync(modelName);
    if (objMaterial) {
        mesh_group.traverse((child) => {
            if (child.isMesh) {
                child.material = objMaterial;
            }
        });
    }
    return mesh_group
}

// crappy function to load FBX files with their compatible texture (if they exist..)
async function loadFBX(modelName, texturePrefix){
    const fbx_loader = new FBXLoader();
    fbx_loader.setPath('/models/');
    const obj = await fbx_loader.loadAsync(modelName);
    if(texturePrefix){
        const new_material = new THREE.MeshStandardMaterial();
        const textureMapping = {
            'BaseColor': 'map',
            'Normal': 'normalMap',
            'Roughness': 'roughnessMap',
            'Metallic': 'metalnessMap',
            'Ambient_occlusion': 'aoMap'
        };
        
        const tex_loader = new THREE.TextureLoader();
        tex_loader.setPath("/textures/")
        
        // create and assign textures to the material
        for (const type of Object.keys(textureMapping)) {
            const threeProperty = textureMapping[type]
            const tex_name = `${texturePrefix}${type}.png`
            let texture = null;
            try{
                texture = await tex_loader.loadAsync(tex_name);
                // assigns the SRGB colour space by default
                if (threeProperty === 'map') texture.colorSpace = THREE.SRGBColorSpace;
                new_material[threeProperty] = texture;
            }
            catch (error){
                console.log(`Tex file missing, error: ${error}, ${type}`)
            }
        }
        obj.traverse((child) => {if (child.isMesh) {
            child.material = new_material;
        }})
    }

    return obj
}

async function deployBenches(scene) {
    const benchModel = await loadFBX("source\\bench.fbx", "bench_");
    const benchLowPolyModel = await loadFBX("source\\bench_lowpoly.fbx", "bench_");
    
    // Define the positions and Y-rotations (facing inward)
    const configs = [
        { x: -10, z: -10, rotY: Math.PI / 4 },    // 45 deg
        { x: 10,  z: 10,  rotY: -3 * Math.PI / 4 }, // -135 deg
        { x: -10, z: 10,  rotY: 3 * Math.PI / 4 },  // 135 deg
        { x: 10,  z: -10, rotY: -Math.PI / 4 }    // -45 deg
    ];

    configs.forEach((config) => {
        const bench = benchModel.clone();
        const benchLowPoly = benchLowPolyModel.clone();
        
        // setting scale for bench
        bench.scale.set(0.015, 0.015, 0.015);
        benchLowPoly.scale.set(0.015, 0.015, 0.015);

        // rotation in quartenion units
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, config.rotY, 0));
        
        // update matrix world to reset transmformations
        bench.updateMatrixWorld(true);
        benchLowPoly.updateMatrixWorld(true);

        // get mesh
        const mesh = bench.children[0];
        // We clone geometry so each bench instance has its own unique physical shape
        let tempGeo = mesh.geometry.clone();
        
        // Merge vertices for better physics stability
        tempGeo = BufferGeometryUtils.mergeVertices(tempGeo);
        
        // BAKE the scale and rotation into the vertex coordinates
        // This makes the physics collider match the visual mesh perfectly
        tempGeo.applyMatrix4(mesh.matrixWorld);

        // Since we baked the position/rotation into the vertices via matrixWorld,
        // we can set the body position to 0,0,0 and rotation to identity (null).
        const rbDesc = RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(config.x, 1.0, config.z)
            .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
            .setCanSleep(false);
        // const rbDesc = RAPIER.RigidBodyDesc.fixed()
        const benchBody = world.createRigidBody(rbDesc);

        // create Collider from the "Baked" geometry
        const vertices = new Float32Array(tempGeo.attributes.position.array);
        const indices = new Uint32Array(tempGeo.index.array);
        
        const benchShape = RAPIER.ColliderDesc.trimesh(vertices, indices)
            .setMass(5)
            .setRestitution(0.1);

        world.createCollider(benchShape, benchBody);
        
        const lod = new THREE.LOD();
        lod.addLevel(new THREE.Object3D(), 250);
        lod.addLevel(benchLowPoly, 30);
        lod.addLevel(bench, 0);
        lod.position.set(config.x, 0, config.z);

        dynamicBodies.push([lod, benchBody])

        scene.add(lod);
    });
}

async function loadTexture(textureName){
    const tex_loader = new THREE.TextureLoader();
    tex_loader.setPath("/textures/")
    const texture = await tex_loader.loadAsync(textureName);
    return texture;
}

function createFountainRing(radius, width, height) {
   const lathe_points = [];

   // points
   lathe_points.push(new THREE.Vector2(radius, 0)) // inner bottom
   lathe_points.push(new THREE.Vector2(radius + width, 0)) // outer 
   lathe_points.push(new THREE.Vector2(radius + width, height))
   lathe_points.push(new THREE.Vector2(radius, height))
   lathe_points.push(new THREE.Vector2(radius, 0))

   const lathe = new THREE.LatheGeometry(lathe_points, 32);

   const fountain_wall_material = new THREE.MeshLambertMaterial(
                                        {
                                            color: 0x797d7b,
                                            transparent: false,
                                            opacity: 1,       
                                            depthWrite: true, 
                                            reflectivity: 0.1, 
                                        }
                                    );
    const mesh = new THREE.Mesh(lathe, fountain_wall_material);
    return mesh;
}

function createIceRink(scene, iceMat) {
    const radius = 18;
    const pathHalfWidth = 10;
    const pathLength = 150;

    const intersectAngle = Math.asin(pathHalfWidth / radius);
    const intersectX = radius * Math.cos(intersectAngle);

    const rinkShape = new THREE.Shape();
    rinkShape.moveTo(intersectX, -pathHalfWidth);

    // create perimeter shape
    rinkShape.lineTo(intersectX + pathLength, -pathHalfWidth); 
    rinkShape.lineTo(intersectX + pathLength, pathHalfWidth);  
    rinkShape.lineTo(intersectX, pathHalfWidth);               
    rinkShape.absarc(0, 0, radius, intersectAngle, Math.PI / 2 - intersectAngle, false);
    rinkShape.lineTo(pathHalfWidth, intersectX + pathLength);  
    rinkShape.lineTo(-pathHalfWidth, intersectX + pathLength); 
    rinkShape.lineTo(-pathHalfWidth, intersectX);              
    rinkShape.absarc(0, 0, radius, Math.PI / 2 + intersectAngle, Math.PI - intersectAngle, false);
    rinkShape.lineTo(-intersectX - pathLength, pathHalfWidth);  
    rinkShape.lineTo(-intersectX - pathLength, -pathHalfWidth); 
    rinkShape.lineTo(-intersectX, -pathHalfWidth);              
    rinkShape.absarc(0, 0, radius, Math.PI + intersectAngle, Math.PI * 1.5 - intersectAngle, false);
    rinkShape.lineTo(-pathHalfWidth, -intersectX - pathLength); 
    rinkShape.lineTo(pathHalfWidth, -intersectX - pathLength);  
    rinkShape.lineTo(pathHalfWidth, -intersectX);               
    rinkShape.absarc(0, 0, radius, Math.PI * 1.5 + intersectAngle, Math.PI * 2 - intersectAngle, false);

    const extrudeSettings = {
        depth: 0.5,
        bevelEnabled: false,
        curveSegments: 128
    };

    const rinkGeometry = new THREE.ExtrudeGeometry(rinkShape, extrudeSettings);
    rinkGeometry.translate(0, 0, -0.25);

    // ice rink textures and uvs
    const uvAttribute = rinkGeometry.attributes.uv;
    const posAttribute = rinkGeometry.attributes.position;
    
    // tex scaling was broken before
    const textureScale = 0.05; 

    for (let i = 0; i < uvAttribute.count; i++) {   
        const x = posAttribute.getX(i);
        const y = posAttribute.getY(i);
        
        // uniform planar mapping :P
        uvAttribute.setXY(i, x * textureScale, y * textureScale);
    }
    uvAttribute.needsUpdate = true;

    // set some repeat settings
    if (iceMat.map) {
        iceMat.map.wrapS = THREE.RepeatWrapping;
        iceMat.map.wrapT = THREE.RepeatWrapping;
    }

    const iceRink = new THREE.Mesh(rinkGeometry, iceMat);
    iceRink.rotateX(-Math.PI / 2);
    iceRink.position.y = 0;
    scene.add(iceRink);

    // reflector
    const mirrorGeometry = new THREE.ShapeGeometry(rinkShape, 128);
    const reflector = new Reflector(mirrorGeometry, {
        clipBias: 0.003,
        textureWidth: window.innerWidth * window.devicePixelRatio,
        textureHeight: window.innerHeight * window.devicePixelRatio,
        color: 0x8899aa
    });
    reflector.rotateX(-Math.PI / 2);
    reflector.position.y = 0.245; 
    scene.add(reflector);
}
        
function onWindowResize() {
            
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize( window.innerWidth, window.innerHeight );

}

function animate() {
    timer.update();
    const delta = timer.getDelta();
    controls.update(delta);
    
    const time = Date.now() * 0.001;
    const elapsed = timer.getElapsed();
    //snowflakeMaterial.uniforms.uTime.value = elapsed * 0.001;
    //snowflakes.geometry.verticesNeedUpdate = true;
    for (const p of particles.values()) {
        const mat = p.mat, geo = p.geo;
        mat.uniforms.uTime.value = (elapsed - mat.uniforms.uStartTime.value) * 0.001;
        geo.verticesNeedUpdate = true;
    }

    // ------- Skater Antler Guy -------
    if (skaterPlayer) {
        skaterPlayer.update(delta);

        if (skaterPlayer.rigidBody) {
            const antlerTranslation = skaterPlayer.rigidBody.translation();
            const antlerRotation = skaterPlayer.rigidBody.rotation();
    
            // Apply physics position to antel mesh
            skaterPlayer.model.position.set(antlerTranslation.x, antlerTranslation.y-1, antlerTranslation.z);
            // Apply physics rotation to atnelrmesh
            skaterPlayer.model.quaternion.set(antlerRotation.x, antlerRotation.y, antlerRotation.z, antlerRotation.w);

            const cameraOffset = new THREE.Vector3(0, 2.5, 5); // 2.5 units up, 5 units back
            const lookAtOffset = new THREE.Vector3(0, 1.5, 0); // Look at the character's shoulders/head

            // 3rd PERSON CAMERA LOGIC
            // Create a copy of the offset and rotate it by the character's rotation
            const currentOffset = cameraOffset.clone().applyQuaternion(
                new THREE.Quaternion(antlerRotation.x, -antlerRotation.y, antlerRotation.z, antlerRotation.w)
            );

            // Set camera position relative to character
            camera.position.set(
                antlerTranslation.x + currentOffset.x,
                antlerTranslation.y + currentOffset.y,
                antlerTranslation.z - currentOffset.z
            );

            // Make the camera look at the character's upper body
            const targetLookAt = new THREE.Vector3(
                antlerTranslation.x + lookAtOffset.x,
                antlerTranslation.y + lookAtOffset.y,
                antlerTranslation.z + lookAtOffset.z
            );
            camera.lookAt(targetLookAt);
        }
    }

    // Gravity and physics animation loop
    world.timestep = Math.min(delta, 0.1)
    world.step()

    for (let i = 0, n = dynamicBodies.length; i < n; i++) {
        dynamicBodies[i][0].position.copy(dynamicBodies[i][1].translation())
        dynamicBodies[i][0].quaternion.copy(dynamicBodies[i][1].rotation())
    }

    composer.render();

}
