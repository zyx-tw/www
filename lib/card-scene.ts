import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"

/**
 * A paper certificate in a clear laminated pouch, in millimetres: the pouch
 * is about an ID-1 card wide (85.6 mm, 3.2 mm corners), and the paper
 * inside leaves the clear margin the photos show, 3 mm at the sides and
 * 3.5 mm above and below, with a deckled edge. The paper is matte; the pouch is clear
 * plastic with a clear coat, so the room's light slides over it as it turns.
 *
 * A drag turns the card any way; let go and it eases back to whichever face
 * is nearer. A click or tap that does not move turns it over. With reduced motion it does not sway or ease: it shows a face
 * and `flip()` turns it over at once. It renders only while something moves.
 */
const PAPER = { w: 79.6, h: 51.4 }
// Pointer travel in CSS pixels under which a press counts as a click.
const TAP = 6
const POUCH = { w: 85.6, h: 58.4, r: 3.2, depth: 0.5 }
/**
 * At rest the card leans a little, so the room's light reflects past the
 * camera and never washes out the print: a turn about each axis, radians.
 */
const LEAN = { yaw: 0.22, pitch: -0.16 }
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
  private dragging: {
    x: number
    y: number
    id: number
    moved: number
  } | null = null
  private raf = 0
  private last = 0
  private disposed = false
  /** The narrow highlight that slides over the film as the card turns. */
  private streak: THREE.Texture | null = null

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
    const rim = outline.getPoints(24).map((p) => new THREE.Vector3(p.x, p.y, 0))
    const pouch = new THREE.Mesh(
      new THREE.ExtrudeGeometry(outline, {
        depth: POUCH.depth,
        bevelEnabled: true,
        bevelThickness: 0.15,
        bevelSize: 0.15,
        bevelSegments: 3,
        curveSegments: 12,
      }),
      // Clear plastic shows only what it reflects. Its flat faces are not
      // drawn, so the backdrop shows through the margin; only the sealed
      // edge and its bevel, on a black base added over what is behind, catch
      // the room's light and give the film its thickness.
      [
        new THREE.MeshBasicMaterial({ visible: false }),
        new THREE.MeshPhysicalMaterial({
          color: 0x000000,
          roughness: 0.05,
          metalness: 0,
          clearcoat: 1,
          clearcoatRoughness: 0.015,
          envMapIntensity: 0.6,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ]
    )
    pouch.position.z = -POUCH.depth / 2
    this.card.add(pouch)

    // The margin where the two sheets are sealed: a faint white haze, as
    // film looks on a dark desk, with the paper cut out of it.
    const margin = outline.clone()
    const hole = new THREE.Path()
    hole.moveTo(-PAPER.w / 2, -PAPER.h / 2)
    hole.lineTo(-PAPER.w / 2, PAPER.h / 2)
    hole.lineTo(PAPER.w / 2, PAPER.h / 2)
    hole.lineTo(PAPER.w / 2, -PAPER.h / 2)
    hole.lineTo(-PAPER.w / 2, -PAPER.h / 2)
    margin.holes.push(hole)
    const haze = new THREE.Mesh(
      new THREE.ShapeGeometry(margin, 12),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.025,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
    this.card.add(haze)

    // The light's reflection on the film: a narrow bright band, drawn on the
    // pouch's face, that slides across as the card turns away from rest and
    // sits off the card at rest, so it never covers the print there.
    const face = new THREE.ShapeGeometry(outline, 12)
    const uv = face.attributes.uv!
    const position = face.attributes.position!
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5)
    this.streak = band()
    const gloss = new THREE.MeshBasicMaterial({
      map: this.streak,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    for (const z of [POUCH.depth / 2 + 0.16, -POUCH.depth / 2 - 0.16]) {
      const sheet = new THREE.Mesh(face, gloss)
      sheet.position.z = z
      this.card.add(sheet)
    }

    // The cut edge of the film catches light: a thin bright line on each face.
    const line = new THREE.BufferGeometry().setFromPoints(rim)
    const shine = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    for (const z of [POUCH.depth / 2 + 0.15, -POUCH.depth / 2 - 0.15]) {
      const loop = new THREE.LineLoop(line, shine)
      loop.position.z = z
      this.card.add(loop)
    }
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
      if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
        object.geometry.dispose()
        const materials = [object.material].flat() as THREE.MeshBasicMaterial[]
        for (const material of materials) {
          material.map?.dispose()
          material.alphaMap?.dispose()
          material.dispose()
        }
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
      this.pitch + LEAN.pitch + 0.05 * Math.sin(this.time * 0.7) * sway,
      this.yaw + LEAN.yaw + 0.1 * Math.sin(this.time * 0.45) * sway,
      0
    )
    if (this.streak) {
      const turned =
        1.3 * (this.yaw - this.rest) +
        0.9 * this.pitch +
        0.4 * Math.sin(this.time * 0.45) * sway
      this.streak.offset.x = 0.8 - turned
    }
    this.renderer.render(this.scene, this.camera)
    if (moving || !this.still) this.raf = requestAnimationFrame(this.tick)
  }

  private onDown = (event: PointerEvent) => {
    this.canvas.setPointerCapture(event.pointerId)
    this.dragging = {
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId,
      moved: 0,
    }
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
    dragging.moved +=
      Math.abs(event.clientX - dragging.x) +
      Math.abs(event.clientY - dragging.y)
    dragging.x = event.clientX
    dragging.y = event.clientY
    if (this.still) this.renderer.render(this.scene, this.camera)
  }

  private onUp = (event: PointerEvent) => {
    const dragging = this.dragging
    if (dragging?.id !== event.pointerId) return
    this.dragging = null
    // A press that barely moved is a click: turn the card over.
    if (event.type === "pointerup" && dragging.moved < TAP) {
      this.flip()
      return
    }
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

/** The highlight's texture: one soft, narrow, slanted band of light. */
function band() {
  const width = 512
  const height = 256
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")!
  const gradient = context.createLinearGradient(0, 0, width, 0)
  gradient.addColorStop(0.44, "rgba(255,255,255,0)")
  gradient.addColorStop(0.5, "rgba(255,255,255,0.55)")
  gradient.addColorStop(0.56, "rgba(255,255,255,0)")
  context.setTransform(1, 0, -0.35, 1, 0.175 * height, 0)
  context.fillStyle = gradient
  context.fillRect(-width, 0, width * 3, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.ClampToEdgeWrapping
  return texture
}
