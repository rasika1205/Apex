import * as THREE from 'three';
import { AGENTS } from '../../lib/agents';
import type { Agent } from '../../lib/agents';
import { getMode, watchMode } from '../../lib/mode';
import { inTurn } from '../../lib/turns';
import { unit } from '../../lib/unit';
import { approach, clamp, createPool, createStudio, disc, part, ring, settled, smooth } from '../kit';
import { MODELS } from '../models';
import type { ModelFrame } from '../models';
import { keepValid } from '../valid';
import { createDoor } from './door';
import { BEYOND, FIRE, REST, RISES, ROCKET, createLaunch } from './launch';
import { createLight } from './light';
import { isUpright, objectPlace, poseFor } from './poses';
import type { Pose } from './poses';
import { createPost } from './post';
import { createStaircase } from './ribbon';
import { AGENT_COUNT, DOOR, STEP_COUNT, around, landingAngle, landingStep, stepAtProgress, stepHeight } from './spiral';
import { createSilver, turnedLines } from './silver';
import { createGrain, createStone } from './stone';
import { getWorld, watchWorld } from './store';
import type { WorldState } from './store';
import { DAY, NIGHT, NOT_MIRRORED, createDistance, createDust, createHour, createMist, createSky, createSkyUniforms, createStars, createWater, setHour } from './surroundings';

/** Sharpness for fast graphics cards first; the scene moves down this list by itself when it runs slowly. */
const QUALITY = [
  { density: 1.5, pixels: 2.5e6, samples: 4, mirror: 0.62 },
  { density: 1.25, pixels: 1.8e6, samples: 4, mirror: 0.55 },
  { density: 1, pixels: 1.3e6, samples: 4, mirror: 0.45 },
  { density: 0.85, pixels: 0.95e6, samples: 4, mirror: 0.35 },
  { density: 0.75, pixels: 0.75e6, samples: 2, mirror: 0 },
];

const mix = THREE.MathUtils.lerp;

const landingOf = (view: WorldState['view']) => AGENTS.findIndex((agent) => agent.id === view);
const inApp = (view: WorldState['view']) => view === 'dashboard' || landingOf(view) >= 0;

interface Reports {
  /** The first picture is on the screen. */
  onReady: () => void;
  /** The browser took the graphics card away, for example after the laptop slept. */
  onLost: () => void;
}

/** Changes the canvas only when needed, because the page has to wait for the graphics card each time. */
const sizeCanvas = (renderer: THREE.WebGLRenderer, width: number, height: number, { density, pixels }: (typeof QUALITY)[number]) => {
  const ratio = Math.min(window.devicePixelRatio, density, Math.sqrt(pixels / (width * height)));
  const { width: across, height: down } = renderer.domElement;
  if (across !== Math.floor(width * ratio) || down !== Math.floor(height * ratio)) renderer.setDrawingBufferSize(width, height, ratio);
};

const createRenderer = (container: HTMLElement) => {
  const renderer = new THREE.WebGLRenderer({ antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // Asking for them takes time.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // Nothing that throws a shadow moves.
  container.append(renderer.domElement);
  // Both now, because the card takes long to answer when it has a lot to do.
  renderer.capabilities.getMaxAnisotropy();
  sizeCanvas(renderer, container.clientWidth || 1, container.clientHeight || 1, QUALITY[0]);
  return renderer;
};

/**
 * Builds everything in small pieces, so that the page can be read and scrolled meanwhile.
 * Gives a function that removes it all. Fails where WebGL is missing.
 */
export const createWorld = async (container: HTMLElement, { onReady, onLost }: Reports) => {
  const renderer = await inTurn(() => createRenderer(container));
  renderer.domElement.addEventListener('webglcontextlost', onLost);
  /** Does a piece of work when it is its turn, and gives the graphics card the time to finish it. */
  const piece = <Result>(work: () => Result | Promise<Result>) => inTurn(async () => {
    const result = await work();
    await settled(renderer);
    return result;
  });

  const post = createPost(renderer);
  const scene = new THREE.Scene();
  scene.environment = await piece(() => createStudio(renderer, 'gallery'));
  const evening = await piece(() => createStudio(renderer, 'sky'));
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400);
  camera.layers.enable(NOT_MIRRORED);

  /* ---------- Surroundings and light ---------- */

  const hour = createHour();
  const grain = await piece(() => createGrain(renderer));
  const fog = new THREE.FogExp2('#000000', 0.011);
  scene.fog = fog;
  const sky = createSkyUniforms(hour);
  const { dome, uniforms: skyUniforms } = createSky(sky, grain);
  const stars = createStars();
  const dust = createDust();
  const { mist, uniforms: mistUniforms } = createMist(hour, grain);
  const { water, uniforms: waterUniforms } = createWater(hour, sky, grain);
  water.getReflectionCamera(camera).layers.set(0);

  const bronze = new THREE.MeshStandardMaterial({ color: '#c08a55', roughness: 0.27, metalness: 1 });
  const stone = createStone({ color: '#d6cfc4', rough: 0.5, grain, around: evening });
  const silver = createSilver({ grain, around: evening, sky, rough: 0.3 });
  const toDoor = new THREE.Matrix4();
  const staircase = await piece(() => createStaircase({ grain, around: evening, sky, bronze, toDoor }));
  const distance = createDistance(staircase);
  scene.add(dome, stars.points, dust.points, water, mist, staircase.group, distance);

  const ambient = new THREE.HemisphereLight('#ffffff', '#000000', 1);
  ambient.color = hour.fill;
  ambient.groundColor = hour.ground;
  const key = new THREE.DirectionalLight('#ffffff', 1);
  key.color = hour.key;
  key.position.set(-9, 21, 12);
  key.target.position.set(0, 7, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 3.2;
  Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 11, bottom: -11, near: 2, far: 44 });
  scene.add(ambient, key, key.target);

  const { door, noon, update: updateDoor } = createDoor({ stone, bronze, grain, toDoor });
  const doorPlace = around(landingAngle(DOOR) + 0.12, 2.8, stepHeight(landingStep(DOOR)));
  door.position.set(doorPlace.x, doorPlace.y, doorPlace.z);
  door.rotation.y = Math.PI - landingAngle(DOOR); // Turned towards the last steps.
  door.updateMatrixWorld(true);
  toDoor.copy(door.matrixWorld).invert();
  scene.add(door);
  // Behind the door the sun rises where the camera looks at the end of the climb.
  const last = poseFor({ ...getWorld(), view: 'landing', progress: DOOR + 1 }, 1600, 900);
  const lastEye = around(last.angle, last.radius, last.height);
  noon.set(doorPlace.x - lastEye.x, doorPlace.y + 1.75 - lastEye.y, doorPlace.z - lastEye.z).transformDirection(toDoor);

  /* ---------- One object for each agent ---------- */

  const drum = turnedLines(disc(0.66, 0.16, 0.018).clone());
  const createStand = (agent: Agent, landing: number) => {
    const { x, y, z } = objectPlace(landing);
    const { object, update, nozzle } = MODELS[agent.model](agent.accent, 1);
    const turn = new THREE.Group();
    turn.add(object);
    turn.scale.setScalar(0.82);
    const stand = new THREE.Group();
    stand.position.set(x, y, z);
    const color = new THREE.Color(agent.accent);
    const shine = new THREE.MeshBasicMaterial({ color });
    const pool = createPool(agent.accent, 2.7, 0.2);
    pool.position.y = 0.006;
    const base = new THREE.Group();
    base.add(
      part(drum, silver, [0, 0.105, 0]),
      part(ring(0.662, 0.012), bronze, [0, 0.13, 0], [Math.PI / 2, 0, 0]),
      part(ring(0.625, 0.011), shine, [0, 0.014, 0], [Math.PI / 2, 0, 0])
    );
    stand.add(pool, turn, base);
    stand.traverse((child) => {
      if (!(child instanceof THREE.Mesh) || child === pool) return;
      child.receiveShadow = true;
      child.castShadow = child.parent === base; // The objects turn, and their shadow would stay behind.
    });
    scene.add(stand);
    const frame: ModelFrame = { time: landing * 3, delta: 0, energy: 0, busy: 0, done: 0, failed: 0, look: { x: 0, y: 0 } };
    return { turn, shine, pool, update, nozzle, frame, color, focus: 0, facing: 0, place: new THREE.Vector3(x, y + 1.15, z) };
  };
  const stands: ReturnType<typeof createStand>[] = [];
  for (const [landing, agent] of AGENTS.entries()) stands.push(await piece(() => createStand(agent, landing)));

  // Two lamps like in a photo studio for the object in focus: a soft one beside the camera, a thin one behind it.
  const front = new THREE.PointLight('#fff4e6', 0, 6, 1.6);
  const back = new THREE.PointLight('#ffffff', 0, 5, 1.6);
  const frontGoal = new THREE.Vector3();
  const backGoal = new THREE.Vector3();
  const across = new THREE.Vector3();
  const lampColor = new THREE.Color();
  scene.add(front, back);

  /* ---------- The light that climbs the stairs, and the engine that it lights ---------- */

  const launch = createLaunch(hour, grain);
  const climber = createLight(launch.mouth);
  scene.add(climber.group, ...launch.objects);
  let burning = false;
  let lifted = 0;
  let climbed = 0;
  let climbing = 0;
  let arrival = 0;
  const warm = new THREE.Color(1, 0.6, 0.32);
  const levels = new Float32Array(STEP_COUNT);

  /* ---------- State ---------- */

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let state = getWorld();
  let width = 0;
  let height = 0;
  let scale = 1;
  let pose: Pose | null = null;
  let goal: Pose | null = null;
  const speeds = {} as Record<keyof Pose, number>;
  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  let time = 0;
  let flightTime = 9;
  let quality = 0;
  let arrived = false; // The first flight, from the water up to the first screen, happens once.

  /** Eases in and out, and can change its goal in the middle of a move. */
  const spring = (name: keyof Pose, smoothing: number, delta: number) => {
    const omega = 2 / smoothing;
    const x = omega * delta;
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = pose![name] - goal![name];
    const push = ((speeds[name] ?? 0) + omega * change) * delta;
    speeds[name] = ((speeds[name] ?? 0) - omega * push) * decay;
    pose![name] = goal![name] + (change + push) * decay;
  };

  /** The rocket hovers while its agent works, and when the application is sent. */
  const works = () => state.view === AGENTS[ROCKET].id && (state.mood === 'busy' || state.mood === 'done');

  const stepGoal = () => {
    if (state.view === 'landing') {
      const step = stepAtProgress(state.progress);
      return step > landingStep(ROCKET) && step < BEYOND ? BEYOND : step;
    }
    if (works() && !burning) return FIRE;
    if (state.view === 'login' || state.view === 'signup' || state.view === 'reset') return state.filled;
    const landing = landingOf(state.view);
    return landing < 0 ? Math.round(climbed) : landingStep(landing); // The dashboard leaves the light where it was.
  };

  const focusOf = () => {
    if (state.view !== 'landing') return landingOf(state.view);
    const nearest = Math.round(state.progress) - 1;
    return nearest >= 0 && nearest < AGENT_COUNT ? nearest : -1;
  };

  const update = (delta: number) => {
    time += delta;
    const cut = reducedMotion.matches || !pose;
    goal = poseFor(state, width / scale, height / scale);
    if (state.view === 'landing' && focusOf() === ROCKET) {
      // The camera follows the rocket half of its way up.
      goal.y += lifted * RISES * 0.5;
      goal.height += lifted * RISES * 0.5;
    }
    if (cut) {
      pose = { ...goal };
      if (!arrived && state.view === 'landing' && state.progress < 0.3 && !reducedMotion.matches) {
        pose.radius += 13;
        pose.height = 0.7;
        pose.y -= isUpright(width, height) ? 2 : 4.4; // The text above the stairs stays free.
        pose.angle -= 0.5;
        flightTime = -0.6;
      }
      arrived = true;
    } else {
      // Turn the short way round.
      pose!.angle += Math.PI * 2 * Math.round((goal.angle - pose!.angle) / (Math.PI * 2));
      const smoothing = state.view === 'landing' && flightTime > 3 ? 0.42 : flightTime < 0 ? 1.5 : 1.05;
      (Object.keys(goal) as (keyof Pose)[]).forEach((name) => spring(name, smoothing, delta));
    }
    flightTime += delta;
    eased.x = approach(eased.x, pointer.x, 2.2, delta);
    eased.y = approach(eased.y, pointer.y, 2.2, delta);

    /* Camera. On long flights it swings outwards, away from the steps. */
    const now = pose!;
    const way = cut ? 0 : Math.abs(goal.height - now.height) + Math.abs(goal.angle - now.angle) * 2;
    const drift = cut ? 0 : 1;
    const eye = around(
      now.angle + eased.x * 0.045 + Math.sin(time * 0.17) * 0.012 * drift,
      now.radius + Math.min(5, way * 0.3),
      now.height + eased.y * 0.24 + Math.sin(time * 0.26) * 0.05 * drift
    );
    camera.position.set(eye.x, Math.max(0.45, eye.y), eye.z);
    camera.lookAt(now.x, now.y, now.z);
    camera.fov = now.fov;
    camera.setViewOffset(width, height, -now.shiftX * width, -now.shiftY * height, width, height);

    /* The colours of sky and light, for light or dark mode */
    const day = getMode() === 'light' ? 1 : 0;
    sky.uDay.value = day;
    setHour(hour, now.dawn, day ? DAY : NIGHT);
    // The bright side of the sky stays behind what the camera looks at.
    sky.uSide.value.set(now.x - camera.position.x, now.z - camera.position.z).normalize();
    fog.color.copy(hour.horizon).lerp(hour.middle, 0.5);
    fog.density = mix(0.011, 0.0055, day); // A clear day: the air hides little.
    stone.envMapIntensity = mix(0.35 + now.dawn * 0.75, 1.25, day);
    [silver, staircase.silver].forEach((metal) => {
      metal.envMapIntensity = mix(1, 0.55, day);
      metal.metalness = mix(1, 0.62, day); // Fine scratches scatter the sunlight, so shadows show.
    });
    scene.environmentIntensity = mix(0.9, 0.8, day);
    stars.uniforms.uOpacity.value = Math.max(0, 1 - now.dawn * 1.35) * (1 - day);
    dust.uniforms.uOpacity.value = (0.5 + now.dawn * 0.5) * (1 - day * 0.6);
    // In light mode the picture needs less help: less glow around bright things and lighter corners.
    post.settings.uGlowing.value = mix(0.32, 0.16, day);
    post.settings.uCorners.value = mix(0.4, 0.16, day);
    post.settings.uExposure.value = mix(1, 1.3, day);
    mistUniforms.uAmount.value = (1 - smooth((camera.position.y - 5) / 7) * 0.85) * mix(1, 0.3, day); // From above it would look like small clouds.
    // Behind the page titles of the app only their lower ends would show, so they step back there.
    staircase.far.value = approach(staircase.far.value, inApp(state.view) ? 0 : 1, 2.4, cut ? 99 : delta);
    distance.visible = staircase.far.value > 0.01;
    [stars.uniforms, dust.uniforms, waterUniforms, skyUniforms, mistUniforms, post.settings].forEach((uniforms) => (uniforms.uTime.value = time));

    /* The light glides from step to step; on long ways it hurries. */
    const target = stepGoal();
    if (cut) climbed = target;
    const gap = target - climbed;
    // It takes its time to light the engine, unless it is far behind.
    const lighting = climbed > landingStep(ROCKET) - 0.05 && climbed < FIRE;
    const speed = lighting ? clamp(1.55 + (Math.abs(gap) - 4) * 0.9, 1.55, 30) : clamp(Math.abs(gap) * 2.2, 2.6, 30);
    const before = climbed;
    climbed = Math.abs(gap) < 0.002 ? target : climbed + Math.sign(gap) * Math.min(Math.abs(gap), speed * delta * smooth(Math.abs(gap) * 1.4 + 0.15));
    climbing = delta ? (climbed - before) / delta : 0;
    burning = state.view === 'landing' ? climbed >= FIRE : works() && (burning || Math.abs(climbed - FIRE) < 0.05);
    const flight = launch.move(burning, delta, cut);
    lifted = flight.lift;
    climber.update({ step: climbed, speed: climbing, time: cut ? 0 : time, delta, still: cut, day, flash: flight.flash });

    /* Lamps of the steps: on up to the light. On the first screen all of them glow, and a wave shows the way up. */
    const start = state.view === 'landing' ? smooth(1 - state.progress * 1.6) : 0;
    const opening = clamp((flightTime + 0.6) * 46 - 4, 0, 200); // During the first flight the lamps go on one after the other.
    const wave = start > 0.2 && !cut ? ((time * 13) % (STEP_COUNT + 50)) - 6 : -99;
    for (let step = 0; step < STEP_COUNT; step++) {
      const reached = step <= climbed + 0.4;
      const lit = flightTime < 3 && step > opening ? 0 : 1;
      const wanted = Math.max(reached ? 1.5 : 0.16, start * 1.35) * lit;
      levels[step] = cut ? wanted : approach(levels[step], wanted, 5, delta);
      const pulse = Math.exp(-((step - wave) ** 2) / 9) * 0.95 * start;
      staircase.shine(step, warm, Math.min(2.4, levels[step] + pulse));
    }
    staircase.commit();
    arrival = approach(arrival, state.view === 'dashboard' ? 1 : smooth((climbed - 71) / 8), 1.6, cut ? 99 : delta);
    updateDoor(cut ? 0 : time, arrival);

    /* The agents: only the one in focus moves and answers to its page. */
    const focus = focusOf();
    stands.forEach((stand, index) => {
      const chosen = index === focus;
      const { frame } = stand;
      const mood = chosen ? state.mood : 'idle';
      const ease = cut ? 99 : delta;
      stand.focus = approach(stand.focus, chosen ? 1 : 0, 3, ease);
      stand.shine.color.copy(stand.color).multiplyScalar(0.7 + stand.focus * 1.5);
      stand.pool.material.opacity = 0.1 + stand.focus * 0.16;
      frame.delta = delta;
      frame.time += delta;
      frame.energy = approach(frame.energy, chosen && mood === 'idle' ? 0.3 : 0, 3, ease);
      frame.busy = approach(frame.busy, mood === 'busy' ? 1 : 0, 4, ease);
      frame.done = approach(frame.done, mood === 'done' ? 1 : 0, 3, ease);
      frame.failed = approach(frame.failed, mood === 'failed' ? 1 : 0, 5, ease);
      frame.look.x = eased.x;
      frame.look.y = eased.y;
      if (index === ROCKET) frame.flight = flight;
      stand.update?.(frame);
      // The objects turn towards the camera, a little later than it moves.
      const facing = Math.atan2(camera.position.x - stand.place.x, camera.position.z - stand.place.z);
      stand.facing += Math.PI * 2 * Math.round((facing - stand.facing) / (Math.PI * 2));
      stand.facing = approach(stand.facing, facing, 2.4, ease);
      stand.turn.position.y = index === ROCKET ? REST + flight.lift * RISES : 1.22 + Math.sin(frame.time * 0.9) * 0.035 + frame.done * 0.12;
      stand.turn.rotation.y = stand.facing + Math.sin(frame.time * 0.42) * 0.26 + eased.x * 0.22 + Math.sin(frame.time * 30) * 0.05 * frame.failed;
    });
    launch.burn(stands[ROCKET].nozzle!, { time, delta, day });
    const follow = cut ? 1 : 1 - Math.exp(-3.5 * delta);
    if (focus >= 0) {
      const { place, color } = stands[focus];
      frontGoal.copy(camera.position).sub(place).setY(0).normalize();
      across.set(-frontGoal.z, 0, frontGoal.x);
      backGoal.copy(place).addScaledVector(frontGoal, -1.5).addScaledVector(across, 1.3);
      backGoal.y += 1.1;
      frontGoal.multiplyScalar(2).add(place).addScaledVector(across, -1.5);
      frontGoal.y += 1.5;
      front.position.lerp(frontGoal, follow);
      back.position.lerp(backGoal, follow);
      back.color.lerp(lampColor.set('#ffffff').lerp(color, 0.55), follow);
    }
    front.intensity = approach(front.intensity, focus >= 0 ? 5.5 : 0, 3.5, cut ? 9 : delta);
    back.intensity = approach(back.intensity, focus >= 0 ? 10 : 0, 3.5, cut ? 9 : delta);
  };

  /* ---------- Drawing ---------- */

  const drawMirror = water.onBeforeRender;
  const applyQuality = () => {
    const { samples, mirror } = QUALITY[quality];
    sizeCanvas(renderer, width, height, QUALITY[quality]);
    const { width: across, height: down } = renderer.domElement;
    post.resize(across, down, samples);
    climber.resize(down);
    waterUniforms.uMirror.value = mirror ? 1 : 0;
    water.onBeforeRender = mirror ? drawMirror : () => undefined;
    const scale = Math.max(0.1, mirror);
    water.getRenderTarget().setSize(Math.round(width * scale), Math.round(height * scale));
    stars.uniforms.uScale.value = dust.uniforms.uScale.value = renderer.getPixelRatio();
  };

  /* The time from frame to frame decides about the quality: half of 40 frames must be slow, so that a page
     being built or a busy moment does not count. With time to spare, the scene tries a sharper picture again. */
  const WATCHED = 40;
  let intervals: number[] = [];
  let skipped = 40;
  let relaxed = 0;
  let attempts = 2;
  let atBest = 0; // The usual time at the best quality.
  let saving = false;
  const watchSpeed = (delta: number) => {
    if (saving || delta > 0.2) return; // A window in the background is not a slow computer.
    if (skipped > 0) {
      skipped -= 1;
      return;
    }
    if (intervals.push(delta) < WATCHED) return;
    const usual = intervals.sort((a, b) => a - b)[WATCHED / 2];
    intervals = [];
    if (quality === 0) atBest = usual;
    if (quality === QUALITY.length - 1 && usual > atBest * 0.9 && usual < 0.036) {
      // Much less work and still 30 pictures a second: that is how browsers save energy, so the best quality costs nothing.
      saving = true;
      quality = 0;
      applyQuality();
      return;
    }
    relaxed = usual < 0.0175 ? relaxed + 1 : 0;
    const change = usual > 0.045 ? 2 : usual > 0.0235 ? 1 : relaxed > 4 && attempts > 0 ? -1 : 0;
    const next = clamp(quality + change, 0, QUALITY.length - 1);
    if (next === quality) return;
    if (next < quality) attempts -= 1;
    quality = next;
    relaxed = 0;
    skipped = 6;
    applyQuality();
  };

  let ready = false; // Not before all shaders are built: that would freeze the page for a moment.
  let frame = 0;
  let previous = 0;
  let lastDrawn = 0;
  let lastMove = 0;

  const draw = (delta: number) => {
    update(delta);
    post.draw(scene, camera);
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // When nothing much happens, half the frames are enough and the laptop stays cool.
    const calm = flightTime > 4 && !climbing && now - lastMove > 1500 && !(launch.alive() && focusOf() === ROCKET);
    if (calm && now - lastDrawn < 31) {
      previous = now;
      return;
    }
    const delta = Math.min(0.05, (calm ? now - lastDrawn : now - previous) / 1000);
    if (!calm) watchSpeed((now - previous) / 1000);
    previous = now;
    lastDrawn = now;
    draw(delta);
  };

  const run = () => {
    cancelAnimationFrame(frame);
    if (!ready || !width || !height || document.hidden) return;
    if (reducedMotion.matches) {
      frame = requestAnimationFrame(() => draw(0));
      return;
    }
    previous = lastDrawn = performance.now();
    frame = requestAnimationFrame(loop);
  };

  // In the same moment as the page, so that the light can spread over both.
  const stopMode = watchMode(() => {
    lastMove = performance.now();
    if (ready && width) draw(0);
  });
  const stopWatching = watchWorld(() => {
    const next = getWorld();
    if (next.view !== state.view) {
      flightTime = 0;
      intervals = [];
      skipped = Math.max(skipped, 30);
    }
    lastMove = performance.now();
    state = next;
    if (reducedMotion.matches) run();
  });

  const fit = () => {
    const [across, down] = [container.clientWidth, container.clientHeight];
    if (!across || !down || (across === width && down === height && scale === unit())) return;
    const bar = across === width && Math.abs(down - height) < 160; // The address bar of a phone comes and goes.
    [width, height, scale] = [across, down, unit()];
    camera.aspect = width / height;
    applyQuality();
    if (!ready) return;
    if (!bar) pose = null; // A new window size is not a journey.
    draw(0); // At once, because the new size has cleared the canvas.
    run();
  };
  fit();
  const resize = new ResizeObserver(fit);
  resize.observe(container);

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    lastMove = performance.now();
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('visibilitychange', run);
  reducedMotion.addEventListener('change', run);

  let removed = false;

  /** An object's first picture takes long, because its shape goes to the graphics card. So each one is drawn once before anybody sees it. */
  const warmUp = async () => {
    const parts = scene.children.filter((child) => !child.getObjectsByProperty('isLight', true).length);
    const show = (chosen?: THREE.Object3D) => parts.forEach((one) => { one.visible = !chosen || one === chosen; });
    for (const one of parts) {
      await piece(() => {
        if (removed) return;
        show(one);
        renderer.shadowMap.needsUpdate = true;
        post.begin();
        renderer.render(scene, camera);
      });
    }
    show();
    renderer.shadowMap.needsUpdate = true;
  };

  const start = async () => {
    keepValid(scene);
    await inTurn(() => {
      const finish = post.prepare();
      post.begin();
      return Promise.all([finish, renderer.compileAsync(scene, camera)]);
    }).catch(() => undefined);
    if (width && !removed) {
      update(0);
      await warmUp();
      await piece(() => !removed && draw(0));
    }
    if (removed || renderer.getContext().isContextLost()) return;
    ready = true;
    run();
    onReady();
  };
  start();

  return () => {
    removed = true;
    renderer.domElement.removeEventListener('webglcontextlost', onLost);
    cancelAnimationFrame(frame);
    stopWatching();
    stopMode();
    resize.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('visibilitychange', run);
    reducedMotion.removeEventListener('change', run);
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
};
