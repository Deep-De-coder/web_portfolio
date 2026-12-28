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
 * piece, and it wakes up once the last piece is on.
 */

// Tuned for a paper ground: a dark warm shell reads as an object on light
// stock, lit eyes in a soft rose rather than a neon, and burgundy for the
// orbit and the chest seam, tying it to the page accent. Teal is deliberately
// absent, since the page reserves that colour for a withdrawn result.
const EYE = '#f2bcc8';
const ORBIT = '#6e1f35';
const SHELL = '#2a1f24';

// How close the pointer has to come, in pixels, before it perks up and waves.
const NOTICE_RADIUS = 170;
// The canvas is wider and taller than the figure, to give the crew room; this
// much of each side is not the companion.
const CREW_ROOM = { x: 55, y: 45 };

// The figure spans roughly -1.06 to 1.66 in local units, soles to antenna
// tip, so its centre sits well above its origin. Dropping the root by that
// much is what frames the whole body rather than the head.
const BASE_Y = -0.3;

/**
 * Window-wide pointer, plus how near it is to this canvas.
 * Kept in a ref: this updates every mouse move and must never re-render.
 */
function usePointer(hostRef) {
  const pointer = useRef({ x: 0, y: 0, near: 0 });

  useEffect(() => {
    const onMove = (e) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -((e.clientY / window.innerHeight) * 2 - 1);

      const host = hostRef.current;
      if (!host) return;
      const r = host.getBoundingClientRect();
      // Distance to the box, not to its centre, so a tall figure is noticed
      // along its whole height rather than only beside its middle.
      const dx = Math.max(r.left + CREW_ROOM.x - e.clientX, 0, e.clientX - r.right + CREW_ROOM.x);
      const dy = Math.max(r.top + CREW_ROOM.y - e.clientY, 0, e.clientY - r.bottom + CREW_ROOM.y);
      const dist = Math.hypot(dx, dy);
      pointer.current.near = Math.max(0, 1 - dist / NOTICE_RADIUS);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [hostRef]);

  return pointer;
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

function Companion({ pointer, hop, reduced, status, shop }) {
  const root = useRef();
  const head = useRef();
  const torso = useRef();
  const leftEye = useRef();
  const rightEye = useRef();
  const eyeMat = useRef();
  const ring = useRef();
  const leftArm = useRef();
  const rightArm = useRef();
  const leftLeg = useRef();
  const rightLeg = useRef();
  const antenna = useRef();

  const blink = useRef({ next: 2 + Math.random() * 3, closing: 0 });
  // Perk, wave and hop are each damped towards a target rather than set, so
  // every transition in and out of a reaction is smooth with no extra state.
  const anim = useRef({ perk: 0, wave: 0, hopY: 0, hopV: 0, spin: 0, greeted: false });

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
      if (eyeMat.current) eyeMat.current.emissiveIntensity = 1;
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
    const lookX = awake ? pointer.current.x : 0;
    const lookY = awake ? pointer.current.y : 0;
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

    // Hop: a real spring, so the landing settles instead of stopping dead.
    if (hop.current > 0) {
      a.hopV = 3.1;
      hop.current = 0;
    }
    a.hopV -= 11 * dt;
    a.hopY += a.hopV * dt;
    if (a.hopY <= 0) {
      a.hopY = 0;
      a.hopV = 0;
    }

    // --- idle --------------------------------------------------------------
    const breathe = Math.sin(t * 1.15) * 0.035;
    root.current.position.y = BASE_Y + breathe + a.hopY + a.perk * 0.045;

    // Legs kick in opposition, a little livelier while it is paying
    // attention and a little quicker while Erevna is working.
    const kick = awake ? 0.13 + a.perk * 0.07 : 0;
    const rate = busy ? 2.6 : 1.7;
    if (leftLeg.current) leftLeg.current.rotation.x = Math.sin(t * rate) * kick;
    if (rightLeg.current) rightLeg.current.rotation.x = Math.sin(t * rate + Math.PI * 0.85) * kick;

    // Arms hang and sway; the right one lifts and waves when noticed.
    if (leftArm.current) {
      leftArm.current.rotation.x = Math.sin(t * 1.3 + 0.6) * 0.07;
      leftArm.current.rotation.z = 0.17 - a.perk * 0.16;
    }
    if (rightArm.current) {
      // Positive z swings the +x arm up and away from the body; negative
      // folds it across the chest, which reads as clutching, not waving.
      // The oscillation rides on z too, because that is the axis the arm
      // visibly pivots on from the front. On x it only tilted towards the
      // camera, which from straight on is almost no movement at all.
      rightArm.current.rotation.z = -0.17 + a.wave * (2.45 + Math.sin(t * 8.5) * 0.3);
      rightArm.current.rotation.x = Math.sin(t * 1.3) * 0.07 * (1 - a.wave);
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
    if (leftEye.current) leftEye.current.scale.set(wide, open * wide, 1);
    if (rightEye.current) rightEye.current.scale.set(wide, open * wide, 1);

    // --- thinking ----------------------------------------------------------
    // While Erevna is loading or generating the eyes pulse and the orbit
    // accelerates, so the companion doubles as the status light for the one
    // genuinely unusual thing on the page.
    if (eyeMat.current) {
      const pulse = !awake ? 0.15 : busy ? 0.6 + Math.sin(t * 7) * 0.42 : 1.0;
      eyeMat.current.emissiveIntensity = damp(eyeMat.current.emissiveIntensity, pulse, 9, dt);
    }
    a.spin = damp(a.spin, busy ? 2.1 : 0.35, 2, dt);
    if (ring.current) ring.current.rotation.z += a.spin * dt;
  });

  const shell = <meshStandardMaterial color={SHELL} roughness={0.42} metalness={0.22} />;

  return (
    <group ref={root} position={[0, BASE_Y, 0]}>
      {/* ---------------------------------------------------------- head */}
      <Part shop={shop} name="head">
      <group ref={head} position={[0, 0.78, 0]}>
        <RoundedBox args={[1.06, 0.9, 0.84]} radius={0.27} smoothness={5}>
          {shell}
        </RoundedBox>

        {/* Eyes sit proud of the face so the emissive reads as light rather
            than paint. One shared material: they always pulse together. */}
        {[-0.24, 0.24].map((x, i) => (
          <mesh key={x} ref={i === 0 ? leftEye : rightEye} position={[x, 0.05, 0.44]}>
            <capsuleGeometry args={[0.07, 0.05, 4, 12]} />
            <meshStandardMaterial
              ref={i === 0 ? eyeMat : undefined}
              color={EYE}
              emissive={EYE}
              emissiveIntensity={1.0}
              toneMapped={false}
            />
          </mesh>
        ))}

        {/* Antenna, pivoting at the skull so the tip trails the turn. */}
        <Part shop={shop} name="antenna">
        <group ref={antenna} position={[0, 0.44, 0]}>
          <mesh position={[0, 0.17, 0]}>
            <cylinderGeometry args={[0.018, 0.022, 0.34, 8]} />
            {shell}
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
        <mesh position={[0, 0.34, 0]}>
          <cylinderGeometry args={[0.15, 0.18, 0.16, 12]} />
          {shell}
        </mesh>

        <RoundedBox args={[0.86, 0.76, 0.62]} radius={0.2} smoothness={5} position={[0, -0.08, 0]}>
          {shell}
        </RoundedBox>

        {/* Chest seam: the page's accent, used as a line rather than a glow. */}
        <mesh position={[0, -0.08, 0.315]}>
          <boxGeometry args={[0.34, 0.016, 0.01]} />
          <meshBasicMaterial color={ORBIT} toneMapped={false} />
        </mesh>

        {/* Arms pivot at the shoulder, so a rotation swings the whole limb. */}
        {[
          { ref: leftArm, name: 'leftArm', x: -0.55 },
          { ref: rightArm, name: 'rightArm', x: 0.55 },
        ].map(({ ref, name, x }) => (
          // Clear of the torso's half-width and a little forward, or the
          // limb disappears into the body and the figure loses its arms.
          <Part key={name} shop={shop} name={name}>
          <group ref={ref} position={[x, 0.1, 0.1]}>
            <mesh position={[0, -0.28, 0]}>
              <capsuleGeometry args={[0.082, 0.42, 4, 12]} />
              {shell}
            </mesh>
            <mesh position={[0, -0.58, 0]}>
              <sphereGeometry args={[0.105, 16, 16]} />
              {shell}
            </mesh>
          </group>
          </Part>
        ))}
        <TorsoUpgrades shop={shop} />
      </group>
      </Part>

      {/* ---------------------------------------------------------- legs */}
      {[
        { ref: leftLeg, name: 'leftLeg', x: -0.23 },
        { ref: rightLeg, name: 'rightLeg', x: 0.23 },
      ].map(({ ref, name, x }) => (
        <Part key={name} shop={shop} name={name}>
        <group ref={ref} position={[x, -0.44, 0.04]}>
          <mesh position={[0, -0.26, 0]}>
            <capsuleGeometry args={[0.095, 0.34, 4, 12]} />
            {shell}
          </mesh>
          <RoundedBox
            args={[0.24, 0.13, 0.3]}
            radius={0.06}
            smoothness={4}
            position={[0, -0.55, 0.07]}
          >
            {shell}
          </RoundedBox>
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
      <mesh ref={ring} position={[0, 0.6, 0]} rotation={[Math.PI / 2 - 0.38, 0, 0.1]}>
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
  const pointer = usePointer(hostRef);
  const status = useAssistantStatus();
  const shop = useWorkshop();
  const key = useMemo(() => new THREE.Color(EYE), []);
  const rim = useMemo(() => new THREE.Color(ORBIT), []);

  return (
    <>
      <ambientLight intensity={1.15} />
      <directionalLight position={[2.5, 3, 4]} intensity={1.7} />
      {/* Rose fill from below-front picks out the lower edge of the face. */}
      <pointLight position={[-1.6, -1.2, 2.4]} intensity={3} color={key} distance={9} />
      {/* Rim from behind-left: without it the shell disappears into the page. */}
      <directionalLight position={[-3.2, 2.2, -2.6]} intensity={2.2} color={rim} />
      <Companion pointer={pointer} hop={hop} reduced={reduced} status={status} shop={shop} />
      <group position={[0, BASE_Y, 0]}>
        <Crew shop={shop} reduced={reduced} />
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
      onPointerDown={() => { hop.current += 1; }}
      style={{ width, height, cursor: reduced ? 'default' : 'pointer', ...style }}
    >
      <Canvas
        // Cap the pixel ratio: past 2x this costs fill rate and buys nothing
        // at this size. `frameloop` stays on so the idle motion continues.
        dpr={[1, 2]}
        camera={{ position: [0, 0, 5.66], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        style={{ background: 'transparent' }}
      >
        <Rig hostRef={hostRef} hop={hop} reduced={reduced} />
      </Canvas>
    </div>
  );
}
