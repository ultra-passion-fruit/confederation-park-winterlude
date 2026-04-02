import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

import { particles, timer } from './main.js';

export class Skater {
    constructor(scene) {
        this.scene = scene;
        this.loader = new FBXLoader();
        this.mixer = null;
        this.model = null;
        this.rigidBody = null;

        // --- Animation State ---
        this.actions = {};
        this.activeAction = null;

        // --- Skating Physics Properties ---
        this.acceleration = 15.0; 
        this.maxSpeed = 12.0;     
        this.drag = 0.98;         
        this.turnSpeed = 2.5;
        this.sprayCooldown = 0;
        
        this.keys = { w: false, a: false, s: false, d: false };

        window.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();
            if (this.keys.hasOwnProperty(key)) this.keys[key] = true;
        });
        window.addEventListener('keyup', (e) => {
            const key = e.key.toLowerCase();
            if (this.keys.hasOwnProperty(key)) this.keys[key] = false;
        });
    }

    async init() {
        try {
            // 1. Load the Master Model (With Skin + Skating Animation)
            const masterData = await this.loader.loadAsync('/models/source/antler_guy.fbx');
            this.model = masterData;
            this.model.scale.set(0.01, 0.01, 0.01);

            this.model.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });

            // 2. Setup Mixer and Load Idle Animation (Without Skin)
            this.mixer = new THREE.AnimationMixer(this.model);
            const idleData = await this.loader.loadAsync('/models/source/antler_guy_idle.fbx');

            // 3. Store Actions
            this.actions['skate'] = this.mixer.clipAction(masterData.animations[0]);
            this.actions['idle'] = this.mixer.clipAction(idleData.animations[0]);

            // 4. Set Initial State
            this.activeAction = this.actions['idle'];
            this.activeAction.play();

            this.scene.add(this.model);
        } catch (error) {
            console.error("FBX Load Error:", error);
        }
    }

    // Helper to blend between animations smoothly
    fadeToAction(name, duration = 0.5) {
        const nextAction = this.actions[name];
        if (nextAction && nextAction !== this.activeAction) {
            const previousAction = this.activeAction;
            this.activeAction = nextAction;

            previousAction.fadeOut(duration);
            this.activeAction
                .reset()
                .setEffectiveTimeScale(1)
                .setEffectiveWeight(1)
                .fadeIn(duration)
                .play();
        }
    }

    update(delta) {
        if (this.mixer) this.mixer.update(delta);

        let horizontalSpeed = 0;
        let forwardVec = new THREE.Vector3(0, 0, 1);

        if (this.rigidBody && this.model) {
            let velocity = this.rigidBody.linvel();
            
            let moveInput = 0;
            if (this.keys.w) moveInput += 1;
            if (this.keys.s) moveInput -= 1;

            let turnInput = 0;
            if (this.keys.a) turnInput += 1;
            if (this.keys.d) turnInput -= 1;

            // Handle Rotation
            this.rigidBody.setAngvel({ x: 0, y: turnInput * this.turnSpeed, z: 0 }, true);

            // Calculate Forward Vector
            forwardVec.applyQuaternion(this.model.quaternion);

            // Apply Skating Logic
            if (moveInput !== 0) {
                velocity.x += forwardVec.x * this.acceleration * moveInput * delta;
                velocity.z += forwardVec.z * this.acceleration * moveInput * delta;
            } else {
                velocity.x *= this.drag;
                velocity.z *= this.drag;
            }

            horizontalSpeed = Math.sqrt(velocity.x ** 2 + velocity.z ** 2);
            if (horizontalSpeed > this.maxSpeed) {
                const ratio = this.maxSpeed / horizontalSpeed;
                velocity.x *= ratio;
                velocity.z *= ratio;
            }

            this.rigidBody.setLinvel(velocity, true);

            // Animation Control
            if (horizontalSpeed > 0.5) {
                this.fadeToAction('skate');
                this.actions['skate'].setEffectiveTimeScale(horizontalSpeed / 5);
            } else {
                this.fadeToAction('idle');
                if (horizontalSpeed < 0.1) {
                    velocity.x = 0;
                    velocity.z = 0;
                }
            }

            // Sync Mesh to Physics
            const translation = this.rigidBody.translation();
            const rotation = this.rigidBody.rotation();
            this.model.position.set(translation.x, translation.y - 1, translation.z);
            this.model.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);

            // --- ICE SPRAY LOGIC ---
            this.sprayCooldown -= delta;

            const isPushing = (this.keys.w || this.keys.s) && horizontalSpeed < this.maxSpeed;
            const isTurning = (this.keys.a || this.keys.d) && horizontalSpeed > 3.0;

            if ((isPushing || isTurning) && this.sprayCooldown <= 0) {
                const transform = new THREE.Matrix4();
                
                // Position at feet
                const sprayPos = this.model.position.clone().add(new THREE.Vector3(0, 0, -0.5).applyQuaternion(this.model.quaternion));
                transform.makeTranslation(sprayPos.x, 0.3, sprayPos.z);
                transform.scale(new THREE.Vector3(0.5, 0.2, 0.5));

                const sprayVel = new THREE.Vector3(
                    -forwardVec.x * 20, 
                    Math.random() * 40 + 80, 
                    -forwardVec.z * 20
                );

                createIceParticles(transform, sprayVel, 40, 5000, this.scene, null);
                this.sprayCooldown = 0.15; 
            }
        }
    }
}

/*
    Spawns ice particles in a location. this is a 1 unit^3 cube centered at (0, 0, 0) by default
    transformation: takes in a THREE.Matrix4, used to scale, rotate, and translate the spawn location
    velocity: takes in velocity as a THREE.Vector3
    count: number of ice particles to spawn
    time: the amount of time the particles should exist for in ms
*/
async function createIceParticles(transformation, velocity, count, time, scene, renderer) {
    const iceParticleMaterial = new THREE.ShaderMaterial({
        uniforms:
        {
            uStartTime: {value: timer.getElapsed()},
            uTime: {value: 0},
            uPixelRatio: {value: window.devicePixelRatio},
            uSize: {value: 25},
            uRadius: {value: 50},
            uGravity: {value: 24},
            uVelocity: {value: velocity},
        },
        vertexShader: `
        uniform float uTime;
        uniform float uStartTime;
        uniform float uPixelRatio;
        uniform float uSize;
        uniform float uRadius;
        uniform float uGravity;
        uniform vec3 uVelocity;

        void main() {
            vec4 modelPosition = modelMatrix * vec4(position, 1.0);
            modelPosition.x = modelPosition.x + uVelocity.x * uTime;
            modelPosition.y = modelPosition.y + uVelocity.y * uTime - uGravity * uGravity / 2.0 * uTime;
            modelPosition.z = modelPosition.z + uVelocity.z * uTime;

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
            float strength = 1.0;
            vec4 texture = texture2D(uTexture, gl_PointCoord);
            gl_FragColor = vec4 (0.85, 0.85, 1.0, strength);
        }
        `,
        transparent: true,
        depthWrite: false
    });

    const iceParticleGeometry = new THREE.BufferGeometry();
    const iceParticlePosition = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        iceParticlePosition[i * 3] = Math.random() - 0.5;
        iceParticlePosition[i * 3 + 1] = Math.random() - 0.5;
        iceParticlePosition[i * 3 + 2] = Math.random() - 0.5;
    }
    iceParticleGeometry.setAttribute("position", new THREE.BufferAttribute(iceParticlePosition, 3));
    iceParticleGeometry.applyMatrix4(transformation);
    const iceParticles = new THREE.Points(iceParticleGeometry, iceParticleMaterial);
    scene.add(iceParticles);
    const n = particles.size;
    particles.set(n, {mat: iceParticleMaterial, geo: iceParticleGeometry});
    await new Promise(r => setTimeout(r, time));
    particles.delete(n);
    scene.remove(iceParticles);
}