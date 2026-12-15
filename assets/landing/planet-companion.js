import * as T from '../../planet-gallery/vendor/three.module.min.js';
import { GLTFLoader } from '../../planet-gallery/vendor/GLTFLoader.js';

function fitZoom(model, camera, zoom) {
  model.updateWorldMatrix(true, true);
  let halfW = 0;
  let halfH = 0;
  model.traverseVisible((object) => {
    if (!object.isMesh || !object.geometry?.attributes?.position) return;
    const m = object.matrixWorld.elements;
    const points = object.geometry.attributes.position.array;
    const ox = m[12] - camera.position.x;
    const oy = m[13] - camera.position.y;
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i];
      const y = points[i + 1];
      const z = points[i + 2];
      halfW = Math.max(halfW, Math.abs(m[0] * x + m[4] * y + m[8] * z + ox));
      halfH = Math.max(halfH, Math.abs(m[1] * x + m[5] * y + m[9] * z + oy));
    }
  });
  return Math.min(
    zoom,
    0.947 * camera.top / Math.max(halfH, 0.0001),
    0.947 * camera.right / Math.max(halfW, 0.0001)
  );
}

export async function mountPlanetCompanion({ canvas, modelUrl, onAction }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);

  const scene = new T.Scene();
  const pivot = new T.Group();
  scene.add(pivot);
  scene.add(new T.HemisphereLight(0xfff8ff, 0xd9c4ff, 1.5));

  const addLight = (color, power, x, y, z) => {
    const lamp = new T.DirectionalLight(color, power);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  };
  addLight(0xffefdf, 1.91, -4, 6, 4);
  addLight(0xffd7a6, 2.45, -4, 3, -3);
  addLight(0xaaa6ff, 3.28, 3, 2, -4);
  addLight(0xdeeaff, 0.82, 4, 1, 3);

  const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 50);
  camera.position.set(0, 0.055, 8);
  camera.lookAt(0, 0, 0);
  const ray = new T.Raycaster();
  const loader = new GLTFLoader();
  const baseY = 0.10;
  const liftOffset = 0.12;

  let model = null;
  let mixer = null;
  let idle = null;
  let action = null;
  let serial = 0;
  let yaw = 0;
  let pitch = 0;
  let drag = null;
  let before;
  let liftCurrent = 0;
  let liftTarget = 0;
  let disposed = false;

  function clearCurrentModel() {
    if (mixer) {
      mixer.stopAllAction();
      if (model) mixer.uncacheRoot(model);
      mixer = null;
    }
    if (model) {
      const geometries = new Set();
      const materials = new Set();
      model.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) {
          const list = Array.isArray(object.material) ? object.material : [object.material];
          list.forEach((material) => materials.add(material));
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => {
        for (const key of Object.keys(material)) {
          const value = material[key];
          if (value && value.isTexture) value.dispose();
        }
        material.dispose();
      });
      pivot.remove(model);
    }
    model = null;
    idle = null;
    action = null;
    yaw = 0;
    pitch = 0;
    drag = null;
    before = undefined;
    liftCurrent = 0;
    liftTarget = 0;
    pivot.position.y = baseY;
  }

  async function loadModel(url) {
    const ticket = ++serial;
    const gltf = await loader.loadAsync(url);
    if (disposed || ticket !== serial) return false;
    clearCurrentModel();
    model = gltf.scene;
    pivot.add(model);
    mixer = new T.AnimationMixer(model);
    const clips = gltf.animations || [];
    idle = clips[0] ? mixer.clipAction(clips[0]) : null;
    if (idle) idle.play();
    action = clips[1] ? mixer.clipAction(clips[1]).setLoop(T.LoopOnce, 1) : null;
    fit();
    draw(performance.now());
    before = undefined;
    return true;
  }

  function fit() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = w / h;
    const base = 1.5;
    camera.top = base;
    camera.bottom = -base;
    camera.right = base * ratio;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)));
    renderer.setSize(w, h, false);
  }

  function draw(time) {
    if (disposed) return;
    const delta = before === undefined ? 0 : Math.min((time - before) / 1000, 0.1);
    before = time;
    if (mixer) mixer.update(delta);
    const liftEase = delta > 0 ? Math.min(1, delta * 10) : 0;
    liftCurrent += (liftTarget - liftCurrent) * liftEase;
    pivot.position.y = baseY + liftCurrent;
    if (model) {
      pivot.rotation.set(pitch, yaw, 0);
      const side = Math.abs(Math.sin(yaw));
      const vertical = Math.abs(Math.sin(pitch));
      camera.zoom = fitZoom(model, camera, 0.68 / (1 + 0.39 * vertical + 0.084 * side));
      camera.updateProjectionMatrix();
    }
    renderer.render(scene, camera);
  }

  function playAction() {
    if (!action || action.isRunning()) return false;
    action.reset().play();
    if (typeof onAction === 'function') onAction();
    return true;
  }

  function hit(event) {
    if (!model) return false;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    ray.setFromCamera({
      x: 2 * (event.clientX - rect.left) / rect.width - 1,
      y: 1 - 2 * (event.clientY - rect.top) / rect.height
    }, camera);
    return ray.intersectObject(model, true).length > 0;
  }

  function rotate(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6) drag.moved = true;
    if (!drag.moved) return;
    const scale = 4.6 / Math.min(canvas.clientWidth, canvas.clientHeight);
    yaw = drag.yaw + dx * scale;
    pitch = T.MathUtils.clamp(drag.pitch + dy * scale, -1.05, 1.05);
  }

  function onPointerDown(event) {
    if (drag || !event.isPrimary || event.button !== 0) return;
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      yaw,
      pitch,
      moved: false,
      inside: hit(event)
    };
    if (event.isTrusted) canvas.setPointerCapture(event.pointerId);
  }

  function onPointerUp(event) {
    if (!drag || drag.id !== event.pointerId) return;
    rotate(event);
    if (!drag.moved && drag.inside && hit(event)) playAction();
    drag = null;
  }

  function onPointerCancel(event) {
    if (drag?.id === event.pointerId) drag = null;
  }

  function onKeyDown(event) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) playAction();
      return;
    }
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    if (event.key === 'ArrowRight') yaw += 0.16;
    if (event.key === 'ArrowLeft') yaw -= 0.16;
    if (event.key === 'ArrowUp') pitch = Math.max(-1.05, pitch - 0.12);
    if (event.key === 'ArrowDown') pitch = Math.min(1.05, pitch + 0.12);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', rotate);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('lostpointercapture', onPointerCancel);
  canvas.addEventListener('keydown', onKeyDown);

  const observer = new ResizeObserver(() => {
    fit();
    if (!disposed) draw(performance.now());
  });
  observer.observe(canvas);

  pivot.position.y = baseY;
  fit();
  await loadModel(modelUrl);
  renderer.setAnimationLoop(draw);

  return {
    playAction,
    setLifted(lifted) {
      liftTarget = lifted ? liftOffset : 0;
    },
    switchModel(url) {
      return loadModel(url);
    },
    resize() {
      fit();
      if (!disposed) draw(performance.now());
    },
    getState() {
      return {
        yaw,
        pitch,
        actionRunning: Boolean(action?.isRunning()),
        lift: Number(liftCurrent.toFixed(3)),
        ready: Boolean(model)
      };
    },
    dispose() {
      disposed = true;
      serial += 1;
      renderer.setAnimationLoop(null);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', rotate);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('lostpointercapture', onPointerCancel);
      canvas.removeEventListener('keydown', onKeyDown);
      clearCurrentModel();
      renderer.dispose();
    }
  };
}
