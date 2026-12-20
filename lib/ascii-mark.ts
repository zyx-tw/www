import * as THREE from "three"

import type { SceneV1 } from "@/lib/3d"
import { buildShapeGeometry } from "@/lib/3d/geometry"

import { ART, DECODE_LENGTH } from "@/lib/ascii-preview"
import { cellSize, glyphFont } from "@/lib/glyph-grid"

/**
 * The home's mark in characters: the zyx mark extruded in 3D, swaying
 * slowly, drawn on a character grid. Each frame renders the lit
 * mesh at one pixel per cell, then a pass over the screen draws each covered
 * cell as a glyph from the ramp, denser where the face catches more light,
 * over the page color. It arrives and leaves as the page's
 * text does: in, every cell starts as noise and resolves as a frontier
 * crosses it from left to right, on the Works window's timing; out, the
 * cells turn to noise from the right before the next page.
 */
export const MARK = {
  /** Glyphs from empty to full. */
  ramp: " .:-=+*#%@",
  /** The mark's width as a share of the viewport's shorter side. */
  size: 0.5,
  /** Radians either way the mark sways by itself, around y and around x. */
  sway: [0.55, 0.18],
  /** Radians per second of each sway. */
  swaySpeed: [0.35, 0.23],
  /** A drag turns the mark on a ball this share of the shorter side wide. */
  ball: 0.7,
  /** How fast a thrown mark's spin dies away, per second. */
  friction: 1.6,
  /** How fast the mark eases back to its sway once the spin is gone, per second. */
  settle: 1.4,
  /** The light near the pointer: how much it adds, and its reach in rows. */
  spot: 0.6,
  spotReach: 70,
  /** Frames between reads of the covered cells. */
  maskEvery: 3,
  /** Vertical field of view, in degrees. */
  fov: 30,
} as const

/** The light when nothing moves: from the upper left, in front. */
const LIGHT = new THREE.Vector3(-0.45, 0.55, 0.7).normalize()
/** No turn: the mark faces front. */
const REST = new THREE.Quaternion()
const SWAY = new THREE.Euler()

const STILL = 0
const ENTER = 1
const LEAVE = 2

const SHADE_VERTEX = /* glsl */ `
varying vec3 vNormal;
void main() {
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

// Light in red, coverage in alpha.
const SHADE_FRAGMENT = /* glsl */ `
uniform vec3 uLight;
varying vec3 vNormal;
void main() {
  float lit = max(dot(normalize(vNormal), uLight), 0.0);
  gl_FragColor = vec4(0.15 + 0.85 * lit, 0.0, 0.0, 1.0);
}`

const GLYPH_VERTEX = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

// Cells count from the top left; the shade target's rows
// count from the bottom.
const GLYPH_FRAGMENT = /* glsl */ `
uniform sampler2D uShade;
uniform sampler2D uAtlas;
uniform vec2 uCell;
uniform vec2 uGrid;
uniform float uHeight;
uniform float uGlyphs;
uniform vec3 uInk;
uniform vec3 uPage;
uniform float uGlow;
uniform float uPhase;
uniform float uElapsed;
uniform float uRun;
uniform vec2 uSpan;
uniform vec4 uTiming;
uniform float uOut;
uniform vec2 uPointer;

// A small integer hash to [0, 1): random per run, steady within one.
float hash(float x, float y, float z) {
  uint h = (uint(x) * 374761393u) ^ (uint(y) * 668265263u) ^ (uint(z) * 2246822519u);
  h = (h ^ (h >> 13u)) * 1274126177u;
  h ^= h >> 16u;
  return float(h) / 4294967296.0;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uHeight - gl_FragCoord.y);
  vec2 cell = floor(p / uCell);
  if (cell.x >= uGrid.x || cell.y >= uGrid.y) discard;
  // Bloom: light from the lit cells within three cells spills around them,
  // over the page. The dark theme only (uGlow 0 in light).
  float halo = 0.0;
  if (uGlow > 0.0) {
    for (int dy = -3; dy <= 3; dy++) {
      for (int dx = -3; dx <= 3; dx++) {
        vec2 c = cell + vec2(float(dx), float(dy));
        if (c.x < 0.0 || c.y < 0.0 || c.x >= uGrid.x || c.y >= uGrid.y) continue;
        vec4 s = texelFetch(uShade, ivec2(c.x, uGrid.y - 1.0 - c.y), 0);
        if (s.a < 0.5) continue;
        vec2 d = (p - (c + 0.5) * uCell) / uCell.y;
        halo += s.r * exp(-dot(d, d) * 0.6);
      }
    }
    halo = (1.0 - exp(-halo * 0.16)) * uGlow;
  }
  vec4 shade = texelFetch(uShade, ivec2(cell.x, uGrid.y - 1.0 - cell.y), 0);
  if (shade.a < 0.5) {
    if (halo < 0.004) discard;
    gl_FragColor = vec4(uInk, halo * 0.8);
    return;
  }
  // The pointer is a light: cells near it are lit, so their glyphs are
  // denser. Cells are taller than wide, so distance counts in rows.
  vec2 toPointer = (cell - uPointer) * vec2(uCell.x / uCell.y, 1.0);
  float light = clamp(shade.r + SPOT * exp(-dot(toPointer, toPointer) / SPOT_REACH), 0.0, 1.0);
  float glyph = clamp(floor(light * (uGlyphs - 1.0) + 0.5), 1.0, uGlyphs - 1.0);
  if (uPhase > 0.5) {
    float x = clamp((cell.x - uSpan.x) / max(uSpan.y - uSpan.x, 1.0), 0.0, 1.0);
    bool noise;
    if (uPhase < 1.5) {
      // uTiming: sweep, column jitter, cell jitter, tick.
      float at = x * uTiming.x + hash(cell.x, 0.0, uRun) * uTiming.y +
        hash(cell.x, cell.y, uRun + 1.0) * uTiming.z;
      noise = uElapsed < at;
    } else {
      float at = ((1.0 - x) * 0.75 + hash(cell.x, cell.y, uRun + 1.0) * 0.25) * uOut;
      noise = uElapsed >= at;
    }
    if (noise) {
      float tick = floor(uElapsed / uTiming.w);
      glyph = 1.0 + floor(hash(cell.x, cell.y, tick + uRun * 7919.0) * (uGlyphs - 1.0));
    }
  }
  vec2 inCell = fract(p / uCell);
  float ink = texture2D(uAtlas, vec2((glyph + inCell.x) / uGlyphs, inCell.y)).r;
  // The glow adds under the glyph's gaps only, so the glyphs keep their hue.
  gl_FragColor = vec4(mix(uPage + uInk * halo * 0.5, uInk, ink), 1.0);
}`

/** A CSS color as linear 0 to 1 channels the shader writes out unchanged. */
function channels(color: string, probe: CanvasRenderingContext2D) {
  probe.clearRect(0, 0, 1, 1)
  probe.fillStyle = color
  probe.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0] = probe.getImageData(0, 0, 1, 1).data
  return new THREE.Vector3(r / 255, g / 255, b / 255)
}

export class AsciiMark {
  private renderer: THREE.WebGLRenderer
  private camera = new THREE.PerspectiveCamera(MARK.fov, 1, 1, 10)
  private shadeScene = new THREE.Scene()
  private glyphScene = new THREE.Scene()
  private glyphCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private mesh: THREE.Mesh
  private shadeMaterial: THREE.ShaderMaterial
  private glyphMaterial: THREE.ShaderMaterial
  private target = new THREE.WebGLRenderTarget(1, 1)
  private atlas: THREE.CanvasTexture | null = null
  private probe = document.createElement("canvas").getContext("2d", {
    willReadFrequently: true,
  })!
  private pixels = new Uint8Array(0)
  private mask = new Uint8Array(0)
  private reading = false
  private disposed = false
  private cols = 0
  private rows = 0
  private cellW = 0
  private cellH = 0
  private width = 0
  private height = 0
  private raf = 0
  private last = 0
  private time = 0
  private frame = 0
  /** The turn a drag or a throw adds to the sway. */
  private turn = new THREE.Quaternion()
  /** Its spin, as an axis times radians per second. */
  private spin = new THREE.Vector3()
  private dragging: { at: THREE.Vector3; t: number; id: number } | null = null
  /** The pointer over the page, in CSS pixels, once it has moved. */
  private pointer: { x: number; y: number } | null = null
  /** Sway amplitude, 0 for reduced motion. */
  private motion = 1
  private phase = STILL
  private phaseStart = 0
  private run = 0

  constructor(
    private canvas: HTMLCanvasElement,
    shape: SceneV1["shape"],
    /** The size of a character cell. */
    private cellScale: number
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
    })
    this.renderer.setClearColor(0x000000, 0)

    this.shadeMaterial = new THREE.ShaderMaterial({
      vertexShader: SHADE_VERTEX,
      fragmentShader: SHADE_FRAGMENT,
      uniforms: {
        // From the upper left, in front.
        uLight: { value: LIGHT.clone() },
      },
    })
    this.mesh = new THREE.Mesh(buildShapeGeometry(shape), this.shadeMaterial)
    this.shadeScene.add(this.mesh)

    this.glyphMaterial = new THREE.ShaderMaterial({
      vertexShader: GLYPH_VERTEX,
      fragmentShader: GLYPH_FRAGMENT.replace(
        "SPOT_REACH",
        MARK.spotReach.toFixed(1)
      ).replace("SPOT", MARK.spot.toFixed(2)),
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uShade: { value: this.target.texture },
        uAtlas: { value: null },
        uCell: { value: new THREE.Vector2() },
        uGrid: { value: new THREE.Vector2() },
        uHeight: { value: 0 },
        uGlyphs: { value: MARK.ramp.length },
        uInk: { value: new THREE.Vector3(1, 1, 1) },
        uPage: { value: new THREE.Vector3(0, 0, 0) },
        uGlow: { value: 0 },
        uPhase: { value: STILL },
        uElapsed: { value: 0 },
        uRun: { value: 0 },
        uSpan: { value: new THREE.Vector2() },
        uTiming: {
          value: new THREE.Vector4(
            ART.sweep,
            ART.columnJitter,
            ART.cellJitter,
            ART.tick
          ),
        },
        uOut: { value: 0 },
        uPointer: { value: new THREE.Vector2(-1e4, -1e4) },
      },
    })
    this.glyphScene.add(
      new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.glyphMaterial)
    )

    canvas.addEventListener("pointerdown", this.onPointerDown)
    canvas.addEventListener("pointermove", this.onPointerMove)
    canvas.addEventListener("pointerup", this.onPointerUp)
    canvas.addEventListener("pointercancel", this.onPointerUp)
    canvas.addEventListener("touchstart", this.onTouchStart, { passive: false })
    window.addEventListener("pointermove", this.onHover, { passive: true })
  }

  /** Fit the grid to the canvas. */
  resize(family: string) {
    const { width, height } = this.canvas.getBoundingClientRect()
    if (width < 1 || height < 1) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const cell = cellSize(width, this.cellScale)
    this.width = width
    this.height = height
    this.cellW = cell.width
    this.cellH = cell.height
    this.cols = Math.ceil(width / cell.width)
    this.rows = Math.ceil(height / cell.height)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(width, height, false)
    this.target.setSize(this.cols, this.rows)
    this.pixels = new Uint8Array(this.cols * this.rows * 4)
    this.mask = new Uint8Array(this.cols * this.rows)

    // The camera sees the whole grid, one target pixel per cell.
    const gridW = this.cols * cell.width
    const gridH = this.rows * cell.height
    const distance =
      gridH / 2 / Math.tan(THREE.MathUtils.degToRad(MARK.fov / 2))
    this.camera.aspect = gridW / gridH
    this.camera.position.set(0, 0, distance)
    this.camera.near = distance / 10
    this.camera.far = distance * 10
    this.camera.updateProjectionMatrix()
    this.mesh.scale.setScalar((Math.min(width, height) * MARK.size) / 2)

    const buffer = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    const uniforms = this.glyphMaterial.uniforms
    uniforms.uCell!.value.set(
      (cell.width * buffer.x) / width,
      (cell.height * buffer.y) / height
    )
    uniforms.uGrid!.value.set(this.cols, this.rows)
    uniforms.uHeight!.value = buffer.y
    this.atlas?.dispose()
    this.atlas = this.buildAtlas(
      uniforms.uCell!.value.x,
      uniforms.uCell!.value.y,
      family
    )
    uniforms.uAtlas!.value = this.atlas
    this.frame = 0
    this.draw()
  }

  /** The mark's and the page's colors, as CSS colors, and how much it glows (0 to 1). */
  setColors(ink: string, page: string, glow = 0) {
    const uniforms = this.glyphMaterial.uniforms
    uniforms.uInk!.value = channels(ink, this.probe)
    uniforms.uPage!.value = channels(page, this.probe)
    uniforms.uGlow!.value = glow
    this.draw()
  }

  /** Sway by itself, or hold still and turn only by hand. */
  setMotion(sway: boolean) {
    this.motion = sway ? 1 : 0
    this.start()
  }

  /** Decode in. Reduced motion shows the mark at once. */
  enter() {
    this.begin(ENTER)
  }

  /** Scramble out over `duration` ms; the noise stays until the page goes. */
  leave(duration: number) {
    this.glyphMaterial.uniforms.uOut!.value = duration
    this.begin(LEAVE)
  }

  /** Stop drawing, while the mark is out of view. */
  stop() {
    cancelAnimationFrame(this.raf)
  }

  start() {
    cancelAnimationFrame(this.raf)
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  destroy() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.canvas.removeEventListener("pointerdown", this.onPointerDown)
    this.canvas.removeEventListener("pointermove", this.onPointerMove)
    this.canvas.removeEventListener("pointerup", this.onPointerUp)
    this.canvas.removeEventListener("pointercancel", this.onPointerUp)
    this.canvas.removeEventListener("touchstart", this.onTouchStart)
    window.removeEventListener("pointermove", this.onHover)
    this.mesh.geometry.dispose()
    this.shadeMaterial.dispose()
    this.glyphMaterial.dispose()
    this.target.dispose()
    this.atlas?.dispose()
    this.renderer.dispose()
  }

  private tick = (now: number) => {
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    this.time += dt * this.motion
    if (!this.dragging) {
      // A throw keeps spinning, slows, and then the turn eases away, so the
      // mark comes back to its sway.
      const rate = this.spin.length()
      if (rate > 1e-4) {
        const step = new THREE.Quaternion().setFromAxisAngle(
          this.spin.clone().divideScalar(rate),
          rate * dt
        )
        this.turn.premultiply(step)
      }
      this.spin.multiplyScalar(Math.exp(-MARK.friction * dt))
      const ease = (1 - Math.exp(-MARK.settle * dt)) * Math.max(0, 1 - rate / 2)
      this.turn.slerp(REST, ease)
    }
    this.light()
    this.draw()
    const settled =
      !this.dragging &&
      this.spin.length() < 1e-3 &&
      this.turn.angleTo(REST) < 1e-3
    // Held still, the loop stops once the mark has settled.
    if (this.motion || !settled) this.raf = requestAnimationFrame(this.tick)
  }

  /**
   * Light from the pointer, from in front of the page; with no pointer, a
   * light that circles slowly. Held still, the light stays upper left.
   */
  private light() {
    const light = this.shadeMaterial.uniforms.uLight!.value as THREE.Vector3
    const spot = this.glyphMaterial.uniforms.uPointer!.value as THREE.Vector2
    const pointer = this.pointer
    if (!this.motion) {
      light.copy(LIGHT)
      spot.set(-1e4, -1e4)
      return
    }
    // A drag turns the mark; the light stays where the pointer left it.
    if (this.dragging) return
    if (pointer) {
      const half = Math.min(this.width, this.height) / 2
      light.set(
        (pointer.x - this.width / 2) / half,
        -(pointer.y - this.height / 2) / half,
        0.55
      )
      spot.set(pointer.x / this.cellW, pointer.y / this.cellH)
    } else {
      const a = this.time * 0.6
      light.set(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.55)
      spot.set(-1e4, -1e4)
    }
    light.normalize()
  }

  private draw() {
    if (!this.cols || !this.atlas) return
    const [swayY, swayX] = MARK.sway
    const [speedY, speedX] = MARK.swaySpeed
    SWAY.set(
      swayX * Math.sin(this.time * speedX) * this.motion,
      swayY * Math.sin(this.time * speedY) * this.motion,
      0
    )
    this.mesh.quaternion.setFromEuler(SWAY).premultiply(this.turn)
    const renderer = this.renderer
    renderer.setRenderTarget(this.target)
    renderer.render(this.shadeScene, this.camera)
    // The mask is what a drag is tested against.
    if (this.frame++ % MARK.maskEvery === 0 && !this.reading) this.readMask()
    const uniforms = this.glyphMaterial.uniforms
    if (this.phase !== STILL) {
      const elapsed = performance.now() - this.phaseStart
      if (this.phase === ENTER && elapsed >= DECODE_LENGTH) this.phase = STILL
      uniforms.uElapsed!.value = elapsed
    }
    uniforms.uPhase!.value = this.phase
    renderer.setRenderTarget(null)
    renderer.render(this.glyphScene, this.glyphCamera)
  }

  private begin(phase: number) {
    if (!this.motion || !this.cols) return
    this.phase = phase
    this.phaseStart = performance.now()
    const uniforms = this.glyphMaterial.uniforms
    uniforms.uRun!.value = ++this.run
    uniforms.uSpan!.value.copy(this.span())
    this.start()
  }

  /**
   * The part of the page the mark covers now, from the covered cells; null
   * before the first read. The screensaver bounces this box.
   */
  inkBox(): DOMRect | null {
    const { cols, rows, mask, cellW, cellH } = this
    let left = Infinity
    let right = -1
    let top = Infinity
    let bottom = -1
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (mask[row * cols + col] !== 1) continue
        left = Math.min(left, col)
        right = Math.max(right, col)
        top = Math.min(top, row)
        bottom = Math.max(bottom, row)
      }
    }
    if (right < 0) return null
    const rect = this.canvas.getBoundingClientRect()
    return new DOMRect(
      rect.left + left * cellW,
      rect.top + top * cellH,
      (right - left + 1) * cellW,
      (bottom - top + 1) * cellH
    )
  }

  /** The first and last columns the mark covers now, from its bounding box. */
  private span() {
    const { mesh, camera, cols } = this
    const geometry = mesh.geometry
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox!
    mesh.updateMatrixWorld()
    camera.updateMatrixWorld()
    const corner = new THREE.Vector3()
    let left = Infinity
    let right = -Infinity
    for (let i = 0; i < 8; i++) {
      corner
        .set(
          i & 1 ? max.x : min.x,
          i & 2 ? max.y : min.y,
          i & 4 ? max.z : min.z
        )
        .applyMatrix4(mesh.matrixWorld)
        .project(camera)
      const col = ((corner.x + 1) / 2) * cols
      left = Math.min(left, col)
      right = Math.max(right, col)
    }
    return new THREE.Vector2(Math.floor(left), Math.ceil(right))
  }

  /**
   * Read the covered cells back without waiting for the GPU. The mask lags
   * a frame or two.
   */
  private readMask() {
    const { cols, rows, pixels } = this
    this.reading = true
    this.renderer
      .readRenderTargetPixelsAsync(this.target, 0, 0, cols, rows, pixels)
      .then(() => {
        // A resize since the read started makes it stale.
        if (!this.disposed && pixels === this.pixels) this.updateMask()
      })
      .catch(() => undefined)
      .finally(() => {
        this.reading = false
      })
  }

  /** The covered cells, top row first, for the drag's hit test. */
  private updateMask() {
    const { cols, rows, pixels, mask } = this
    for (let row = 0; row < rows; row++) {
      const from = (rows - 1 - row) * cols
      for (let col = 0; col < cols; col++) {
        mask[row * cols + col] = pixels[(from + col) * 4 + 3]! > 127 ? 1 : 0
      }
    }
  }

  /** The ramp's glyphs side by side, one cell each, white on clear. */
  private buildAtlas(cellW: number, cellH: number, family: string) {
    const w = Math.round(cellW)
    const h = Math.round(cellH)
    const atlas = document.createElement("canvas")
    atlas.width = w * MARK.ramp.length
    atlas.height = h
    const ctx = atlas.getContext("2d")!
    ctx.fillStyle = "white"
    ctx.font = glyphFont(h, family)
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    Array.from(MARK.ramp).forEach((glyph, index) => {
      ctx.fillText(glyph, index * w + w / 2, h / 2)
    })
    const texture = new THREE.CanvasTexture(atlas)
    texture.flipY = false
    texture.generateMipmaps = false
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    return texture
  }

  /** Whether a point on the canvas is over the mark. */
  private covers(x: number, y: number) {
    const col = Math.floor(x / this.cellW)
    const row = Math.floor(y / this.cellH)
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return false
    return this.mask[row * this.cols + col] === 1
  }

  private local(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  /**
   * A point on the drag's ball (an arcball): over the mark's middle it is on
   * a sphere, farther out on a sheet that meets it, so a drag turns the mark
   * any way, smoothly, with no axis to lock.
   */
  private onBall(event: PointerEvent) {
    const { x, y } = this.local(event)
    const r = (Math.min(this.width, this.height) * MARK.ball) / 2
    const v = new THREE.Vector3(
      (x - this.width / 2) / r,
      -(y - this.height / 2) / r,
      0
    )
    const d2 = v.x * v.x + v.y * v.y
    v.z = d2 <= 0.5 ? Math.sqrt(1 - d2) : 0.5 / Math.sqrt(d2)
    return v.normalize()
  }

  /** On a phone, a touch on the mark turns it instead of moving the page. */
  private onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0]
    if (!touch || event.touches.length > 1) return
    const rect = this.canvas.getBoundingClientRect()
    if (this.covers(touch.clientX - rect.left, touch.clientY - rect.top))
      event.preventDefault()
  }

  private onHover = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" && !this.dragging) return
    this.pointer = this.local(event)
    if (this.motion) this.start()
  }

  private onPointerDown = (event: PointerEvent) => {
    const { x, y } = this.local(event)
    if (!this.covers(x, y)) return
    this.canvas.setPointerCapture(event.pointerId)
    this.dragging = {
      at: this.onBall(event),
      t: event.timeStamp,
      id: event.pointerId,
    }
    this.spin.set(0, 0, 0)
    this.canvas.dataset.dragging = ""
    this.start()
  }

  private onPointerMove = (event: PointerEvent) => {
    const dragging = this.dragging
    if (!dragging || dragging.id !== event.pointerId) {
      const { x, y } = this.local(event)
      if (this.covers(x, y)) this.canvas.dataset.over = ""
      else delete this.canvas.dataset.over
      return
    }
    const at = this.onBall(event)
    const step = new THREE.Quaternion().setFromUnitVectors(dragging.at, at)
    const dt = Math.max(1 / 240, (event.timeStamp - dragging.t) / 1000)
    dragging.at = at
    dragging.t = event.timeStamp
    this.turn.premultiply(step)
    // The spin it is thrown with, from the last few moves.
    const angle = 2 * Math.acos(Math.min(1, step.w))
    const axis = new THREE.Vector3(step.x, step.y, step.z)
    const now =
      axis.lengthSq() > 1e-12
        ? axis.normalize().multiplyScalar(angle / dt)
        : new THREE.Vector3()
    this.spin.lerp(now, 0.5)
  }

  private onPointerUp = (event: PointerEvent) => {
    if (this.dragging?.id !== event.pointerId) return
    // A drag that stopped before letting go throws nothing.
    if (event.timeStamp - this.dragging.t > 80) this.spin.set(0, 0, 0)
    this.dragging = null
    delete this.canvas.dataset.dragging
  }
}
