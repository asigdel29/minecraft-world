// A camera-centred dome with a pixel sun, moon, stars and a high flat cloud deck.
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { BackSide, Vector3 } from "three";

const skyVertex = `
  varying vec3 ray;
  void main() {
    ray = position;
    vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
    gl_Position = clip.xyww;
  }
`;

const skyFragment = `
  varying vec3 ray;
  uniform vec3 horizon;
  uniform vec3 sun;
  uniform float day;
  uniform float clock;
  float hash(vec2 cell) {
    vec3 h = fract(cell.xyx * vec3(.1031, .11369, .13787));
    h += dot(h, h.yzx + 19.19);
    return fract((h.x + h.y) * h.z);
  }
  float cloud(vec2 p) {
    vec2 pixel = floor(p);
    return hash(floor(pixel / vec2(9., 4.))) * .62
      + hash(floor((pixel + 1.) / vec2(5., 3.))) * .28 + hash(pixel) * .1;
  }
  void main() {
    vec3 r = normalize(ray);
    vec3 zenith = mix(vec3(.095,.07,.26), vec3(.24,.53,1.), day);
    vec3 sky = mix(horizon, zenith, smoothstep(-.04,.8,r.y));
    vec2 stars = r.xz / (abs(r.y) + .3) * 180.;
    if (hash(floor(stars)) > .993) sky += (1. - day) * smoothstep(0.,.4,r.y);
    vec3 body = sun.y < 0. ? -sun : sun;
    vec3 light = day > .5 ? vec3(1.,.96,.68) : vec3(.79,.94,1.);
    vec3 delta = r - body;
    sky += light * .34 * exp(-6. * length(delta));
    if (max(max(abs(delta.x), abs(delta.y)), abs(delta.z)) < .068) sky = light;
    if (r.y > .01 && cameraPosition.y < 108.) {
      vec2 p = (cameraPosition.xz + r.xz * ((108. - cameraPosition.y) / r.y)) / 5.;
      p.x += clock * .25;
      float d = cloud(p);
      if (d > .665) {
        vec3 top = mix(vec3(.36,.32,.61), vec3(1.,.99,.99), day);
        vec3 shade = mix(vec3(.26,.24,.47), vec3(.87,.84,1.), day);
        sky = mix(sky, cloud(p + vec2(0.,1.)) > .665 ? top : shade, .89 * smoothstep(.04,.24,r.y));
      }
    }
    gl_FragColor = vec4(sky, 1.);
  }
`;

/** Twenty minutes per day. A single daylight value also colours the voxel faces. */
export default function Sky({ game }) {
  const uniforms = useMemo(() => ({
    horizon: { value: game.horizon }, sun: { value: new Vector3() },
    day: { value: 1 }, clock: { value: 0 },
  }), [game]);
  useFrame((state, dt) => {
    game.time = (game.time + dt / 1200) % 1;
    const angle = game.time * Math.PI * 2;
    const elevation = Math.sin(angle);
    game.day = Math.min(1, Math.max(0, elevation * 3 + 0.52));
    const dusk = Math.max(0, 1 - Math.abs(elevation) * 4);
    game.horizon.set(0.21 + game.day * 0.58 + dusk * 0.23,
      0.19 + game.day * 0.74 - dusk * 0.21, 0.45 + game.day * 0.55 - dusk * 0.11);
    uniforms.sun.value.set(Math.cos(angle) * 0.64, elevation, -Math.cos(angle)).normalize();
    uniforms.day.value = game.day;
    uniforms.clock.value = game.reducedMotion ? 0 : state.clock.elapsedTime;
  }, -2);
  return (
    <mesh frustumCulled={false} renderOrder={-1000}>
      <sphereGeometry args={[1, 24, 16]} />
      <shaderMaterial uniforms={uniforms} vertexShader={skyVertex} fragmentShader={skyFragment}
        side={BackSide} depthTest={false} depthWrite={false} />
    </mesh>
  );
}
