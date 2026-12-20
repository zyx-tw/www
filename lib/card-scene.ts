import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"

/**
 * A paper certificate in a clear laminated pouch, in millimetres: the pouch
 * is an ID-1 card (85.6 by 54 mm, 3.2 mm corners), the paper inside is a
 * little smaller with a deckled edge. The paper is matte; the pouch is clear
 * plastic with a clear coat, so the room's light slides over it as it turns.
 *
 * A drag turns the card any way; let go and it eases back to whichever face
 * is nearer. With reduced motion it does not sway or ease: it shows a face
 * and `flip()` turns it over at once. It renders only while something moves.
 */
const POUCH = { w: 85.6, h: 54, r: 3.2, depth: 0.5 }
const PAPER = { w: 80.4, h: 51.9 }
/** Radians a drag turns per CSS pixel. */
const DRAG = 0.01
/** How fast a let-go card comes back, per second. */
const SETTLE = 5

export class CardScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(28, 1, 1, 1000)
  private card = new THREE.Group()
  private yaw = 0
  private pitch = 0
  /** The angle the card eases back to: a whole number of half turns. */
  private rest = 0
  private time = 0
  private dragging: { x: number; y: number; id: number } | null = null
  private raf = 0
  private last = 0
  private disposed = false

  constructor(
    private canvas: HTMLCanvasElement,
    textures: { front: string; back: string },
    private still: boolean
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMappingExposure = 0.85

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture
    pmrem.dispose()
    const key = new THREE.DirectionalLight(0xffffff, 0.6)
    key.position.set(-40, 60, 90)
    this.scene.add(key)

    const loader = new THREE.TextureLoader()
    const load = (url: string) => {
      const texture = loader.load(url, () => this.start())
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy()
      return texture
    }
    const edge = deckle()
    const paper = (url: string, back: boolean) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(PAPER.w, PAPER.h),
        new THREE.MeshStandardMaterial({
          map: load(url),
          alphaMap: edge,
          alphaTest: 0.5,
          roughness: 0.92,
          metalness: 0,
        })
      )
      if (back) mesh.rotation.y = Math.PI
      mesh.position.z = back ? -0.05 : 0.05
      return mesh
    }
    this.card.add(paper(textures.front, false), paper(textures.back, true))

    const outline = new THREE.Shape()
    const { w, h, r } = POUCH
    outline.moveTo(-w / 2 + r, -h / 2)
    outline.lineTo(w / 2 - r, -h / 2)
    outline.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r)
    outline.lineTo(w / 2, h / 2 - r)
    outline.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
    outline.lineTo(-w / 2 + r, h / 2)
    outline.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r)
    outline.lineTo(-w / 2, -h / 2 + r)
    outline.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)
    const pouch = new THREE.Mesh(
      new THREE.ExtrudeGeometry(outline, {
        depth: POUCH.depth,
        bevelEnabled: true,
        bevelThickness: 0.15,
        bevelSize: 0.15,
        bevelSegments: 3,
        curveSegments: 12,
      }),
      // Clear plastic shows only what it reflects: on a black base, added
      // over the paper, the room's light and the clear coat's highlight are
      // all that is drawn, so the paper reads through it untouched.
      new THREE.MeshPhysicalMaterial({
        color: 0x000000,
        roughness: 0.12,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.4,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
    pouch.position.z = -POUCH.depth / 2
    this.card.add(pouch)
    this.scene.add(this.card)

    canvas.style.touchAction = "none"
    canvas.addEventListener("pointerdown", this.onDown)
    canvas.addEventListener("pointermove", this.onMove)
    canvas.addEventListener("pointerup", this.onUp)
    canvas.addEventListener("pointercancel", this.onUp)
    document.addEventListener("visibilitychange", this.onVisibility)
    this.resize()
  }

  /** Fit the canvas's CSS box; the card fills it with a margin. */
  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas
    if (!width || !height) return
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    // Far enough that the pouch fits across and down with a margin.
    const fov = THREE.MathUtils.degToRad(this.camera.fov)
    const across =
      (POUCH.w * 1.25) / (2 * Math.tan(fov / 2) * this.camera.aspect)
    const down = (POUCH.h * 1.35) / (2 * Math.tan(fov / 2))
    this.camera.position.set(0, 0, Math.max(across, down))
    this.camera.lookAt(0, 0, 0)
    this.camera.updateProjectionMatrix()
    this.start()
  }

  /** Turn the card over. */
  flip() {
    this.rest += Math.PI
    if (this.still) {
      this.yaw = this.rest
      this.pitch = 0
    }
    this.start()
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    const canvas = this.canvas
    canvas.removeEventListener("pointerdown", this.onDown)
    canvas.removeEventListener("pointermove", this.onMove)
    canvas.removeEventListener("pointerup", this.onUp)
    canvas.removeEventListener("pointercancel", this.onUp)
    document.removeEventListener("visibilitychange", this.onVisibility)
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        const material = object.material as THREE.MeshStandardMaterial
        material.map?.dispose()
        material.alphaMap?.dispose()
        material.dispose()
      }
    })
    this.scene.environment?.dispose()
    this.renderer.dispose()
  }

  private start() {
    if (this.disposed || this.raf || document.hidden) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.raf = 0
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    let moving = !!this.dragging
    if (!this.dragging && !this.still) {
      this.time += dt
      const ease = 1 - Math.exp(-SETTLE * dt)
      const target = this.rest
      this.yaw += (target - this.yaw) * ease
      this.pitch += (0 - this.pitch) * ease
      moving =
        moving ||
        Math.abs(target - this.yaw) > 1e-4 ||
        Math.abs(this.pitch) > 1e-4
    }
    // A slow sway keeps the light moving over the pouch.
    const sway = this.still ? 0 : 1
    this.card.rotation.set(
      this.pitch + 0.06 * Math.sin(this.time * 0.7) * sway,
      this.yaw + 0.12 * Math.sin(this.time * 0.45) * sway,
      0
    )
    this.renderer.render(this.scene, this.camera)
    if (moving || !this.still) this.raf = requestAnimationFrame(this.tick)
  }

  private onDown = (event: PointerEvent) => {
    this.canvas.setPointerCapture(event.pointerId)
    this.dragging = { x: event.clientX, y: event.clientY, id: event.pointerId }
    this.start()
  }

  private onMove = (event: PointerEvent) => {
    const dragging = this.dragging
    if (!dragging || dragging.id !== event.pointerId) return
    this.yaw += (event.clientX - dragging.x) * DRAG
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + (event.clientY - dragging.y) * DRAG,
      -1.2,
      1.2
    )
    dragging.x = event.clientX
    dragging.y = event.clientY
    if (this.still) this.renderer.render(this.scene, this.camera)
  }

  private onUp = (event: PointerEvent) => {
    if (this.dragging?.id !== event.pointerId) return
    this.dragging = null
    // The nearer face wins.
    this.rest = Math.round(this.yaw / Math.PI) * Math.PI
    if (this.still) {
      this.yaw = this.rest
      this.pitch = 0
      this.renderer.render(this.scene, this.camera)
    }
    this.start()
  }

  private onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.raf)
      this.raf = 0
    } else this.start()
  }
}

/**
 * The paper's edge: a deckle, the rough edge of cut card stock, as an alpha
 * map. Inside is white; the last millimetre wanders in and out.
 */
function deckle() {
  const width = 1024
  const height = Math.round((width * PAPER.h) / PAPER.w)
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")!
  context.fillStyle = "#000"
  context.fillRect(0, 0, width, height)
  context.fillStyle = "#fff"
  const step = 2
  // Small, uneven teeth: a few sines of unrelated periods.
  const jag = (i: number) =>
    2 +
    1.1 * Math.sin(i * 0.71) +
    0.8 * Math.sin(i * 1.93 + 2) +
    0.6 * Math.sin(i * 0.17 + 1)
  context.beginPath()
  for (let x = 0; x <= width; x += step) context.lineTo(x, jag(x))
  for (let y = 0; y <= height; y += step) context.lineTo(width - jag(y + 7), y)
  for (let x = width; x >= 0; x -= step) context.lineTo(x, height - jag(x + 3))
  for (let y = height; y >= 0; y -= step) context.lineTo(jag(y + 11), y)
  context.closePath()
  context.fill()
  const texture = new THREE.CanvasTexture(canvas)
  return texture
}
