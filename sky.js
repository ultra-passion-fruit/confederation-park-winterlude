import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

let sky, sun;

export function createSky(scene, renderer) {
				// Add Sky
				sky = new Sky();
				sky.scale.setScalar( 450000 );
				scene.add( sky );

				sun = new THREE.Vector3();

				const effectController = {
					turbidity: 5.3,
					rayleigh: 2.045,
					mieCoefficient: 0.009,
					mieDirectionalG: 0.7,
					elevation: 52.7,
					azimuth: 180,
					exposure: renderer.toneMappingExposure,
					cloudCoverage: 0.36,
					cloudDensity: 0.47,
					cloudElevation: 1
				};

                const uniforms = sky.material.uniforms;
				uniforms[ 'turbidity' ].value = effectController.turbidity;
				uniforms[ 'rayleigh' ].value = effectController.rayleigh;
				uniforms[ 'mieCoefficient' ].value = effectController.mieCoefficient;
				uniforms[ 'mieDirectionalG' ].value = effectController.mieDirectionalG;
				uniforms[ 'cloudCoverage' ].value = effectController.cloudCoverage;
				uniforms[ 'cloudDensity' ].value = effectController.cloudDensity;
				uniforms[ 'cloudElevation' ].value = effectController.cloudElevation;
				const phi = THREE.MathUtils.degToRad( 90 - effectController.elevation );
				const theta = THREE.MathUtils.degToRad( effectController.azimuth );
				sun.setFromSphericalCoords( 1, phi, theta );
				uniforms[ 'sunPosition' ].value.copy( sun );
				renderer.toneMappingExposure = effectController.exposure;


				function guiChanged() {

					const uniforms = sky.material.uniforms;
					uniforms[ 'turbidity' ].value = effectController.turbidity;
					uniforms[ 'rayleigh' ].value = effectController.rayleigh;
					uniforms[ 'mieCoefficient' ].value = effectController.mieCoefficient;
					uniforms[ 'mieDirectionalG' ].value = effectController.mieDirectionalG;
					uniforms[ 'cloudCoverage' ].value = effectController.cloudCoverage;
					uniforms[ 'cloudDensity' ].value = effectController.cloudDensity;
					uniforms[ 'cloudElevation' ].value = effectController.cloudElevation;

					const phi = THREE.MathUtils.degToRad( 90 - effectController.elevation );
					const theta = THREE.MathUtils.degToRad( effectController.azimuth );

					sun.setFromSphericalCoords( 1, phi, theta );

					uniforms[ 'sunPosition' ].value.copy( sun );

					renderer.toneMappingExposure = effectController.exposure;

				
				

			}
			const gui = new GUI();
			gui.add( effectController, 'turbidity', 0.0, 20.0, 0.1 ).onChange( guiChanged );
			gui.add( effectController, 'rayleigh', 0.0, 4, 0.001 ).onChange( guiChanged );
			gui.add( effectController, 'mieCoefficient', 0.0, 0.1, 0.001 ).onChange( guiChanged );
			gui.add( effectController, 'mieDirectionalG', 0.0, 1, 0.001 ).onChange( guiChanged );
			gui.add( effectController, 'elevation', 0, 90, 0.1 ).onChange( guiChanged );
			gui.add( effectController, 'azimuth', - 180, 180, 0.1 ).onChange( guiChanged );
			gui.add( effectController, 'exposure', 0, 1, 0.0001 ).onChange( guiChanged );
			const folderClouds = gui.addFolder( 'Clouds' );
			folderClouds.add( effectController, 'cloudCoverage', 0, 1, 0.01 ).name( 'coverage' ).onChange( guiChanged );
			folderClouds.add( effectController, 'cloudDensity', 0, 1, 0.01 ).name( 'density' ).onChange( guiChanged );
			folderClouds.add( effectController, 'cloudElevation', 0, 1, 0.01 ).name( 'elevation' ).onChange( guiChanged );
			guiChanged();
		}

// OLD Sky/cloud functionality - do not delete some will be repurposed.
// TODO: ensure the god rays follow the new sun/sky obj.
export function addGodRays(composer, camera, sunMesh){
    const godRaysEffect = new GodRaysEffect(camera, sunMesh, {
        resolutionScale: 0.5,
        density: 0.96,
        decay: 0.92,
        weight: 0.3,
        exposure: 0.6,
        samples: 200,
        clampMax: 1.0
    });
    const effectPass = new EffectPass(camera, godRaysEffect);
    composer.addPass(effectPass);
}

export function createSun(x,y,z){
    const sunGeo = new THREE.SphereGeometry(10, 32, 32);
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xffd700 }); // Sharp yellow
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    // set it high noon ish
    sunMesh.position.set(100, 50, 0);
    return sunMesh
}

export function createCloud() {
        const group = new THREE.Group();
        const cloudMat = new THREE.MeshLambertMaterial({ 
            color: 0xffffff,
            transparent: true,
            opacity: 0.8,       
            depthWrite: true, 
            flatShading: true 
        });

        // Create a cluster of 3-5 spheres
        const numSpheres = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < numSpheres; i++) {
            const sphereGeo = new THREE.SphereGeometry(Math.random() * 2 + 5, 8, 8);
            const mesh = new THREE.Mesh(sphereGeo, cloudMat);
            
            // Offset each sphere to make it look "fluffy"
            mesh.position.set(i * 7, Math.random() * 5, Math.random() * 5);
            group.add(mesh);
        }
        return group;
}

export function createClouds(scene){ 
    for (let i = 0; i < 30; i++) {
        const cloud = createCloud();
        cloud.scale.set(2, 2, 2);
        cloud.position.set(
            Math.random() * 400 - 200, // Spread across X
            40 + Math.random() * 10,  // Keep them high in the sky
            Math.random() * 400 - 200  // Spread across Z
        );
        scene.add(cloud);
    }
}