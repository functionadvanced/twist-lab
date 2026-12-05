import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { CORNERS, basisFor, solvedState } from './cube.js';
import { advance, clone } from './puzzle.js';

const PIECE_IDS = CORNERS.map((_, index) => index);
const NORMALS = {
  R: [1, 0, 0], L: [-1, 0, 0], U: [0, 1, 0],
  D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1],
};
const DEFAULT_YAW = 0.43;
const DEFAULT_PITCH = 0.265;
const loader = new GLTFLoader();
const models = new Map();
const pictures = new Map();
const ghostGeometry = new RoundedBoxGeometry(.985, .985, .985, 3, .105);
const emptyMaterial = new THREE.MeshStandardMaterial({ color: 0xb0bbb6, roughness: .7 });
const selectedMaterial = new THREE.MeshStandardMaterial({ color: 0xc2e965, roughness: .55 });
const green = new THREE.MeshBasicMaterial({ color: 0x185544, toneMapped: false });
const v3 = (values) => new THREE.Vector3(...values);
const assetURL = path => new URL(path, import.meta.url).href;

function modelData(id) {
  if (!models.has(id)) {
    const key = encodeURIComponent(id);
    const job = loader.loadAsync(assetURL('./models/' + key + '.glb')).then(({ scene }) => {
      scene.updateMatrixWorld(true);
      const pieces = PIECE_IDS.map(i => {
        const part = scene.getObjectByName('Piece_' + i);
        if (!part) throw new Error('模型缺少角块 ' + (i + 1));
        return { mesh: part, home: part.matrixWorld.clone() };
      });
      return { pieces };
    }).catch(error => {
      models.delete(id);
      throw error;
    });
    models.set(id, job);
  }
  return models.get(id);
}

function poseMatrix(data, piece, slot, twist) {
  const a = basisFor(piece, slot, twist);
  const m = new THREE.Matrix4().set(
    a[0], a[1], a[2], 0, a[3], a[4], a[5], 0,
    a[6], a[7], a[8], 0, 0, 0, 0, 1,
  );
  return m.multiply(data.pieces[piece].home);
}

function pieceInstance(info) {
  const obj = info.mesh.clone(true);
  obj.matrixAutoUpdate = false;
  obj.matrix.copy(info.home);
  obj.matrixWorldNeedsUpdate = true;
  return obj;
}

function makeStudio(canvas, preserveDrawingBuffer = false) {
  const renderer = new THREE.WebGLRenderer({
    canvas, alpha: true, antialias: true, preserveDrawingBuffer,
    powerPreference: 'default',
  });
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .1, 40);
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, .065);
  pmrem.dispose();
  room.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .34;
  const lights = new THREE.Group();
  scene.add(lights);
  lights.add(new THREE.HemisphereLight(0xffffff, 0xb9c4d0, 1.05));
  for (const [color, intensity, position] of [
    [0xfff8ee, 1.55, [-3, 5, 5]], [0xe1ebff, .44, [5, 2, 2]],
    [0xffffff, .77, [2, 4, -4]],
  ]) {
    const lamp = new THREE.DirectionalLight(color, intensity);
    lamp.position.set(...position);
    lights.add(lamp);
  }
  return { renderer, scene, camera, lights, environment };
}

function aim(studio, direction, width, height, span) {
  const { camera, lights } = studio;
  const aspect = width / height;
  const hh = span / (2 * Math.min(1, aspect));
  camera.left = -hh * aspect;
  camera.right = hh * aspect;
  camera.top = hh;
  camera.bottom = -hh;
  camera.updateProjectionMatrix();
  camera.position.copy(direction).normalize().multiplyScalar(8);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  lights.quaternion.copy(camera.quaternion);
}

function direction(yaw, pitch) {
  const r = Math.cos(pitch);
  return new THREE.Vector3(Math.sin(yaw) * r, Math.sin(pitch), Math.cos(yaw) * r);
}

function contactShadow() {
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 xy; void main(){xy=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec2 xy; void main(){float k=exp(-3.8*dot(xy,xy));gl_FragColor=vec4(.20,.24,.22,.22*k*(1.-smoothstep(.70,1.,length(xy))));}',
    transparent: true, depthWrite: false,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(3.55, 3.55), mat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(.035, -1.15, -.04);
  plane.renderOrder = -1;
  return plane;
}

function buildArrow(token) {
  const inverse = token.includes("'") || token.includes('′');
  const arrow = new THREE.Group();
  function line(points, radius) {
    const curve = new THREE.CatmullRomCurve3(points);
    arrow.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(2, points.length), radius, 6), green));
  }
  function head(base, tangent, width, length) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(width, length, 10), green);
    cone.position.copy(base).addScaledVector(tangent, length / 2);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    arrow.add(cone);
  }
  const normal = v3(NORMALS[token[0]]);
  const sign = inverse ? 1 : -1;
  const u = Math.abs(normal.y) > .5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3().crossVectors(normal, u);
  const center = normal.clone().multiplyScalar(1.18);
  const sweep = token.includes('2') ? Math.PI : 1.75;
  const start = Math.PI * .7;
  const points = [];
  for (let i = 0; i <= 32; i++) {
    const a = start + sign * sweep * i / 32;
    points.push(center.clone().addScaledVector(u, .72 * Math.cos(a)).addScaledVector(v, .72 * Math.sin(a)));
  }
  line(points, .024);
  const radial = points.at(-1).clone().sub(center).normalize();
  head(points.at(-1), normal.clone().cross(radial).multiplyScalar(sign), .094, .18);
  // A tangential marker on each adjacent face keeps a far-side move visible.
  for (const side of [u, v, u.clone().negate(), v.clone().negate()]) {
    const tangent = normal.clone().cross(side).multiplyScalar(sign);
    const mid = side.clone().multiplyScalar(1.085).addScaledVector(normal, .50);
    const tail = mid.clone().addScaledVector(tangent, -.19);
    const neck = mid.clone().addScaledVector(tangent, .095);
    line([tail, tail.clone().lerp(neck, .5), neck], .019);
    head(neck, tangent, .067, .12);
  }
  return arrow;
}

export class CubeView {
  constructor(canvas) {
    this.canvas = canvas;
    this.studio = makeStudio(canvas);
    this.body = new THREE.Group();
    this.studio.scene.add(this.body);
    this.shadow = contactShadow();
    this.studio.scene.add(this.shadow);
    this.ghosts = CORNERS.map(corner => {
      const mesh = new THREE.Mesh(ghostGeometry, emptyMaterial);
      mesh.position.copy(v3(corner)).multiplyScalar(.5);
      this.body.add(mesh);
      return mesh;
    });
    const wire = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.005, 1.005, 1.005));
    this.selection = new THREE.LineSegments(wire, new THREE.LineBasicMaterial({ color: 0x67922b }));
    this.body.add(this.selection);
    this.parts = [];
    this.state = solvedState();
    this.selected = -1;
    this.angle = DEFAULT_YAW;
    this.elevation = DEFAULT_PITCH;
    this.scale = 1;
    this.loadVersion = 0;
    this.frame = 0;
    this.animation = null;
    this.token = '';
    this.pointers = new Map();
    this.events = new AbortController();
    this.observer = new ResizeObserver(() => this.invalidate());
    this.observer.observe(canvas);
    this.bindGestures();
    this.placeState();
    this.invalidate();
  }

  async setModel(id) {
    const version = ++this.loadVersion;
    this.cancelTurn();
    const data = await modelData(id);
    if (version !== this.loadVersion) return false;
    this.parts.forEach(obj => this.body.remove(obj));
    this.modelId = id;
    this.data = data;
    this.parts = data.pieces.map(info => {
      const obj = pieceInstance(info);
      this.body.add(obj);
      return obj;
    });
    this.placeState();
    this.invalidate();
    return true;
  }

  placeState() {
    this.parts.forEach(obj => { obj.visible = false; });
    this.ghosts.forEach(obj => { obj.visible = false; });
    const count = CORNERS.length;
    for (let slot = 0; slot < count; slot++) {
      const piece = this.state.pieces[slot];
      const twist = this.state.twists[slot];
      const filled = Number.isInteger(piece) && piece >= 0 && piece < this.parts.length &&
        Number.isInteger(twist) && twist >= 0 && twist < 3;
      this.ghosts[slot].visible = !filled;
      this.ghosts[slot].material = this.selected === slot ? selectedMaterial : emptyMaterial;
      if (filled) {
        const part = this.parts[piece];
        part.matrix.copy(poseMatrix(this.data, piece, slot, twist));
        part.matrixWorldNeedsUpdate = true;
        part.visible = true;
      }
    }
    this.selection.visible = this.selected >= 0 && this.selected < count && !this.ghosts[this.selected].visible;
    if (this.selection.visible) {
      this.selection.position.copy(this.ghosts[this.selected].position);
    }
  }

  setState(state, selectedSlot = -1) {
    this.cancelTurn();
    this.state = clone(state);
    this.selected = selectedSlot;
    this.placeState();
    this.invalidate();
  }

  turn(token, seconds = .35) {
    token = String(token).replace('′', "'");
    if (this.animation || !this.data) return Promise.resolve(false);
    if (!/^[RLUDFB](2|')?$/.test(token) || this.state.pieces.some(i => i < 0)) return Promise.resolve(false);
    const axis = v3(NORMALS[token[0]]);
    const direction = token.includes("'") ? 1 : -1;
    const angle = direction * (token.includes('2') ? Math.PI : Math.PI / 2);
    const layer = [];
    for (let slot = 0; slot < CORNERS.length; slot++) {
      if (axis.dot(v3(CORNERS[slot])) <= 0) continue;
      const part = this.parts[this.state.pieces[slot]];
      layer.push({ part, before: part.matrix.clone() });
    }
    return new Promise(resolve => {
      this.animation = { token, axis, angle, layer, elapsed: 0, previous: performance.now(),
        duration: Math.max(0, seconds * 1000), paused: false, resolve };
      this.invalidate();
    });
  }

  cancelTurn() {
    if (!this.animation) return;
    const { resolve } = this.animation;
    this.animation = null;
    this.placeState();
    this.invalidate();
    resolve(false);
  }

  setPaused(paused) {
    if (!this.animation || this.animation.paused === paused) return;
    this.animation.paused = paused;
    this.animation.previous = performance.now();
    this.invalidate();
  }

  setHint(token = '') {
    if (token === this.token) return;
    this.token = token;
    if (this.hint) {
      this.studio.scene.remove(this.hint);
      this.hint.traverse(obj => obj.geometry?.dispose());
      this.hint = null;
    }
    if (token && NORMALS[token[0]]) {
      this.hint = buildArrow(token);
      this.studio.scene.add(this.hint);
    }
    this.invalidate();
  }

  angleForSlot(slot) {
    if (!CORNERS[slot]) return;
    const v = v3(CORNERS[slot]).normalize();
    this.angle = Math.atan2(v.x, v.z);
    this.elevation = Math.asin(v.y);
    this.invalidate();
  }

  home() {
    this.angle = DEFAULT_YAW;
    this.elevation = DEFAULT_PITCH;
    this.scale = 1;
    this.invalidate();
  }

  zoom(factor) {
    this.scale = THREE.MathUtils.clamp(this.scale * factor, .65, 1.6);
    this.invalidate();
    return this.scale;
  }

  invalidate() {
    if (!this.frame && !this.disposed) this.frame = requestAnimationFrame(t => this.draw(t));
  }

  draw(time) {
    this.frame = 0;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!width || !height) return;
    const { renderer, scene, camera } = this.studio;
    const pixelScale = Math.min(window.devicePixelRatio || 1, 2, 2400 / Math.max(width, height));
    const w = Math.round(width * pixelScale), h = Math.round(height * pixelScale);
    if (this.canvas.width !== w || this.canvas.height !== h) renderer.setSize(w, h, false);
    aim(this.studio, direction(this.angle, this.elevation), width, height, 3.27 / this.scale);
    this.shadow.visible = this.elevation > .06;
    const a = this.animation;
    let finished = false;
    if (a && !a.paused) {
      a.elapsed += Math.max(0, time - a.previous);
      a.previous = time;
      const p = a.duration ? Math.min(a.elapsed / a.duration, 1) : 1;
      const rot = new THREE.Matrix4().makeRotationAxis(a.axis, a.angle * (.5 - .5 * Math.cos(p * Math.PI)));
      for (const { part, before } of a.layer) {
        part.matrix.multiplyMatrices(rot, before);
        part.matrixWorldNeedsUpdate = true;
      }
      if (p === 1) {
        this.state = advance(this.state, a.token);
        this.animation = null;
        this.placeState();
        finished = true;
      } else this.invalidate();
    }
    renderer.render(scene, camera);
    if (finished) a.resolve(true);
  }

  pickFace(event) {
    const rect = this.canvas.getBoundingClientRect();
    const mouse = new THREE.Vector2(2 * (event.clientX - rect.left) / rect.width - 1,
      1 - 2 * (event.clientY - rect.top) / rect.height);
    const picker = new THREE.Raycaster();
    picker.setFromCamera(mouse, this.studio.camera);
    const point = picker.ray.intersectBox(
      new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1)), new THREE.Vector3());
    if (!point) return;
    const size = Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z));
    const face = size === Math.abs(point.x) ? (point.x > 0 ? 'R' : 'L') :
      size === Math.abs(point.y) ? (point.y > 0 ? 'U' : 'D') : (point.z > 0 ? 'F' : 'B');
    const detail = { face, inverse: event.shiftKey };
    this.canvas.dispatchEvent(new CustomEvent('cubeface', { detail }));

  }

  bindGestures() {
    const canvas = this.canvas;
    const on = (name, fn, options = {}) => canvas.addEventListener(name, fn,
      { ...options, signal: this.events.signal });
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';
    on('contextmenu', e => e.preventDefault());
    on('webglcontextrestored', () => this.invalidate());
    on('pointerdown', event => {
      if (event.button > 2) return;
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, distance: 0 });
      if (this.pointers.size > 1) this.pointers.forEach(p => { p.distance = Infinity; });
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = 'grabbing';
    });
    const spacing = () => {
      const [a, b] = this.pointers.values();
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    on('pointermove', event => {
      const p = this.pointers.get(event.pointerId);
      if (!p) return;
      const dx = event.clientX - p.x, dy = event.clientY - p.y;
      const two = this.pointers.size === 2;
      const old = two ? spacing() : 0;
      p.x = event.clientX;
      p.y = event.clientY;
      p.distance += Math.hypot(dx, dy);
      if (two && old > 1) {
        this.zoom(spacing() / old);
      } else if (this.pointers.size === 1 && p.distance >= 4) {
        this.angle -= dx * .009;
        this.elevation = THREE.MathUtils.clamp(this.elevation + dy * .009, -1.48, 1.48);
        this.invalidate();
      }
    });
    const release = event => {
      const p = this.pointers.get(event.pointerId);
      this.pointers.delete(event.pointerId);
      if (this.pointers.size === 0) canvas.style.cursor = 'grab';
      if (p && event.type === 'pointerup' && p.distance < 5 && event.button === 0) this.pickFace(event);
    };
    on('pointerup', release);
    on('pointercancel', release);
    on('lostpointercapture', release);
    on('wheel', event => {
      event.preventDefault();
      this.zoom(Math.exp(-THREE.MathUtils.clamp(event.deltaY, -150, 150) * .0018));
    }, { passive: false });
  }

  dispose() {
    this.disposed = true;
    this.loadVersion++;
    this.cancelTurn();
    this.setHint('');
    if (this.frame) cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.events.abort();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
    this.selection.geometry.dispose();
    this.selection.material.dispose();
    this.studio.environment.dispose();
    this.studio.renderer.dispose();
  }
}

let pictureStudio;
function getPictureStudio() {
  if (!pictureStudio) {
    const canvas = document.createElement('canvas');
    pictureStudio = makeStudio(canvas, true);
  }
  return pictureStudio;
}

function drawSubject(data, piece = -1, slot = 0, twist = 0) {
  const full = piece < 0;
  const studio = getPictureStudio();
  const size = full ? 360 : 196;
  studio.renderer.setSize(size, size, false);
  const subject = new THREE.Group();
  if (full) {
    data.pieces.forEach(info => subject.add(pieceInstance(info)));
  } else {
    const part = pieceInstance(data.pieces[piece]);
    part.matrix.copy(poseMatrix(data, piece, slot, twist));
    part.matrixWorldNeedsUpdate = true;
    subject.add(part);
    subject.position.copy(v3(CORNERS[slot])).multiplyScalar(-.5);
  }
  studio.scene.add(subject);
  const dir = full ? direction(DEFAULT_YAW, DEFAULT_PITCH) : v3(CORNERS[slot]);
  aim(studio, dir, size, size, full ? 3.02 : 1.96);
  studio.renderer.render(studio.scene, studio.camera);
  studio.scene.remove(subject);
  return studio.renderer.domElement;
}

// Relative to a corner's outward diagonal, the 24 legal poses collapse to six
// screen rolls: the projected Y-up vectors identify the appropriate atlas cell.
function poseRoll(piece, slot, twist) {
  const target = v3(CORNERS[slot]).normalize();
  const home = v3(CORNERS[piece]).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const slotUp = up.clone().addScaledVector(target, -target.y).normalize();
  const homeUp = up.clone().addScaledVector(home, -home.y).normalize();
  const a = basisFor(piece, slot, twist);
  const landed = homeUp.applyMatrix3(new THREE.Matrix3().set(...a));
  const angle = Math.atan2(slotUp.clone().cross(landed).dot(target), slotUp.dot(landed));
  return (Math.round(angle * 3 / Math.PI) + 6) % 6;
}

const sheets = new Map();
function pictureSheet(id) {
  if (!sheets.has(id)) {
    const image = new Image();
    image.src = assetURL('./portraits/' + encodeURIComponent(id) + '-corners.webp');
    const job = image.decode().then(() => image).catch(error => {
      sheets.delete(id);
      throw error;
    });
    sheets.set(id, job);
  }
  return sheets.get(id);
}

export async function thumbnail(id, piece, slot, twist) {
  const roll = poseRoll(piece, slot, twist);
  const key = [id, piece, roll].join('/');
  if (!pictures.has(key)) {
    const promise = pictureSheet(id).then(image => {
      const canvas = document.createElement('canvas');
      const size = image.width / 6;
      canvas.width = canvas.height = size;
      canvas.getContext('2d').drawImage(image, roll * size, piece * size, size, size, 0, 0, size, size);
      return canvas.toDataURL('image/png');
    }).catch(error => {
      pictures.delete(key);
      throw error;
    });
    pictures.set(key, promise);
    if (pictures.size > 192) pictures.delete(pictures.keys().next().value);
  }
  return pictures.get(key);
}

// These two functions are used when baking new artwork from a changed model.
export async function renderPoseSheet(id) {
  const data = await modelData(id);
  const cols = 6;
  const atlas = document.createElement('canvas');
  atlas.width = 196 * cols;
  atlas.height = 196 * data.pieces.length;
  const ctx = atlas.getContext('2d');
  for (let piece = 0; piece < data.pieces.length; piece++) {
    const visited = new Set();
    for (const slot of PIECE_IDS) {
      for (let twist = 0; twist < 3; twist++) {
        const roll = poseRoll(piece, slot, twist);
        if (visited.has(roll)) continue;
        const picture = drawSubject(data, piece, slot, twist);
        ctx.drawImage(picture, roll * 196, piece * 196);
        visited.add(roll);
      }
    }
    if (visited.size !== cols) throw new Error('Missing orientations for ' + id + ', part ' + piece);
  }
  return atlas.toDataURL('image/webp', .94);
}

// Generated from the game geometry. The collection can display the portraits
// without loading the mesh and texture resources for every figure.
export async function portrait(id) {
  return assetURL('./portraits/' + encodeURIComponent(id) + '.webp');
}

export async function renderPortrait(id) {
  return drawSubject(await modelData(id)).toDataURL('image/webp', .94);
}
