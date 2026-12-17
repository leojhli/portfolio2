import * as THREE from "three"
import type { Contact } from "./cloisterCourse"

// A few broken paving lines give the stride a scale against the black floor.
// The joints stay fixed to the drawing, even during the overhead pullback.
export function createCloisterChalk(scene: THREE.Scene, events: Contact[], runner: THREE.Group) {
  const clock = { value: 0 }, intensity = { value: 1 }
  const supports = ["ball_l", "ball_r"].map(name => runner.getObjectByName(name)!)
  const contact = { value: supports.map(() => new THREE.Vector3()) }
  const paving = new THREE.ShaderMaterial({
    uniforms: { intensity, contact },
    depthWrite: false, transparent: true,
    vertexShader: `
      varying vec3 stone;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        stone = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec3 stone;
      uniform vec3 contact[2];
      uniform float intensity;
      float noise(vec2 p) {
        vec3 a = fract(p.xyx * vec3(.1031,.103,.0973));
        a += dot(a, a.yzx + 33.33);
        return fract((a.x + a.y) * a.z);
      }
      void main() {
        float falloff = 1. - smoothstep(4., 12., distance(cameraPosition, stone));
        vec2 slab = stone.xz * vec2(.86, 1.42);
        vec2 footprint = max(fwidth(slab), vec2(.002));
        slab.x += mod(floor(slab.y), 2.) * .5;
        vec2 edge = abs(fract(slab + .5) - .5);
        vec2 line = (1. - smoothstep(vec2(0.), footprint, edge))
          * (1. - smoothstep(vec2(.04), vec2(.16), footprint));
        float stroke = max(line.y, line.x * smoothstep(.12,.85,noise(floor(slab))));
        for (int i = 0; i < 2; ++i) {
          vec3 diff = stone - contact[i];
          diff.y *= 1.6;
          stroke *= smoothstep(.055, .32, length(diff));
        }
        gl_FragColor = vec4(vec3(.018), stroke * falloff * intensity);
        #include <colorspace_fragment>
      }`,
  })
  // The coping and bench have their own inked edges. Leave their tops black.
  const plane = new THREE.PlaneGeometry(30, 26)
  const floor = new THREE.Mesh(plane, paving)
  floor.position.set(0, .004, 2)
  floor.rotation.x = -Math.PI / 2
  floor.renderOrder = -2
  const group = new THREE.Group()
  group.name = "Paving and chalk dust"
  group.add(floor)

  // One draw for the grit kicked off by every foot and palm. Evaluate its
  // trajectory analytically so replay, frame rate and chapter seeks agree.
  const positions: number[] = [], velocities: number[] = [], times: number[] = []
  let seed = 37
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (const { time, origin, strength } of events) {
    for (let i = 0; i < 58 * strength; i++) {
      const theta = 2 * Math.PI * random()
      const speed = (.3 + 2.4 * random()) * Math.sqrt(strength)
      positions.push(origin.x + (random() - .5) * .24, origin.y + .02, origin.z + (random() - .5) * .24)
      velocities.push(speed * Math.cos(theta), (.38 + 2.45 * random()) * Math.sqrt(strength), speed * Math.sin(theta))
      times.push(time + .028 * random(), .90 + random() * 1.9)
    }
  }
  const grains = new THREE.BufferGeometry()
  grains.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  grains.setAttribute("velocity", new THREE.Float32BufferAttribute(velocities, 3))
  grains.setAttribute("birth", new THREE.Float32BufferAttribute(times, 2))
  const chalk = new THREE.ShaderMaterial({
    uniforms: { clock, intensity, height: { value: 720 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float clock, height;
      attribute vec2 birth;
      attribute vec3 velocity;
      varying float pressure;
      void main() {
        float t = clock - birth.x;
        float rise = t * (velocity.y - 4.905 * t);
        if (t < 0. || rise < 0.) {
          gl_Position = vec4(2., 2., 2., 1.);
          gl_PointSize = 1.;
          pressure = 0.;
          return;
        }
        vec3 p = position + velocity * t;
        p.y = position.y + rise;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        gl_PointSize = clamp(birth.y * height / (260. * gl_Position.w), 1., 5.);
        pressure = 1. - smoothstep(.03, .52, t);
      }`,
    fragmentShader: `
      varying float pressure;
      uniform float intensity;
      void main() {
        float soft = 1. - smoothstep(.14, .5, length(gl_PointCoord - .5));
        gl_FragColor = vec4(vec3(.73), pressure * soft * intensity);
        #include <colorspace_fragment>
      }`,
  })
  const dust = new THREE.Points(grains, chalk)
  dust.renderOrder = 2
  group.add(dust)
  scene.add(group)
  return {
    sample(time: number, aerial: number, height: number) {
      clock.value = time
      if (aerial < .32) supports.forEach((joint, i) => joint.getWorldPosition(contact.value[i]))
      intensity.value = 1 - THREE.MathUtils.smoothstep(aerial, 0, .32)
      group.visible = intensity.value > 0
      chalk.uniforms.height.value = height
    },
    dispose() {
      group.removeFromParent()
      grains.dispose()
      chalk.dispose()
      plane.dispose()
      paving.dispose()
    },
  }
}
