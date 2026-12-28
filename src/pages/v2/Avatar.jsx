import React, { useRef, useEffect, useState, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { getAssistantStatus, subscribeAssistantStatus } from './assistantStatus';
import Crew, { HeadUpgrades, Part, TorsoUpgrades, useWorkshop } from './AvatarCrew';

/**
 * A small companion built entirely from primitives: no model file, no
 * licensing, and nothing to download beyond the code itself. Reads as a
 * friendly machine rather than a likeness, which suits a page about building
 * AI systems.
 *
 * It hovers with its legs hanging and kicking. An earlier pass sat it on a
 * drawn hairline to make the pose read as sitting rather than floating, but
 * the rule read as a stray line behind the figure, so the figure carries the
 * pose on its own now.
 *
 * It tracks the cursor across the whole window rather than only over its own
 * canvas, which is what makes it feel aware of you instead of like a widget.
 *
 * It is not there when the page opens: AvatarCrew's agents bring it in piece by
 * piece, and it wakes up once the last piece is on. From then on it watches them
 * whenever the pointer is still, smiles at each upgrade and cheers each launch.
 *
 * Scroll, and it flies down the page's left margin on its jetpack with the crew
 * around it. Where there is no margin to fly in, it stays in the hero.
 */

// Tuned for a paper ground: a warm clay shell with dark joints and a dark glass
// face, lit in a soft rose rather than a neon, and burgundy for the orbit, ears
// and soles, tying it to the page accent. Teal is deliberately
// absent, since the page reserves that colour for a withdrawn result.
const EYE = '#f2bcc8';
const ORBIT = '#6e1f35';
const SHELL = '#d8bfb2';
const DARK = '#2a1f24';

// How close the pointer has to come, in pixels, before it perks up and waves.
const NOTICE_RADIUS = 170;
// Tighter beside the text, or it would wave all the time someone is reading.
const NOTICE_RADIUS_FLYING = 50;
// The canvas is wider and taller than the figure, to give the crew room; this
// much of each side is not the companion.
const CREW_ROOM = { x: 55, y: 45 };

// The figure spans roughly -1.06 to 1.66 in local units, soles to antenna
// tip, so its centre sits well above its origin. Dropping the root by that
// much is what frames the whole body rather than the head.
const BASE_Y = -0.3;

// Pointer untouched for this long (ms) and it watches the crew instead.
const POINTER_IDLE = 2500;
const GRAVITY = 11;
// Each click does the next one.
const TRICKS = ['hop', 'spin', 'flip'];
// Narrowest margin, in pixels, worth flying in; and the one that fits it full size.
const MIN_MARGIN = 90;
const FULL_MARGIN = 190;
// Pixels of scroll over which it leaves the hero for the margin.
const TAKE_OFF = 360;
const BARS = [-0.12, -0.06, 0, 0.06, 0.12];

/**
 * Window-wide pointer, plus how near it is to this canvas.
 * Kept in a ref: this updates every mouse move and must never re-render.
 */
function usePointer(hostRef, hop, flight) {
  const pointer = useRef({ x: 0, y: 0, near: 0, movedAt: -Infinity });

  useEffect(() => {
    const onMove = (e) => {
      const host = hostRef.current;
      if (!host) return;
      const r = host.getBoundingClientRect();
      const toward = (d, size) => Math.max(-1, Math.min(1, d / (size / 2)));
      pointer.current.movedAt = performance.now();
      pointer.current.x = toward(e.clientX - (r.left + r.right) / 2, window.innerWidth);
      pointer.current.y = -toward(e.clientY - (r.top + r.bottom) / 2, window.innerHeight);

      // Distance to the box, not to its centre, so a tall figure is noticed
      // along its whole height rather than only beside its middle.
      const roomX = CREW_ROOM.x * flight.scale;
      const roomY = CREW_ROOM.y * flight.scale;
      const dx = Math.max(r.left + roomX - e.clientX, 0, e.clientX - r.right + roomX);
      const dy = Math.max(r.top + roomY - e.clientY, 0, e.clientY - r.bottom + roomY);
      const radius = flight.p > 0.5 ? NOTICE_RADIUS_FLYING : NOTICE_RADIUS;
      pointer.current.near = Math.max(0, 1 - Math.hypot(dx, dy) / radius);
    };
    // On the window, because in flight it passes underneath the sections.
    const onDown = (e) => {
      onMove(e);
      if (pointer.current.near === 1 && !e.target.closest?.('a, button, input, textarea, select')) hop.current += 1;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [hostRef, hop, flight]);

  return pointer;
}

const mix = (a, b, k) => a + (b - a) * k;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * Places the canvas between its slot in the hero and the left margin.
 * flight: p is 0 in the hero and 1 in the margin, v the scroll speed from -1
 * (up) to 1 (down), depth how far down the page it has got.
 */
function fly(host, flight, reduced, dt) {
  const slot = host.parentElement.getBoundingClientRect();
  const margin = slot.left;
  const scroll = window.scrollY;
  const speed = dt > 0 ? (scroll - (flight.scroll ?? scroll)) / dt / 1500 : 0;
  flight.scroll = scroll;

  if (reduced || margin < MIN_MARGIN) {
    host.style.position = '';
    host.style.transform = '';
    flight.p = flight.v = 0;
    flight.scale = 1;
    return;
  }

  const range = document.documentElement.scrollHeight - window.innerHeight;
  flight.v = damp(flight.v, Math.max(-1, Math.min(1, speed)), 5, dt);
  flight.p = damp(flight.p, clamp01(scroll / TAKE_OFF), 7, dt);
  flight.depth = damp(flight.depth, range > 0 ? clamp01(scroll / range) : 0, 5, dt);
  if (scroll === 0 && flight.p < 0.002) flight.p = 0;

  const k = flight.p * flight.p * (3 - 2 * flight.p);
  flight.scale = mix(1, Math.min(1, margin / FULL_MARGIN), k);
  const w = slot.width * flight.scale;
  const h = slot.height * flight.scale;
  // Mid-margin, but never further than this from the text on a wide screen.
  const centre = Math.max(margin / 2, margin - 150);
  const x = mix(slot.left, centre - w / 2, k);
  const y = mix(slot.top, mix(80, window.innerHeight - h - 12, flight.depth), k);
  Object.assign(host.style, { position: 'fixed', left: 0, top: 0, transformOrigin: '0 0' });
  host.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${flight.scale})`;
}

/** Erevna's state, as a ref so the render loop can read it for free. */
function useAssistantStatus() {
  const status = useRef(getAssistantStatus());
  useEffect(() => subscribeAssistantStatus((s) => { status.current = s; }), []);
  return status;
}

function damp(current, target, lambda, delta) {
  return current + (target - current) * Math.min(1, lambda * delta);
}

function Companion({ pointer, hop, reduced, status, shop, flight }) {
  const root = useRef();
  const head = useRef();
  const torso = useRef();
  const leftEye = useRef();
  const rightEye = useRef();
  const happyEyes = useRef();
  const mouth = useRef();
  const cheeks = useRef();
  const bars = useRef();
  const ring = useRef();
  const leftArm = useRef();
  const rightArm = useRef();
  const leftElbow = useRef();
  const rightElbow = useRef();
  const leftKnee = useRef();
  const rightKnee = useRef();
  const leftLeg = useRef();
  const rightLeg = useRef();
  const antenna = useRef();

  // One material each, so the whole face pulses together.
  const mats = useMemo(() => ({
    shell: new THREE.MeshStandardMaterial({ color: SHELL, roughness: 0.42, metalness: 0.08 }),
    dark: new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.4, metalness: 0.25 }),
    glass: new THREE.MeshStandardMaterial({ color: '#1b1216', roughness: 0.16, metalness: 0.3 }),
    trim: new THREE.MeshStandardMaterial({ color: ORBIT, roughness: 0.45 }),
    light: new THREE.MeshStandardMaterial({ color: EYE, emissive: EYE, emissiveIntensity: 1, toneMapped: false }),
  }), []);

  const blink = useRef({ next: 2 + Math.random() * 3, closing: 0 });
  // Perk, wave and hop are each damped towards a target rather than set, so
  // every transition in and out of a reaction is smooth with no extra state.
  const anim = useRef({ perk: 0, wave: 0, cheer: 0, happy: 0, hopY: 0, hopV: 0, spin: 0, greeted: false, cheered: false, tricks: 0, trick: null });

  useFrame((state, delta) => {
    // A long frame (a tab coming back, a slow paint) must not teleport the
    // springs; clamp before anything integrates it.
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const a = anim.current;
    const busy = status.current !== 'idle';

    if (!root.current || !head.current) return;

    if (reduced) {
      head.current.rotation.set(-0.05, 0.26, 0);
      root.current.position.y = BASE_Y;
      if (leftLeg.current) leftLeg.current.rotation.x = 0.05;
      if (rightLeg.current) rightLeg.current.rotation.x = -0.05;
      if (ring.current) ring.current.rotation.z = 0.4;
      if (leftEye.current) leftEye.current.scale.set(1, 1, 1);
      if (rightEye.current) rightEye.current.scale.set(1, 1, 1);
      mats.light.emissiveIntensity = 1;
      return;
    }

    // Until the crew is done it hangs still with its eyes shut. Then it hops
    // and waves hello.
    const awake = shop.awake !== null;
    if (!awake) hop.current = 0;
    else if (!a.greeted) {
      a.greeted = true;
      hop.current = 1;
    }
    // A launch takes its attention from anything else. Otherwise it looks at the
    // pointer, or at the agent upgrading it once the pointer has gone still.
    const launching = awake && shop.launch !== null;
    const watching = performance.now() - pointer.current.movedAt > POINTER_IDLE;
    const worker = shop.agents[0];
    let lookX = 0;
    let lookY = 0;
    if (launching) {
      lookX = 0.95;
      lookY = Math.min(1, -0.6 + Math.max(0, shop.launch - 1) * 1.1);
    } else if (awake && Math.abs(flight.v) > 0.12) {
      // Eyes on where it is going.
      lookX = 0.25;
      lookY = -flight.v * 1.3;
    } else if (awake && !watching) {
      lookX = pointer.current.x;
      lookY = pointer.current.y;
    } else if (awake && worker.job) {
      lookX = worker.pos.x * 0.6;
      lookY = (worker.pos.y - 0.6) * 0.6;
    }
    const near = awake ? pointer.current.near : 0;
    const greeting = awake && shop.awake < 2;

    // --- look at the cursor ------------------------------------------------
    const h = head.current;
    h.rotation.y = damp(h.rotation.y, lookX * 0.52, 4, dt);
    h.rotation.x = damp(h.rotation.x, -lookY * 0.3, 4, dt);
    h.rotation.z = damp(h.rotation.z, -lookX * 0.09, 3, dt);

    // The torso follows the head at a third of the angle and lags behind it,
    // which is what makes the turn read as a body rather than a swivel.
    if (torso.current) {
      torso.current.rotation.y = damp(torso.current.rotation.y, lookX * 0.17, 2.2, dt);
    }

    // --- reactions ---------------------------------------------------------
    a.perk = damp(a.perk, near, 6, dt);
    // Only wave once the pointer is properly close, not at the very edge of
    // the radius, or it waves at everyone scrolling past.
    a.wave = damp(a.wave, greeting || near > 0.55 ? 1 : 0, 7, dt);

    // It cheers from lift-off until the rocket is gone.
    const cheering = launching && shop.launch > 1;
    a.cheer = damp(a.cheer, cheering ? 1 : 0, 7, dt);
    if (cheering && !a.cheered) hop.current = 1;
    a.cheered = cheering;
    a.happy = damp(a.happy, cheering || greeting || near > 0.55 || shop.pleased > 0 ? 1 : 0, 9, dt);

    // Hop: a real spring, so the landing settles instead of stopping dead.
    // With the jetpack fitted it goes higher. Clicks add a spin or a flip,
    // timed to finish exactly on landing.
    if (hop.current > 0) {
      if (a.hopY === 0) {
        a.hopV = shop.items.jetpack.k === 1 ? 3.9 : 3.1;
        const kind = greeting || cheering ? 'hop' : TRICKS[a.tricks++ % TRICKS.length];
        a.trick = { kind, t: 0, length: (2 * a.hopV) / GRAVITY };
      }
      hop.current = 0;
    }
    if (a.trick) {
      a.trick.t += dt;
      const p = Math.min(1, a.trick.t / a.trick.length);
      const turn = p < 1 ? p * p * (3 - 2 * p) * Math.PI * 2 : 0;
      root.current.rotation.set(
        a.trick.kind === 'flip' ? -turn : 0,
        a.trick.kind === 'spin' ? turn : 0,
        0
      );
      if (p === 1) a.trick = null;
    } else {
      // Turns towards the text, leans into the scroll, and drifts as it hovers.
      const flying = awake ? flight.p : 0;
      root.current.rotation.set(flight.v * flying * 0.5, 0.3 * flying, Math.sin(t * 0.9) * 0.05 * flying - flight.v * flying * 0.16);
    }
    a.hopV -= GRAVITY * dt;
    a.hopY += a.hopV * dt;
    if (a.hopY <= 0) {
      a.hopY = 0;
      a.hopV = 0;
    }
    // The jetpack burns in every hop, and all the way down the page: low while
    // hovering, hard while the page is moving.
    shop.thrust = !awake ? 0 : Math.max(a.hopY > 0 ? 1 : 0, flight.p > 0.05 ? 0.75 + Math.abs(flight.v) * 1.1 : 0);

    // --- idle --------------------------------------------------------------
    const breathe = Math.sin(t * 1.15) * 0.035;
    root.current.position.y = BASE_Y + breathe + a.hopY + a.perk * 0.045;

    // Legs kick in opposition, a little livelier while it is paying
    // attention and a little quicker while Erevna is working.
    const kick = awake ? 0.13 + a.perk * 0.07 : 0;
    const rate = busy ? 2.6 : 1.7;
    [[leftLeg, leftKnee, 0], [rightLeg, rightKnee, Math.PI * 0.85]].forEach(([leg, knee, phase]) => {
      const swing = Math.sin(t * rate + phase);
      const tuck = Math.max(Math.min(1, a.hopY * 3), awake ? Math.abs(flight.v) * flight.p : 0) * 0.7;
      if (leg.current) leg.current.rotation.x = swing * kick - tuck * 0.6;
      // Lags the hip, so the shin trails the thigh.
      if (knee.current) knee.current.rotation.x = kick * (1.4 + Math.sin(t * rate + phase - 0.9) * 1.4) + tuck * 1.4;
    });

    // Arms hang and sway; the right one lifts and waves when noticed, and both
    // go up for a launch. The wave is on z, the axis it visibly pivots on from
    // the front; positive z lifts the right arm away from the body.
    const raised = Math.max(a.wave, a.cheer);
    // Arms out for balance at speed.
    const spread = awake ? Math.abs(flight.v) * flight.p * 0.8 : 0;
    const pump = Math.sin(t * 11) * 0.16 * a.cheer;
    if (leftArm.current) {
      leftArm.current.rotation.x = Math.sin(t * 1.3 + 0.6) * 0.07 * (1 - a.cheer);
      leftArm.current.rotation.z = -0.14 - a.perk * 0.12 - spread - a.cheer * 2.3 - pump;
    }
    if (rightArm.current) {
      rightArm.current.rotation.x = Math.sin(t * 1.3) * 0.07 * (1 - raised);
      rightArm.current.rotation.z = 0.14 + spread * (1 - raised) + raised * 2.1 + pump;
    }
    const bend = -0.35 - Math.sin(t * 1.3) * 0.08;
    if (leftElbow.current) leftElbow.current.rotation.x = bend * (1 - a.cheer);
    if (rightElbow.current) {
      rightElbow.current.rotation.x = bend * (1 - raised);
      rightElbow.current.rotation.z = a.wave * (1 - a.cheer) * (0.35 + Math.sin(t * 8.5) * 0.45);
    }

    // The antenna trails the head, so it whips a little when you move fast.
    if (antenna.current) {
      antenna.current.rotation.z = damp(
        antenna.current.rotation.z,
        -lookX * 0.3 - a.hopV * 0.06,
        5,
        dt
      );
    }

    // --- blink -------------------------------------------------------------
    blink.current.next -= dt;
    if (blink.current.next <= 0) {
      blink.current.closing = 0.16;
      blink.current.next = 2.5 + Math.random() * 3.5;
    }
    let lid = 1;
    if (blink.current.closing > 0) {
      blink.current.closing -= dt;
      const p = Math.max(0, blink.current.closing) / 0.16;
      lid = Math.abs(p - 0.5) * 2; // 1 -> 0 -> 1
    }
    // Eyes widen on the way up from a hop and while it is perked up.
    const open = awake ? 0.12 + lid * 0.88 : 0.12;
    const wide = 1 + a.perk * 0.14 + Math.max(0, a.hopV) * 0.07;
    // Pleased, the eyes close to a line and reopen as two upturned arcs.
    const round = Math.max(0, 1 - a.happy * 2);
    const arc = Math.max(0, a.happy * 2 - 1);
    [leftEye, rightEye].forEach(({ current: eye }) => {
      if (!eye) return;
      eye.visible = round > 0.02;
      eye.scale.set(wide, open * wide * round, 1);
    });
    if (happyEyes.current) {
      happyEyes.current.visible = arc > 0.02;
      happyEyes.current.scale.y = arc;
    }
    if (cheeks.current) {
      cheeks.current.visible = arc > 0.02;
      cheeks.current.scale.setScalar(arc);
    }
    if (mouth.current) {
      // Flat asleep, a small smile awake, a wide one when pleased, and moving
      // while Erevna is talking.
      const smile = !awake ? 0.12 : busy ? 0.35 + Math.abs(Math.sin(t * 9)) * 0.6 : 0.55 + a.happy * 0.65;
      mouth.current.scale.set(0.85 + a.happy * 0.45, damp(mouth.current.scale.y, smile, 14, dt), 1);
    }
    // Chest meter: a slow ripple at rest, busy while Erevna works.
    bars.current?.children.forEach((bar, i) => {
      const level = Math.abs(Math.sin(t * (busy ? 8 : 1.6) + i * 1.3));
      bar.scale.y = awake ? 0.2 + level * (busy ? 0.8 : 0.45) : 0.12;
    });

    // --- thinking ----------------------------------------------------------
    // While Erevna is loading or generating the eyes pulse and the orbit
    // accelerates, so the companion doubles as the status light for the one
    // genuinely unusual thing on the page.
    const pulse = !awake ? 0.15 : busy ? 0.6 + Math.sin(t * 7) * 0.42 : 1.0;
    mats.light.emissiveIntensity = damp(mats.light.emissiveIntensity, pulse, 9, dt);
    a.spin = damp(a.spin, busy ? 2.1 : 0.35, 2, dt);
    if (ring.current) ring.current.rotation.z += a.spin * dt;
  });

  return (
    <group ref={root} position={[0, BASE_Y, 0]}>
      {/* ---------------------------------------------------------- head */}
      <Part shop={shop} name="head">
      <group ref={head} position={[0, 0.78, 0]}>
        <RoundedBox args={[1.06, 0.9, 0.84]} radius={0.27} smoothness={5} material={mats.shell} />
        {/* The face: a pane of dark glass, everything on it lit. */}
        <RoundedBox args={[0.86, 0.62, 0.5]} radius={0.2} smoothness={5} position={[0, 0.01, 0.21]} material={mats.glass} />
        {[-0.53, 0.53].map((x) => (
          <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.trim}>
            <cylinderGeometry args={[0.13, 0.13, 0.1, 24]} />
          </mesh>
        ))}

        {[-0.2, 0.2].map((x, i) => (
          <mesh key={x} ref={i === 0 ? leftEye : rightEye} position={[x, 0.07, 0.46]} material={mats.light}>
            <capsuleGeometry args={[0.065, 0.06, 4, 12]} />
          </mesh>
        ))}
        <group ref={happyEyes} position={[0, 0.03, 0.47]} visible={false}>
          {[-0.2, 0.2].map((x) => (
            <mesh key={x} position={[x, 0, 0]} material={mats.light}>
              <torusGeometry args={[0.08, 0.022, 8, 20, Math.PI]} />
            </mesh>
          ))}
        </group>
        <group ref={cheeks} position={[0, -0.09, 0.455]} visible={false}>
          {[-0.29, 0.29].map((x) => (
            <mesh key={x} position={[x, 0, 0]} scale={[1.4, 0.8, 0.3]}>
              <sphereGeometry args={[0.04, 12, 8]} />
              <meshBasicMaterial color="#b23a58" toneMapped={false} />
            </mesh>
          ))}
        </group>
        <group ref={mouth} position={[0, -0.1, 0.465]} scale={[0.85, 0.55, 1]}>
          <mesh rotation={[0, 0, Math.PI]} material={mats.light}>
            <torusGeometry args={[0.07, 0.016, 8, 20, Math.PI]} />
          </mesh>
        </group>

        {/* Antenna, pivoting at the skull so the tip trails the turn. */}
        <Part shop={shop} name="antenna">
        <group ref={antenna} position={[0, 0.44, 0]}>
          <mesh position={[0, 0.17, 0]} material={mats.dark}>
            <cylinderGeometry args={[0.018, 0.022, 0.34, 8]} />
          </mesh>
          <mesh position={[0, 0.37, 0]}>
            <sphereGeometry args={[0.073, 16, 16]} />
            <meshStandardMaterial
              color={ORBIT}
              emissive={ORBIT}
              emissiveIntensity={0.9}
              toneMapped={false}
            />
          </mesh>
        </group>
        </Part>
        <HeadUpgrades shop={shop} />
      </group>
      </Part>

      {/* --------------------------------------------------------- torso */}
      <Part shop={shop} name="torso">
      <group ref={torso}>
        <mesh position={[0, 0.34, 0]} material={mats.dark}>
          <cylinderGeometry args={[0.15, 0.18, 0.16, 12]} />
        </mesh>

        <RoundedBox args={[0.86, 0.76, 0.62]} radius={0.2} smoothness={5} position={[0, -0.08, 0]} material={mats.shell} />

        <RoundedBox args={[0.4, 0.17, 0.05]} radius={0.024} smoothness={3} position={[0, -0.14, 0.305]} material={mats.glass} />
        <group ref={bars} position={[0, -0.14, 0.334]}>
          {BARS.map((x) => (
            <mesh key={x} position={[x, 0, 0]} scale={[1, 0.4, 1]} material={mats.light}>
              <boxGeometry args={[0.03, 0.12, 0.008]} />
            </mesh>
          ))}
        </group>

        {/* Arms pivot at the shoulder, so a rotation swings the whole limb. */}
        {[
          { ref: leftArm, elbow: leftElbow, name: 'leftArm', x: -0.55 },
          { ref: rightArm, elbow: rightElbow, name: 'rightArm', x: 0.55 },
        ].map(({ ref, elbow, name, x }) => (
          // Clear of the torso's half-width and a little forward, or the
          // limb disappears into the body and the figure loses its arms.
          <Part key={name} shop={shop} name={name}>
          <group ref={ref} position={[x, 0.1, 0.1]}>
            <mesh material={mats.dark}>
              <sphereGeometry args={[0.1, 16, 12]} />
            </mesh>
            <mesh position={[0, -0.15, 0]} material={mats.shell}>
              <capsuleGeometry args={[0.078, 0.13, 4, 12]} />
            </mesh>
            <group ref={elbow} position={[0, -0.3, 0]} rotation={[-0.35, 0, 0]}>
              <mesh material={mats.dark}>
                <sphereGeometry args={[0.08, 16, 12]} />
              </mesh>
              <mesh position={[0, -0.14, 0]} material={mats.shell}>
                <capsuleGeometry args={[0.09, 0.1, 4, 12]} />
              </mesh>
              <mesh position={[0, -0.3, 0]} material={mats.dark}>
                <sphereGeometry args={[0.1, 16, 16]} />
              </mesh>
              {/* Thumb, on the side nearer the body. */}
              <mesh position={[-Math.sign(x) * 0.09, -0.29, 0.03]} rotation={[0, 0, -Math.sign(x) * 0.7]} material={mats.dark}>
                <capsuleGeometry args={[0.032, 0.07, 4, 8]} />
              </mesh>
            </group>
          </group>
          </Part>
        ))}
        <TorsoUpgrades shop={shop} />
      </group>
      </Part>

      {/* ---------------------------------------------------------- legs */}
      {[
        { ref: leftLeg, knee: leftKnee, name: 'leftLeg', x: -0.23 },
        { ref: rightLeg, knee: rightKnee, name: 'rightLeg', x: 0.23 },
      ].map(({ ref, knee, name, x }) => (
        <Part key={name} shop={shop} name={name}>
        <group ref={ref} position={[x, -0.44, 0.04]}>
          <mesh position={[0, -0.12, 0]} material={mats.dark}>
            <capsuleGeometry args={[0.085, 0.14, 4, 12]} />
          </mesh>
          <group ref={knee} position={[0, -0.27, 0]}>
            <mesh position={[0, -0.12, 0]} material={mats.shell}>
              <capsuleGeometry args={[0.105, 0.09, 4, 12]} />
            </mesh>
            <RoundedBox args={[0.26, 0.15, 0.34]} radius={0.07} smoothness={4} position={[0, -0.27, 0.07]} material={mats.shell} />
            <RoundedBox args={[0.27, 0.05, 0.35]} radius={0.024} smoothness={3} position={[0, -0.34, 0.07]} material={mats.trim} />
          </group>
        </group>
        </Part>
      ))}

      {/* A slow orbit at head height, passing in front of the collar and
          behind the skull. Around the whole body it read as a hoop and cut
          across the face; sat flat above the head it collided with the
          antenna and clipped out of frame. It is not parented to the head,
          so it stays level while the head turns, and it doubles as the
          thinking indicator. */}
      <Part shop={shop} name="ring">
      <mesh ref={ring} position={[0, 0.6, 0]} rotation={[Math.PI / 2 + 0.38, 0, 0.1]}>
        <torusGeometry args={[0.92, 0.013, 8, 64]} />
        <meshStandardMaterial
          color={ORBIT}
          emissive={ORBIT}
          emissiveIntensity={0.5}
          toneMapped={false}
          transparent
          opacity={0.8}
        />
      </mesh>
      </Part>
    </group>
  );
}

function Rig({ hostRef, hop, reduced }) {
  const flight = useMemo(() => ({ p: 0, v: 0, depth: 0, scale: 1, scroll: null }), []);
  const pointer = usePointer(hostRef, hop, flight);
  const status = useAssistantStatus();
  const shop = useWorkshop();
  const key = useMemo(() => new THREE.Color(EYE), []);
  const rim = useMemo(() => new THREE.Color(ORBIT), []);

  useFrame((_, delta) => {
    if (hostRef.current) fly(hostRef.current, flight, reduced, Math.min(delta, 0.05));
    shop.flying = flight.p > 0.05;
  });

  return (
    <>
      <ambientLight intensity={1.15} />
      <directionalLight position={[2.5, 3, 4]} intensity={1.7} />
      {/* Rose fill from below-front picks out the lower edge of the face. */}
      <pointLight position={[-1.6, -1.2, 2.4]} intensity={3} color={key} distance={9} />
      {/* Rim from behind-left: without it the shell disappears into the page. */}
      <directionalLight position={[-3.2, 2.2, -2.6]} intensity={2.2} color={rim} />
      <Companion pointer={pointer} hop={hop} reduced={reduced} status={status} shop={shop} flight={flight} />
      <group position={[0, BASE_Y, 0]}>
        <Crew shop={shop} reduced={reduced} flight={flight} />
      </group>
    </>
  );
}

export default function Avatar({ width = 280, height = 300, className = '', style = {} }) {
  const hostRef = useRef(null);
  // A counter, not a boolean: two clicks in a row must both register.
  const hop = useRef(0);

  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <div
      ref={hostRef}
      className={className}
      // Decorative, and every reaction it has is also available by just
      // moving the mouse, so it is not a control and takes no focus.
      aria-hidden="true"
      style={{ width, height, cursor: reduced ? 'default' : 'pointer', ...style }}
    >
      <Canvas
        // Cap the pixel ratio: past 2x this costs fill rate and buys nothing
        // at this size. `frameloop` stays on so the idle motion continues.
        dpr={[1, 2]}
        // Measure the box before its transform, or shrinking it in flight would
        // resize the drawing as well.
        resize={{ offsetSize: true, scroll: false }}
        camera={{ position: [0, 0, 5.66], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        style={{ background: 'transparent' }}
      >
        <Rig hostRef={hostRef} hop={hop} reduced={reduced} />
      </Canvas>
    </div>
  );
}
