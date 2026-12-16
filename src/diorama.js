// Dioramas (round 13): each model sits over its film as a small version of its own scene, on a
// disc of its own floor that fades out, with a fine ring marking the edge of that little world.
// The stage's canvas is transparent (src/rig.js); scenes call these when ctx.diorama is set.
import { Mesh, RingGeometry, MeshBasicMaterial, DoubleSide, Vector2 } from 'three';

// Fade a floor material out by distance from the scene's centre (world units), from r0 to r1.
export function fadeFloor(material, r0, r1) {
  material.transparent = true;
  const fade = { value: new Vector2(r0, r1) };
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (sh, r) => {
    prev?.call(material, sh, r);
    sh.uniforms.uFloorFade = fade;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFloorXZ;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFloorXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFloorXZ;\nuniform vec2 uFloorFade;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= 1.0 - smoothstep(uFloorFade.x, uFloorFade.y, length(vFloorXZ));');
  };
  material.customProgramCacheKey = () => 'floor-fade';
  material.needsUpdate = true;
  return fade;
}

// The outline: a thin ring on the ground at radius r, faint white.
export function ring(r, { y = 0.002, width = 0.012, opacity = 0.32 } = {}) {
  const m = new Mesh(
    new RingGeometry(r * (1 - width), r, 160, 1),
    new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false, side: DoubleSide, toneMapped: false, fog: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.renderOrder = 5;
  return m;
}
