import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * The crew around the companion: four small agents that assemble it when the
 * page opens, then split up. Two build a rocket behind it, launch it and start
 * the next one; the other two keep fitting the companion with upgrades. When it
 * flies off down the page the rocket is packed away and all four go along.
 *
 * Everything anybody carries is an "item" with a progress k: 0 is not there
 * yet, 1 is in place, and in between it is on its way. Agents only move k; the
 * <Part> wrappers turn it into a position, so no React state changes per frame.
 */

const SHELL = '#2a1f24';
const BURGUNDY = '#6e1f35';
const ROSE = '#f2bcc8';
const OCHRE = '#d6963c';
const AGENT_COLOURS = ['#b23a58', OCHRE, '#d98397', '#8a5a44'];
const FINISHES = ['#b23a58', OCHRE, '#e0a3b1', '#8a5a44', '#c9b8ae'];

// `at` is where the item ends up, in the companion's space, and is where the
// agents aim; `from` is how far away it appears; `after` must be nearly in
// place before anyone fetches it.
const BODY = {
  torso: { at: [0, -0.08, 0], from: [-1.1, 0.5, 0.5] },
  leftLeg: { at: [-0.23, -0.75, 0], from: [-0.9, -0.2, 0.4], after: 'torso' },
  rightLeg: { at: [0.23, -0.75, 0], from: [0.9, -0.2, 0.4], after: 'torso' },
  leftArm: { at: [-0.55, -0.1, 0.1], from: [-0.7, 0.4, 0.3], after: 'torso' },
  rightArm: { at: [0.55, -0.1, 0.1], from: [0.7, 0.4, 0.3], after: 'torso' },
  head: { at: [0, 0.78, 0], from: [0.9, 0.5, 0.5], after: 'torso' },
  antenna: { at: [0, 1.4, 0], from: [-0.7, 0.35, 0.2], after: 'head' },
  ring: { at: [0, 0.6, 0], from: [0, -0.5, 0.9], after: 'head' },
};

const ROCKET_POS = [1.5, -0.95, -1];
const inRocket = (y) => [ROCKET_POS[0], ROCKET_POS[1] + y, ROCKET_POS[2]];
const ROCKET = {
  engine: { at: inRocket(0.08), from: [0.35, 0.7, 0.4] },
  lower: { at: inRocket(0.36), from: [-0.5, 0.9, 0.3], after: 'engine' },
  upper: { at: inRocket(0.72), from: [0.35, 0.8, 0.4], after: 'lower' },
  nose: { at: inRocket(1.05), from: [-0.4, 0.7, 0.3], after: 'upper' },
  fins: { at: inRocket(0.2), from: [0.3, 0.4, 0.8], after: 'nose' },
};

const UPGRADES = {
  jetpack: { at: [0, 0.15, -0.42], from: [-1.1, 0.3, 0.2] },
  headphones: { at: [0, 0.9, 0], from: [-0.8, 0.7, 0.4] },
  core: { at: [0, 0.1, 0.34], from: [-1.0, -0.2, 0.6] },
  shoulders: { at: [0, 0.25, 0.05], from: [-1.1, 0.4, 0.5] },
  glasses: { at: [0, 0.83, 0.5], from: [-1.0, 0.2, 0.5] },
  belt: { at: [0, -0.34, 0], from: [-1.0, -0.5, 0.5] },
  scarf: { at: [0, 0.32, 0], from: [-1.0, 0.1, 0.6] },
  dish: { at: [0.33, 1.28, 0], from: [-0.5, 0.45, 0.3] },
};

// Where each agent waits. The first two look after the companion, the last
// two after the rocket.
const HOMES = [[-1.45, 1.15, 0.2], [-1.5, -0.35, 0.3], [1.6, 0.95, -0.6], [0.95, -1.15, 0.4]];
// Closer in, for flying in the margin.
const FORMATION = [[-1.05, 1.25, 0.2], [-1.1, -0.55, 0.3], [1.05, 1.05, 0.1], [1.1, -0.75, 0.3]];
const isRocketCrew = (i) => i > 1;

const UPGRADE_PAUSE = 5;
const QUICK = { remove: 0.5, fetch: 0.35, carry: 0.8, weld: 0.45 };
const STEADY = { remove: 0.8, fetch: 0.6, carry: 1.3, weld: 1.2 };
const NEXT_PHASE = { remove: 'fetch', fetch: 'carry', carry: 'weld', weld: null };

const ease = (k) => k * k * (3 - 2 * k);

function makeWorkshop() {
  const items = {};
  for (const [name, spec] of Object.entries({ ...BODY, ...ROCKET, ...UPGRADES })) {
    items[name] = {
      ...spec,
      k: 0,
      claimed: false,
      at: new THREE.Vector3(...spec.at),
      from: new THREE.Vector3(...spec.from),
      material: UPGRADES[name]
        ? new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.2 })
        : null,
    };
  }
  return {
    items,
    agents: HOMES.map((home) => ({ pos: new THREE.Vector3(...home), job: null })),
    delay: 0.6,
    // Seconds since the last body part went on; null while still building.
    awake: null,
    upgradeIn: 2.5,
    upgradeCount: 0,
    launch: null,
    rocketIn: 0.5,
    // Seconds the companion stays pleased with an upgrade it just got.
    pleased: 0,
    // Set by the companion: jetpack flame, 0 is off.
    thrust: 0,
    // Whether it has left the hero for the margin.
    flying: false,
  };
}

export function useWorkshop() {
  const ref = useRef(null);
  if (!ref.current) ref.current = makeWorkshop();
  return ref.current;
}

/** Wraps a piece so that it sits wherever its item's progress says. */
export function Part({ shop, name, children }) {
  const node = useRef();
  const item = shop.items[name];
  useFrame(() => {
    const away = 1 - ease(item.k);
    node.current.visible = item.k > 0;
    node.current.position.copy(item.from).multiplyScalar(away);
    node.current.scale.setScalar(Math.min(1, 0.05 + item.k * 4));
  });
  return <group ref={node} visible={false}>{children}</group>;
}

const ready = (shop, item) =>
  !item.claimed && item.k === 0 && (!item.after || shop.items[item.after].k > 0.7);

function give(agent, item, pace, phase = 'fetch') {
  item.claimed = true;
  agent.job = { item, pace, phase, t: 0 };
}

/** Packs the rocket away and makes sure the jetpack is on, for the flight. */
function prepareFlight(shop, dt) {
  const { items, agents } = shop;
  for (const name of Object.keys(ROCKET)) {
    items[name].k = 0;
    items[name].claimed = false;
  }
  shop.launch = null;
  shop.rocketIn = 1;

  const { jetpack } = items;
  agents.forEach((a, i) => {
    if (isRocketCrew(i) || a.job?.item === jetpack) a.job = null;
  });
  if (!jetpack.finish) {
    jetpack.finish = FINISHES[0];
    jetpack.material.color.set(jetpack.finish);
  }
  jetpack.claimed = true;
  jetpack.k = Math.min(1, jetpack.k + dt * 3);
}

/** Hands out work, and moves the workshop on by dt seconds. */
function advance(shop, dt) {
  const { items, agents } = shop;
  if (shop.delay > 0) {
    shop.delay -= dt;
    return;
  }

  // --- building the companion --------------------------------------------
  if (shop.awake === null) {
    for (const name of Object.keys(BODY)) {
      if (!ready(shop, items[name])) continue;
      const side = Math.sign(items[name].from.x);
      const free = agents.filter((a) => !a.job);
      const agent = free.find((a) => Math.sign(a.pos.x) === side) || free[0];
      if (agent) give(agent, items[name], QUICK);
    }
    if (Object.keys(BODY).every((n) => items[n].k === 1) && agents.every((a) => !a.job)) {
      shop.awake = 0;
    }
  } else {
    shop.awake += dt;
    shop.pleased = Math.max(0, shop.pleased - dt);

    if (shop.flying) prepareFlight(shop, dt);

    // --- the rocket ------------------------------------------------------
    const stages = Object.keys(ROCKET).map((n) => items[n]);
    if (shop.flying) {
      // Nothing to build on in the air.
    } else if (shop.launch !== null) {
      shop.launch += dt;
      if (shop.launch > 3.2) {
        stages.forEach((s) => { s.k = 0; s.claimed = false; });
        shop.launch = null;
        shop.rocketIn = 1.5;
      }
    } else if (shop.rocketIn > 0) {
      shop.rocketIn -= dt;
    } else {
      const next = stages.find((s) => ready(shop, s));
      const agent = agents.find((a, i) => isRocketCrew(i) && !a.job);
      if (next && agent) give(agent, next, STEADY);
      if (stages.every((s) => s.k === 1) && agents.every((a, i) => !isRocketCrew(i) || !a.job)) {
        shop.launch = 0;
      }
    }

    // --- upgrades --------------------------------------------------------
    // One carries, the other helps. Once every upgrade is on, the oldest is
    // taken off and comes back in another finish, so the work never ends.
    const [lead, helper] = agents;
    if (!lead.job && !helper.job) {
      shop.upgradeIn -= dt;
      if (shop.upgradeIn <= 0) {
        const names = Object.keys(UPGRADES);
        // Never take the jetpack off in the air.
        if (shop.flying && names[shop.upgradeCount % names.length] === 'jetpack') shop.upgradeCount += 1;
        const item = items[names[shop.upgradeCount % names.length]];
        item.finish = FINISHES[(shop.upgradeCount + Math.floor(shop.upgradeCount / names.length)) % FINISHES.length];
        const phase = item.k === 1 ? 'remove' : 'fetch';
        if (phase === 'fetch') item.material.color.set(item.finish);
        give(lead, item, STEADY, phase);
        helper.job = { ...lead.job, helping: true };
        shop.upgradeCount += 1;
        shop.upgradeIn = UPGRADE_PAUSE;
      }
    }
  }

  // --- everyone's current job --------------------------------------------
  for (const agent of agents) {
    const { job } = agent;
    if (!job) continue;
    job.t += dt;
    const p = Math.min(1, job.t / job.pace[job.phase]);
    if (!job.helping) {
      if (job.phase === 'carry') job.item.k = Math.max(0.001, p);
      if (job.phase === 'remove') job.item.k = 1 - p;
    }
    if (p < 1) continue;
    if (job.phase === 'remove' && !job.helping) job.item.material.color.set(job.item.finish);
    job.phase = NEXT_PHASE[job.phase];
    job.t = 0;
    if (!job.phase) {
      agent.job = null;
      if (job.item.material) shop.pleased = 1.8;
    }
  }
}

/** Reduced motion: everything finished, everyone at rest. */
function finish(shop) {
  for (const [name, item] of Object.entries(shop.items)) {
    item.k = UPGRADES[name] ? 0 : 1;
    item.claimed = !UPGRADES[name];
  }
  shop.agents.forEach((a, i) => { a.job = null; a.pos.set(...HOMES[i]); });
  shop.awake = shop.awake ?? 10;
  shop.launch = null;
  shop.upgradeCount = 0;
}

const UP = new THREE.Vector3(0, 1, 0);

function Agent({ shop, index, reduced, flight }) {
  const agent = shop.agents[index];
  const colour = AGENT_COLOURS[index];
  const body = useRef();
  const rotor = useRef();
  const beam = useRef();
  const spark = useRef();
  const tmp = useMemo(() => ({ goal: new THREE.Vector3(), hold: new THREE.Vector3(), aim: new THREE.Vector3(), prevX: agent.pos.x }), [agent]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const { job } = agent;
    const { goal, hold, aim } = tmp;

    beam.current.visible = spark.current.visible = false;
    if (reduced) {
      body.current.position.copy(agent.pos);
      body.current.rotation.set(0, 0, 0);
      return;
    }

    if (job) {
      const { item, phase, helping } = job;
      // Work from the side the item came from; the helper takes the other.
      hold.copy(item.from).normalize().multiplyScalar(0.55);
      if (helping) hold.set(-hold.x * 1.7, hold.y - 0.15, hold.z);
      const away = helping || phase === 'weld' ? 0 : 1 - ease(item.k);
      aim.copy(item.at).addScaledVector(item.from, away);
      goal.copy(aim).add(hold);
      if (phase === 'weld') {
        goal.x += Math.sin(t * 5 + index) * 0.05;
        goal.y += Math.cos(t * 4 + index) * 0.04;
      }
    } else {
      goal.set(...(shop.flying ? FORMATION : HOMES)[index]);
      goal.x += Math.sin(t * 0.7 + index * 2) * 0.1;
      goal.y += Math.sin(t * 1.3 + index * 1.7) * 0.1;
    }
    // At speed the crew strings out behind.
    goal.y += flight.v * flight.p * (0.2 + index * 0.08);
    // Keep inside the frame, or an agent is cut off by the canvas edge.
    goal.x = THREE.MathUtils.clamp(goal.x, -1.72, 1.8);
    goal.y = THREE.MathUtils.clamp(goal.y, -1.4, 2.05);
    agent.pos.lerp(goal, 1 - Math.exp(-(job ? 9 : 3) * dt));

    const vx = dt > 0 ? (agent.pos.x - tmp.prevX) / dt : 0;
    tmp.prevX = agent.pos.x;
    const node = body.current;
    node.position.copy(agent.pos);
    node.rotation.z = THREE.MathUtils.damp(node.rotation.z, THREE.MathUtils.clamp(-vx * 0.2, -0.45, 0.45), 8, dt);
    // Face the work, or the companion when there is none.
    const lookX = job ? aim.x : 0;
    node.rotation.y = THREE.MathUtils.damp(node.rotation.y, THREE.MathUtils.clamp((lookX - agent.pos.x) * 0.8, -0.8, 0.8), 6, dt);
    rotor.current.rotation.y += dt * 24;

    const working = job && (job.phase === 'weld' || (!job.helping && job.item.k > 0));
    if (working) {
      const b = beam.current;
      b.visible = true;
      b.position.copy(agent.pos).add(aim).multiplyScalar(0.5);
      b.scale.set(1, agent.pos.distanceTo(aim), 1);
      b.quaternion.setFromUnitVectors(UP, hold.copy(aim).sub(agent.pos).normalize());
      if (job.phase === 'weld') {
        spark.current.visible = true;
        // Pulled towards the camera so the shell never swallows it.
        spark.current.position.copy(aim);
        spark.current.position.z += 0.5;
        spark.current.scale.setScalar(0.6 + Math.abs(Math.sin(t * 19 + index)) * 0.7);
        spark.current.rotation.z = t * 9;
      }
    }
  });

  return (
    <>
      <group ref={body}>
        <mesh scale={[1, 0.82, 0.9]}>
          <sphereGeometry args={[0.17, 20, 16]} />
          <meshStandardMaterial color={colour} roughness={0.45} metalness={0.15} />
        </mesh>
        {/* A dark visor with one lit eye, a cousin of the companion's face. */}
        <mesh position={[0, 0.015, 0.075]} scale={[1, 0.72, 0.75]}>
          <sphereGeometry args={[0.13, 16, 12]} />
          <meshStandardMaterial color={SHELL} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.02, 0.17]}>
          <sphereGeometry args={[0.038, 10, 10]} />
          <meshBasicMaterial color={ROSE} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.17, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.1, 6]} />
          <meshStandardMaterial color={SHELL} />
        </mesh>
        <mesh ref={rotor} position={[0, 0.22, 0]}>
          <boxGeometry args={[0.34, 0.014, 0.045]} />
          <meshStandardMaterial color={SHELL} />
        </mesh>
      </group>
      <mesh ref={beam} visible={false}>
        <cylinderGeometry args={[0.009, 0.009, 1, 6]} />
        <meshBasicMaterial color={colour} transparent opacity={0.55} toneMapped={false} />
      </mesh>
      <mesh ref={spark} visible={false}>
        <octahedronGeometry args={[0.07, 0]} />
        <meshBasicMaterial color="#f0b04f" toneMapped={false} />
      </mesh>
    </>
  );
}

function Rocket({ shop }) {
  const ship = useRef();
  const flame = useRef();
  const pad = useRef();

  useFrame((state) => {
    const t = shop.launch;
    pad.current.visible = shop.awake !== null && !shop.flying;
    // A second of ignition, then away. It shrinks as it goes, so it is gone
    // before the edge of the canvas could cut it off.
    const flight = t === null ? 0 : Math.max(0, t - 1);
    ship.current.position.y = flight * flight * 0.75;
    ship.current.position.x = t !== null && t < 1.4 ? Math.sin(t * 60) * 0.008 : 0;
    ship.current.scale.setScalar(Math.max(0.001, 1 - Math.max(0, flight - 0.7) / 1.1));
    flame.current.visible = t !== null && t > 0.35;
    flame.current.scale.set(1, 0.8 + Math.sin(state.clock.elapsedTime * 40) * 0.25, 1);
  });

  return (
    <group position={ROCKET_POS}>
      <mesh ref={pad} position={[0, -0.12, 0]} visible={false}>
        <cylinderGeometry args={[0.42, 0.46, 0.06, 28]} />
        <meshStandardMaterial color={SHELL} roughness={0.6} />
      </mesh>
      <group ref={ship}>
        <Part shop={shop} name="engine">
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.13, 0.2, 0.2, 20]} />
            <meshStandardMaterial color={SHELL} roughness={0.4} metalness={0.3} />
          </mesh>
        </Part>
        <Part shop={shop} name="lower">
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.24, 0.2, 0.38, 24]} />
            <meshStandardMaterial color="#d9c6bb" roughness={0.5} />
          </mesh>
        </Part>
        <Part shop={shop} name="upper">
          <mesh position={[0, 0.72, 0]}>
            <cylinderGeometry args={[0.2, 0.24, 0.36, 24]} />
            <meshStandardMaterial color="#d9c6bb" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.7, 0.19]}>
            <sphereGeometry args={[0.085, 16, 12]} />
            <meshStandardMaterial color={SHELL} roughness={0.2} />
          </mesh>
        </Part>
        <Part shop={shop} name="nose">
          <mesh position={[0, 1.06, 0]}>
            <coneGeometry args={[0.2, 0.32, 24]} />
            <meshStandardMaterial color={BURGUNDY} roughness={0.45} />
          </mesh>
        </Part>
        <Part shop={shop} name="fins">
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.27, 0.16, 0]} rotation={[0, 0, side * 0.35]}>
              <boxGeometry args={[0.09, 0.32, 0.05]} />
              <meshStandardMaterial color={BURGUNDY} roughness={0.45} />
            </mesh>
          ))}
        </Part>
        <group ref={flame} position={[0, -0.04, 0]} visible={false}>
          <mesh position={[0, -0.16, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.12, 0.34, 14]} />
            <meshBasicMaterial color="#f0b04f" toneMapped={false} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Upgrades that turn with the head, in the head's own space. */
export function HeadUpgrades({ shop }) {
  const { headphones, glasses, dish } = shop.items;
  return (
    <>
      <Part shop={shop} name="headphones">
        <mesh material={headphones.material} scale={[1, 0.86, 1]}>
          <torusGeometry args={[0.585, 0.035, 10, 32, Math.PI]} />
        </mesh>
        {[-0.57, 0.57].map((x) => (
          <mesh key={x} position={[x, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} material={headphones.material}>
            <cylinderGeometry args={[0.18, 0.18, 0.12, 20]} />
          </mesh>
        ))}
      </Part>
      <Part shop={shop} name="glasses">
        {[-0.2, 0.2].map((x) => (
          <mesh key={x} position={[x, 0.07, 0.485]} material={glasses.material}>
            <torusGeometry args={[0.145, 0.02, 8, 28]} />
          </mesh>
        ))}
        <mesh position={[0, 0.09, 0.485]} material={glasses.material}>
          <boxGeometry args={[0.12, 0.026, 0.026]} />
        </mesh>
      </Part>
      <Part shop={shop} name="dish">
        <mesh position={[0.33, 0.47, 0]} material={dish.material}>
          <cylinderGeometry args={[0.02, 0.03, 0.16, 8]} />
        </mesh>
        <mesh position={[0.35, 0.58, 0.03]} rotation={[-0.9, 0, -0.35]} material={dish.material}>
          <coneGeometry args={[0.14, 0.1, 20]} />
        </mesh>
      </Part>
    </>
  );
}

function JetFlames({ shop }) {
  const node = useRef();
  useFrame((state) => {
    node.current.visible = shop.thrust > 0 && shop.items.jetpack.k === 1;
    node.current.scale.y = shop.thrust + Math.sin(state.clock.elapsedTime * 45) * 0.25;
  });
  return (
    <group ref={node} position={[0, -0.22, -0.36]} visible={false}>
      {[-0.47, 0.47].map((x) => (
        <mesh key={x} position={[x, -0.3, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.11, 0.6, 14]} />
          <meshBasicMaterial color="#f0b04f" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Upgrades that turn with the torso, in the torso's own space. */
export function TorsoUpgrades({ shop }) {
  const { jetpack, core, shoulders, belt, scarf } = shop.items;
  return (
    <>
      <Part shop={shop} name="jetpack">
        {/* Set wide and high, so the tanks show past the shoulders. */}
        {[-0.47, 0.47].map((x) => (
          <group key={x} position={[x, 0.24, -0.36]}>
            <mesh material={jetpack.material}>
              <capsuleGeometry args={[0.14, 0.46, 6, 18]} />
            </mesh>
            <mesh position={[0, -0.4, 0]}>
              <cylinderGeometry args={[0.07, 0.12, 0.12, 16]} />
              <meshStandardMaterial color={SHELL} roughness={0.4} metalness={0.3} />
            </mesh>
          </group>
        ))}
        <JetFlames shop={shop} />
      </Part>
      <Part shop={shop} name="core">
        <mesh position={[0, 0.1, 0.32]} rotation={[Math.PI / 2, 0, 0]} material={core.material}>
          <cylinderGeometry args={[0.1, 0.1, 0.04, 24]} />
        </mesh>
        <mesh position={[0, 0.1, 0.345]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 0.02, 20]} />
          <meshBasicMaterial color={ROSE} toneMapped={false} />
        </mesh>
      </Part>
      <Part shop={shop} name="shoulders">
        {[-0.53, 0.53].map((x) => (
          <mesh key={x} position={[x, 0.13, 0.08]} material={shoulders.material}>
            <sphereGeometry args={[0.16, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        ))}
      </Part>
      <Part shop={shop} name="belt">
        <mesh position={[0, -0.33, 0]} material={belt.material}>
          <boxGeometry args={[0.84, 0.08, 0.64]} />
        </mesh>
        <mesh position={[0, -0.33, 0.33]}>
          <boxGeometry args={[0.14, 0.11, 0.03]} />
          <meshStandardMaterial color={ROSE} roughness={0.4} />
        </mesh>
      </Part>
      <Part shop={shop} name="scarf">
        <mesh position={[0, 0.31, 0]} rotation={[Math.PI / 2, 0, 0]} material={scarf.material}>
          <torusGeometry args={[0.24, 0.065, 10, 28]} />
        </mesh>
      </Part>
    </>
  );
}

export default function Crew({ shop, reduced, flight }) {
  useFrame((_, delta) => {
    if (reduced) finish(shop);
    else advance(shop, Math.min(delta, 0.05));
  });
  return (
    <>
      <Rocket shop={shop} />
      {HOMES.map((_, i) => <Agent key={i} shop={shop} index={i} reduced={reduced} flight={flight} />)}
    </>
  );
}
