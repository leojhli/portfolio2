import * as THREE from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { readBytes } from "./fetchProgress"
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js"

export const CLOISTER_BYTES = 6_337_620

/** The original licensed Grease Pencil drawing, kept as authored stroke geometry. */
export async function loadCloisterEnvironment(
  parent: THREE.Object3D,
  signal?: AbortSignal,
  onProgress?: (fraction: number) => void,
) {
  const response = await fetch("/models/cloister/cloister.glb", { signal })
  if (!response.ok) throw new Error("The cloister could not be loaded.")
  const bytes = await readBytes(response, CLOISTER_BYTES, onProgress)
  signal?.throwIfAborted()
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes, "")
  const root = gltf.scene
  root.name = "Santes Creus / drawing by Giravolt and Rubén González Candial"
  let disposed = false
  const dispose = () => {
    if (disposed) return
    disposed = true
    root.removeFromParent()
    const geometry = new Set<THREE.BufferGeometry>(),
      materials = new Set<THREE.Material>(),
      textures = new Set<THREE.Texture>()
    root.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return
      geometry.add(mesh.geometry)
      for (const material of Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]) {
        materials.add(material)
        for (const value of Object.values(material))
          if (value instanceof THREE.Texture) textures.add(value)
      }
    })
    textures.forEach((texture) => texture.dispose())
    materials.forEach((material) => material.dispose())
    geometry.forEach((g) => g.dispose())
    root.clear()
  }
  if (signal?.aborted) {
    dispose()
    signal.throwIfAborted()
  }
  const focus = { value: 3 }
  const aerial = { value: 0 }
  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = mesh.receiveShadow = false
    for (const mat of Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material]) {
      const material = mat as THREE.MeshBasicMaterial
      material.color.set("#b8b8b8")
      material.toneMapped = false
      material.fog = true
      // A drawn line has physical width. Very close to the lens, one stroke
      // can cover most of the screen, so let nearby ink dissolve out of focus.
      material.transparent = true
      material.depthWrite = false
      material.onBeforeCompile = (shader) => {
        shader.uniforms.subjectDepth = focus
        shader.uniforms.aerial = aerial
        const varyings = "varying vec3 viewPoint;\n"
        shader.vertexShader = varyings + shader.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
           viewPoint = mvPosition.xyz;`,
        )
        shader.fragmentShader = varyings + `
          uniform float subjectDepth;
          uniform float aerial;
        ` + shader.fragmentShader.replace(
          "#include <alphatest_fragment>",
          `
          float depth = max(.01, -viewPoint.z);
          // The hedge passes close to the lens. Clear a tall aperture
          // through its strokes, including the outstretched boot, while
          // retaining the fast parallax at the sides of the frame.
          float ahead = 1.0 - smoothstep(subjectDepth, subjectDepth + .56, depth);
          vec2 sight = viewPoint.xy / depth;
          float aperture = 1.0 - smoothstep(.31, .64, length(sight * vec2(1., .58)));
          float centre = 1.0 - smoothstep(.14, .48, length(sight));
          float separation = 1.0 - mix(.50 * centre, aperture, ahead);
          float fade = smoothstep(.85, 2.35, depth) * separation;
          diffuseColor.a *= mix(fade, 1.0, aerial);
          // Fade distant strokes with depth. Keep the stone unlit and
          // the ink neutral as the camera travels through the arcade.
          float chalk = mix(.64, .21, smoothstep(3., 24., depth));
          diffuseColor.rgb *= mix(chalk, 1., aerial);
          #include <alphatest_fragment>`,
        )
      }
      material.customProgramCacheKey = () => "cloister-ink-near-fade"
    }
  })
  parent.add(root)
  root.updateMatrixWorld(true)
  const bounds = new THREE.Box3().setFromObject(root)
  return {
    root, bounds, dispose,
    setFocus(distance: number, progress: number) {
      focus.value = distance
      aerial.value = THREE.MathUtils.smoothstep(progress, 0, .65)
    },
  }
}
