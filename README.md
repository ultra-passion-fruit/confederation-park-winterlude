## Running instructions

First run in the terminal window:

`npm install`

This will install the dependencies found in `package.json` (mainly, vite and three.s). 

*Note: when you push changes back, **DO NOT** push the /nodes_modules back into the repository. We do not need the physical pakages on the remote. They should only be installed on your local machine.*

Then, to start up the page, run:

`npx vite`

This will execute the vite package and start a webserver at `https://localhost:5173/` typically, with the `index.html` file. As such, do not change the name of the file else it will not run.

That's it.

## Concept: "The Midnight Skate at Confederation Park"

The scene will center on a stylized version of Confederation Park. It will feature an ice-skating path, illuminated ice sculptures, and a "Winterlude Mascot" (the Ice Hog) that the user can control.

### Key Objects & Features

* **The Ice Rink:** A central plane with a custom **Ice Shader** (fragment shader) that uses **Perlin Noise** to create "skate marks" and procedural bumps.
* **Ice Sculptures:** Translucent meshes (e.g., a beaver or a maple leaf) using **Cube Mapping** for realistic internal reflections.
* **Environment:** A Skybox (Cube Map) of the Ottawa skyline at night (Parliament Hill, Château Laurier).
* **Particle System:** A continuous "soft snow" effect and "ice spray" particles that trigger when the character moves or stops.
* **Interactive Mascot:** A glTF model of an "Ice Hog" with skeletal animations (Idle, Skate, Wave).

---

## Task Breakdown (4 Members)

Edit your GitHub username into the Member column.

| Member | Role | Primary Tasks |
| --- | --- | --- |
| **CLFrod** | **Lead Graphics & Shaders** | Implement custom GLSL shaders for ice (noise-based), Cube/Sphere mapping for reflections, and procedural mesh refinement for the snow mounds. |
| **ultra-passion-fruit** | **Physics & Interaction** | Integrate **Rapier** or **Ammo.js**. Handle character movement logic (Player Control), camera frustum culling, and Level-of-Detail (LOD) for distant trees. |
| **vinfea** | **Technical Artist** | Create/Load skeletal animations (Blender to glTF). Set up lighting (PointLights for sculptures, Ambient for night) and noise-generated textures. |
| **D** | **Systems & Optimization** | Build the Particle System (snow/skate spray). Implement Mouse Controls (Orbit/First-person). Manage the overall scene graph and asset loading. |

---

## 20-Day Production Timeline

These tasks are only preliminary. Please add more tasks as you go. 

### Phase 1: Foundation (Days 1–5)

- [x] Project setup (Vite/Three.js), basic scene layout, and camera controls.
- [x] Integrate Physics Engine (Rapier). Create a basic "player" capsule that moves on a plane.
- [x] Implement basic lighting (PointLights) and a static Skybox (Cube Mapping).
- [x] Implement basic materials for objects.

### Phase 2: Core Graphics & Particles (Days 6–10)

- [x] **Member A** develops the Fragment Shader for the ice (Perlin Noise bump mapping).
- [x] **Member C** imports the rigged character model and sets up the `AnimationMixer`.
- [x] **Member B** integrates physics and proper movement into character motion.
- [x] **Member D** creates the Particle System for falling snow and "ice spray" physics.

### Phase 3: Advanced Features (Days 11–15)

- [x] Implement **Cube Mapping** on the ice sculptures for dynamic reflections.
- [x] Procedurally generate "broken ice" chunks using **Mesh Manipulation** techniques.
- [x] Set up **LOD (Level of Detail)** for the forest/background objects and **Frustum Culling** for performance.

### Phase 4: Polish & Optimization (Days 16–20)

- [x] Refine player controls (smooth skating physics) and camera transitions.
- [x] Finalize textures (noise-based snow textures) and post-processing (Bloom for the sculptures).
- [x] Bug fixing, cross-browser testing, and performance profiling.
- [x] Final build and documentation.
