// The film on a backdrop behind the model. The backdrop is fixed in the world, square to the
// stage's camera and some distance behind the model, sized so that it fills a given part of the
// screen (`rect`, fractions of the viewport: left, top, right, bottom). The model stands in front
// of it and hides part of it; smoke and light sit in front of it. The film is cropped to fill the
// backdrop. Two ways in:
//  video  a muted loop we host, drawn as a soft-edged plane in the scene;
//  vimeo  a Vimeo background player behind a transparent canvas. A matching plane cuts a soft hole
//         in the canvas, and the player is warped (CSS matrix3d) onto that plane.
// A "Watch the film" chip rides on the backdrop's lower-left corner and the backdrop is a click
// target; both carry the viewer into the full film (site.js opens the theatre).
import {
  Mesh, PlaneGeometry, ShaderMaterial, VideoTexture, TextureLoader, SRGBColorSpace, Vector3, Vector4,
  MathUtils, CustomBlending, AddEquation, ZeroFactor, OneMinusSrcAlphaFactor, LinearFilter
} from 'three';

const VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const EDGE = /* glsl */`
  uniform float uFeather, uAspect, uOpacity;
  varying vec2 vUv;
  float edge() {
    vec2 q = min(vUv, 1.0 - vUv);
    return smoothstep(0.0, uFeather / uAspect, q.x) * smoothstep(0.0, uFeather, q.y);
  }`;

export class FilmPreview {
  constructor(ctx, world, cfg) {
    this.ctx = ctx; this.cfg = cfg; this.world = world;
    this.filmAspect = cfg.aspect || 16 / 9;
    this.opacity = 0; this.loaded = false; this.playing = false;
    const pin = ctx.root.querySelector('.stage-pin');
    const media = ctx.root.querySelector('.stage-media') || pin;   // the scene's box (capped at 16:9)
    const uniforms = {
      uFeather: { value: cfg.feather ?? 0.06 }, uAspect: { value: 1 }, uOpacity: { value: 0 },
      uCrop: { value: new Vector4(1, 1, 0, 0) }
    };
    this.uniforms = uniforms;

    if (cfg.vimeo) {
      // Player behind the canvas: a box with the backdrop's proportions, the player covering it.
      this.frame = document.createElement('div');
      this.frame.className = 'preview-frame';
      this.frame.setAttribute('aria-hidden', 'true');
      this.frame.innerHTML = `<iframe src="https://player.vimeo.com/video/${cfg.vimeo}?background=1&autoplay=1&muted=1&loop=1&dnt=1" tabindex="-1" title="" allow="autoplay"></iframe>`;
      if (cfg.tint) this.frame.style.filter = cfg.tint;
      media.prepend(this.frame);
      this.iframe = this.frame.querySelector('iframe');
      // Open the hole only once the player says it is ready, so a blocked or failed player never
      // shows as a blank panel.
      this.onMessage = e => {
        if (e.origin !== 'https://player.vimeo.com' || e.source !== this.iframe.contentWindow) return;
        let d = e.data; try { if (typeof d === 'string') d = JSON.parse(d); } catch (err) { return; }
        if (d && (d.event === 'ready' || d.event === 'play' || d.event === 'playProgress')) { this.loaded = true; ctx.requestRender(); }
      };
      addEventListener('message', this.onMessage);
      this.iframe.addEventListener('load', () => {
        this.iframe.contentWindow.postMessage(JSON.stringify({ method: 'addEventListener', value: 'play' }), 'https://player.vimeo.com');
      });
      this.material = new ShaderMaterial({
        uniforms, vertexShader: VERT,
        fragmentShader: EDGE + `void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, edge() * uOpacity); }`,
        transparent: true, depthWrite: false,
        blending: CustomBlending, blendEquation: AddEquation,
        blendSrc: ZeroFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor
      });
    } else {
      uniforms.map = { value: null };
      uniforms.uGain = { value: cfg.gain ?? 0.85 };
      this.material = new ShaderMaterial({
        uniforms, vertexShader: VERT,
        fragmentShader: EDGE + /* glsl */`
          uniform sampler2D map; uniform float uGain; uniform vec4 uCrop;
          void main() {
            vec3 c = texture2D(map, vUv * uCrop.xy + uCrop.zw).rgb * uGain;
            gl_FragColor = vec4(c, edge() * uOpacity);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        transparent: true, depthWrite: false, fog: false
      });
      if (cfg.poster) new TextureLoader().load(cfg.poster, t => {
        t.colorSpace = SRGBColorSpace;
        if (!this.videoReady) { uniforms.map.value = t; this.loaded = true; ctx.requestRender(); }
      });
      if (cfg.video && !ctx.reduceMotion) {
        const v = this.video = document.createElement('video');
        v.muted = true; v.loop = true; v.playsInline = true; v.crossOrigin = 'anonymous'; v.preload = 'auto';
        v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
        v.src = cfg.video;
        const tex = new VideoTexture(v);
        tex.colorSpace = SRGBColorSpace; tex.minFilter = tex.magFilter = LinearFilter; tex.generateMipmaps = false;
        v.addEventListener('playing', () => { this.videoReady = true; uniforms.map.value = tex; this.loaded = true; this.playing = true; ctx.requestRender(); });
        v.addEventListener('pause', () => { this.playing = false; });
      }
    }

    this.mesh = new Mesh(new PlaneGeometry(1, 1), this.material);
    this.mesh.renderOrder = 10;
    this.mesh.frustumCulled = false;
    (world.previewScene || world.scene).add(this.mesh);

    // Overlay: the click target (clipped to the backdrop's outline) and the chip on its corner.
    const layer = document.createElement('div');
    layer.className = 'preview-layer';
    layer.innerHTML = `
      <button class="preview-hit" type="button" data-play="${cfg.film}" tabindex="-1" aria-hidden="true"></button>
      <button class="preview-cta" type="button" data-play="${cfg.film}">
        <span class="preview-cta-icon" aria-hidden="true">▶</span>
        <span class="preview-cta-label">${cfg.label || 'Watch the film'}</span>
        ${cfg.duration ? `<span class="preview-cta-time">${cfg.duration}</span>` : ''}
      </button>`;
    pin.querySelector('.stage-copy').before(layer);
    this.layer = layer;
    this.hit = layer.querySelector('.preview-hit');
    this.cta = layer.querySelector('.preview-cta');
    // Hand the backdrop's on-screen rectangle to the theatre so the film grows out of it.
    const stamp = e => { if (this.rect) e.currentTarget.dataset.from = JSON.stringify(this.rect); };
    this.hit.addEventListener('click', stamp);
    this.cta.addEventListener('click', stamp);

    this.w = 1; this.h = 1; this.box = [1280, 720];
    this._v = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  }

  // Place the backdrop for the stage's framing (camera at `pos` looking at `look`, at this screen
  // size): `depth` beyond the look point, filling `rect` of the screen.
  resize(w, h, pos, look) {
    this.w = w; this.h = h;
    // Keep the chip clear of the project sidebar under the name (wide screens only).
    const side = document.querySelector('[data-side]');
    this.minX = side && getComputedStyle(side).position === 'fixed' ? Math.max(16, side.getBoundingClientRect().right + 16) : 16;
    const aspect = placeBackdrop(this.mesh, this.ctx.camera, pos, look, this.cfg.depth ?? 6, this.rectFor(w, h));
    this.uniforms.uAspect.value = aspect;
    // Crop the film to cover the backdrop.
    const fa = this.filmAspect;
    const c = this.uniforms.uCrop.value;
    if (aspect > fa) c.set(1, fa / aspect, 0, (1 - fa / aspect) / 2);
    else c.set(aspect / fa, 1, (1 - aspect / fa) / 2, 0);
    if (this.frame) {
      // The box carries the backdrop's proportions; the 16:9 player inside it covers it.
      const bh = 720, bw = Math.round(bh * aspect);
      this.box = [bw, bh];
      Object.assign(this.frame.style, { width: bw + 'px', height: bh + 'px' });
      const iw = aspect > fa ? bw : bh * fa, ih = aspect > fa ? bw / fa : bh;
      Object.assign(this.iframe.style, { width: iw + 'px', height: ih + 'px', left: (bw - iw) / 2 + 'px', top: (bh - ih) / 2 + 'px' });
    }
  }

  // Closing the stage: the player, the overlay and the video go; the context loss frees the GPU side.
  dispose() {
    if (this.onMessage) removeEventListener('message', this.onMessage);
    this.frame?.remove();
    this.layer?.remove();
    if (this.video) { this.video.pause(); this.video.removeAttribute('src'); this.video.load(); }
    this.material.dispose();
  }

  rectFor(w, h) { const cfg = this.cfg; return (w / h < 0.8 && cfg.rectNarrow) || cfg.rect || [0, 0.06, 1, 0.5]; }

  setActive(on) {
    if (this.video) {
      if (on) this.video.play().catch(() => {});
      else this.video.pause();
    }
    if (this.iframe && this.iframe.contentWindow) {
      this.iframe.contentWindow.postMessage(JSON.stringify({ method: on ? 'play' : 'pause' }), 'https://player.vimeo.com');
    }
  }

  update(camera, dt) {
    const m = this.mesh;
    const goal = this.loaded ? 1 : 0;
    this.opacity += (goal - this.opacity) * (1 - Math.exp(-dt * 3));
    if (Math.abs(goal - this.opacity) < 0.002) this.opacity = goal;
    this.uniforms.uOpacity.value = this.opacity;
    if (Math.abs(goal - this.opacity) > 0.002) this.ctx.requestRender();

    // Project the corners: top-left, top-right, bottom-right, bottom-left, in CSS pixels.
    const c = this._v, W = this.w, H = this.h;
    [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]].forEach(([x, y], k) => c[k].set(x, y, 0).applyMatrix4(m.matrixWorld));
    const px = c.map(v => { v.project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]; });
    const xs = px.map(p => p[0]), ys = px.map(p => p[1]);
    const box = { x: Math.min(...xs), y: Math.min(...ys) };
    box.w = Math.max(...xs) - box.x; box.h = Math.max(...ys) - box.y;
    const show = this.opacity > 0.35;
    this.rect = show ? box : null;

    if (this.frame) this.frame.style.transform = quadToCss(this.box[0], this.box[1], px);
    this.hit.style.clipPath = show ? `polygon(${px.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})` : 'polygon(0 0)';
    this.layer.classList.toggle('is-on', show);
    this.layer.classList.toggle('is-compact', box.w < 320);       // small backdrop: the chip shrinks to its icon
    if (show) {
      // The chip sits inside the backdrop's lower-left corner, kept on screen.
      const bl = px[3];
      const cx = MathUtils.clamp(Math.max(bl[0] + 24, this.minX || 16), 16, W - this.cta.offsetWidth - 16);
      const cy = MathUtils.clamp(bl[1] - 24 - this.cta.offsetHeight, 72, H - this.cta.offsetHeight - 96);
      this.cta.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    }
  }
}

// Square a backdrop plane to the camera at `pos` looking at `look`, `depth` beyond the look point,
// sized to fill `rect` of the screen (fractions: left, top, right, bottom). Returns its aspect.
export function placeBackdrop(m, cam, pos, look, depth, rect) {
  const f = look.clone().sub(pos);
  const D = f.length() + depth;
  f.normalize();
  const r = f.clone().cross(new Vector3(0, 1, 0)).normalize();
  const u = r.clone().cross(f);
  const H = 2 * D * Math.tan(MathUtils.degToRad(cam.fov / 2)), W = H * cam.aspect;
  const cx = ((rect[0] + rect[2]) / 2 - 0.5) * W, cy = (0.5 - (rect[1] + rect[3]) / 2) * H;
  const pw = (rect[2] - rect[0]) * W, ph = (rect[3] - rect[1]) * H;
  m.position.copy(pos).addScaledVector(f, D).addScaledVector(r, cx).addScaledVector(u, cy);
  m.up.copy(u);
  m.lookAt(m.position.clone().sub(f));
  m.scale.set(pw, ph, 1);
  m.updateMatrixWorld();
  return pw / ph;
}

// CSS matrix3d that maps a w×h element onto the quad p (tl, tr, br, bl), after Heckbert's
// square-to-quad projective mapping.
function quadToCss(w, h, p) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / den, hh = (dx1 * sy - sx * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, c = x0;
  const d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3, f = y0;
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${c},${f},0,1)`;
}
