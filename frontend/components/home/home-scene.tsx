"use client";

import { useEffect, useRef, useState } from "react";
import { createPaperTextures, PAGE_H, PAGE_W } from "./paper-pages";
import { shaders, SHEET_COUNT } from "./shaders";

const DUST_COUNT = 520;
const WALL_Z = -3.2;
const LIGHT_DIR = normalize3([-0.42, 0.4, 0.81]);
const WIN_HALF: [number, number] = [2.3, 3.1];
/** Where the hero sheet sits inside the window light, in window coordinates. */
const HERO_IN_WINDOW: [number, number] = [1.3, 0.0];

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const rnd = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

type Vec3 = [number, number, number];
type Quat = [number, number, number, number];

function normalize3(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** q = qY(yaw) * qX(pitch) * qZ(roll) */
function quatFromEuler(yaw: number, pitch: number, roll: number): Quat {
  const cy = Math.cos(yaw / 2);
  const sy = Math.sin(yaw / 2);
  const cx = Math.cos(pitch / 2);
  const sx = Math.sin(pitch / 2);
  const cz = Math.cos(roll / 2);
  const sz = Math.sin(roll / 2);
  const ax = cy * sx;
  const ay = sy * cx;
  const az = -sy * sx;
  const aw = cy * cx;
  return [ax * cz + ay * sz, ay * cz - ax * sz, aw * sz + az * cz, aw * cz - az * sz];
}

function slerp(a: Quat, b: Quat, t: number): Quat {
  let bx = b[0];
  let by = b[1];
  let bz = b[2];
  let bw = b[3];
  let cos = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (cos < 0) {
    cos = -cos;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  let ka: number;
  let kb: number;
  if (cos > 0.9995) {
    ka = 1 - t;
    kb = t;
  } else {
    const theta = Math.acos(cos);
    const sin = Math.sin(theta);
    ka = Math.sin((1 - t) * theta) / sin;
    kb = Math.sin(t * theta) / sin;
  }
  const out: Quat = [a[0] * ka + bx * kb, a[1] * ka + by * kb, a[2] * ka + bz * kb, a[3] * ka + bw * kb];
  const l = Math.hypot(out[0], out[1], out[2], out[3]);
  return [out[0] / l, out[1] / l, out[2] / l, out[3] / l];
}

/** Columns: right, up, normal. */
function writeRotation(q: Quat, out: Float32Array, offset: number): void {
  const [x, y, z, w] = q;
  out[offset] = 1 - 2 * (y * y + z * z);
  out[offset + 1] = 2 * (x * y + z * w);
  out[offset + 2] = 2 * (x * z - y * w);
  out[offset + 3] = 2 * (x * y - z * w);
  out[offset + 4] = 1 - 2 * (x * x + z * z);
  out[offset + 5] = 2 * (y * z + x * w);
  out[offset + 6] = 2 * (x * z + y * w);
  out[offset + 7] = 2 * (y * z - x * w);
  out[offset + 8] = 1 - 2 * (x * x + y * y);
}

// x, y, z, yaw, pitch, roll, half width, curl, page layer
const CLOUD: number[][] = [
  [1.18, -0.1, 1.35, -0.46, 0.1, -0.07, 0.56, 0.2, 0],
  [2.35, 0.95, 0.4, -0.75, -0.22, 0.18, 0.46, 0.3, 1],
  [0.35, 1.45, -0.6, 0.35, 0.38, -0.25, 0.44, 0.26, 2],
  [-0.75, -1.3, -1.5, 0.6, -0.3, 0.3, 0.42, 0.34, 1],
  [2.9, -0.75, -0.9, -0.3, 0.45, -0.4, 0.44, 0.28, 2],
  [1.75, -1.55, 0.2, 0.2, -0.42, 0.12, 0.42, 0.24, 1],
  [-1.9, 0.6, -2.1, 0.85, 0.2, 0.5, 0.4, 0.36, 2],
  [0.05, -0.25, -2.4, -0.2, 0.3, -0.15, 0.4, 0.3, 1],
  [3.4, 0.3, 1.6, -0.95, 0.15, 0.3, 0.5, 0.2, 2],
  [-2.8, -0.9, -1.0, 0.55, -0.4, -0.2, 0.4, 0.32, 1],
  [1.1, 1.75, 1.9, -0.25, -0.5, 0.35, 0.5, 0.22, 2],
  [2.2, -1.2, 2.4, -0.6, 0.3, -0.3, 0.52, 0.18, 1],
  [0.3, 1.2, 0.9, 0.45, 0.25, 0.1, 0.4, 0.28, 2],
  [-3.4, 1.5, -2.3, 0.7, 0.35, -0.45, 0.4, 0.3, 1],
];

const GRID_COLS = 4;
const GRID_ROWS = 3;
const HERO_SLOT: [number, number] = [1, 1];

/** Slot of each sheet in the ordered wall: hero takes the centre-left slot, two sheets stay loose. */
const GRID_SLOTS: Array<[number, number] | null> = (() => {
  const slots: Array<[number, number] | null> = [];
  const free: Array<[number, number]> = [];
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      if (col === HERO_SLOT[0] && row === HERO_SLOT[1]) continue;
      free.push([col, row]);
    }
  }
  for (let i = 0; i < SHEET_COUNT; i += 1) {
    if (i === 0) slots.push(HERO_SLOT);
    else if (i - 1 < free.length) slots.push(free[i - 1]);
    else slots.push(null);
  }
  return slots;
})();

type Target = { texture: WebGLTexture; framebuffer: WebGLFramebuffer; width: number; height: number };

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("shader allocation failed");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`shader compile failed: ${log}`);
  }
  return shader;
}

function link(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const vs = compile(gl, gl.VERTEX_SHADER, vertex);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
  const program = gl.createProgram();
  if (!program) throw new Error("program allocation failed");
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`program link failed: ${log}`);
  }
  return program;
}

function createTarget(gl: WebGL2RenderingContext, width: number, height: number, float: boolean): Target {
  const texture = gl.createTexture();
  const framebuffer = gl.createFramebuffer();
  if (!texture || !framebuffer) throw new Error("render target allocation failed");
  gl.bindTexture(gl.TEXTURE_2D, texture);
  if (float) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { texture, framebuffer, width, height };
}

function deleteTarget(gl: WebGL2RenderingContext, target: Target | null): void {
  if (!target) return;
  gl.deleteFramebuffer(target.framebuffer);
  gl.deleteTexture(target.texture);
}

function StaticFallback() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0e0d0c]" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_78%_38%,#5b4a3c_0%,#2a231e_38%,#0e0d0c_78%)]" />
      <div className="absolute right-[8%] top-[14%] h-[62%] w-[34%] -rotate-6 rounded-xs bg-[#f4f0e8]/80 shadow-2xl" />
      <div className="absolute right-[16%] top-[24%] h-[54%] w-[30%] rotate-3 rounded-xs bg-[#fbfaf5]/90 shadow-2xl" />
    </div>
  );
}

/**
 * Real-time paper room. The canvas is fixed behind the page and reads scroll itself:
 * q = scrollY / viewport height, so the choreography is tied to the three text stages.
 */
export function HomeScene({ reducedMotion }: { reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
    if (!gl) {
      setFailed(true);
      return;
    }

    let disposed = false;
    let raf = 0;
    const disposers: Array<() => void> = [];

    try {
      const floatBuffers = Boolean(gl.getExtension("EXT_color_buffer_float"));
      const anisotropy = gl.getExtension("EXT_texture_filter_mipmap_anisotropic");

      const sceneProgram = link(gl, shaders.fullscreenVertex, shaders.sceneFragment);
      const dustProgram = link(gl, shaders.dustVertex, shaders.dustFragment);
      const volProgram = link(gl, shaders.fullscreenVertex, shaders.volumetricFragment);
      const compositeProgram = link(gl, shaders.fullscreenVertex, shaders.compositeFragment);
      disposers.push(() => {
        gl.deleteProgram(sceneProgram);
        gl.deleteProgram(dustProgram);
        gl.deleteProgram(volProgram);
        gl.deleteProgram(compositeProgram);
      });

      // Page textures, drawn once. The hero sheet is drawn at 2x on roomy screens so its print stays crisp.
      const heroScale = window.innerWidth >= 900 && (window.devicePixelRatio || 1) >= 1 ? 2 : 1;
      const pages = createPaperTextures(heroScale);
      const heroTexture = gl.createTexture();
      const pageTexture = gl.createTexture();
      const penTexture = gl.createTexture();
      if (!heroTexture || !pageTexture || !penTexture) throw new Error("texture allocation failed");
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.bindTexture(gl.TEXTURE_2D, heroTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pages.hero);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, pageTexture);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(PAGE_W, PAGE_H))) + 1, gl.RGBA8, PAGE_W, PAGE_H, pages.pages.length);
      pages.pages.forEach((page, layer) => {
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, PAGE_W, PAGE_H, 1, gl.RGBA, gl.UNSIGNED_BYTE, page);
      });
      gl.bindTexture(gl.TEXTURE_2D, penTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pages.pen);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      const maxAnisotropy = anisotropy ? Math.min(8, gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 0;
      for (const [target, texture] of [
        [gl.TEXTURE_2D, heroTexture],
        [gl.TEXTURE_2D_ARRAY, pageTexture],
        [gl.TEXTURE_2D, penTexture],
      ] as const) {
        gl.bindTexture(target, texture);
        gl.generateMipmap(target);
        gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (anisotropy && maxAnisotropy > 1) {
          gl.texParameterf(target, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, maxAnisotropy);
        }
      }
      disposers.push(() => {
        gl.deleteTexture(heroTexture);
        gl.deleteTexture(pageTexture);
        gl.deleteTexture(penTexture);
      });

      // Dust motes: one static seed buffer, animated in the vertex shader.
      const dustVao = gl.createVertexArray();
      const dustBuffer = gl.createBuffer();
      if (!dustVao || !dustBuffer) throw new Error("buffer allocation failed");
      const seeds = new Float32Array(DUST_COUNT * 4);
      for (let i = 0; i < seeds.length; i += 1) seeds[i] = rnd(i * 0.37 + 1, i * 0.11 + 2);
      gl.bindVertexArray(dustVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, dustBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      disposers.push(() => {
        gl.deleteVertexArray(dustVao);
        gl.deleteBuffer(dustBuffer);
      });

      const emptyVao = gl.createVertexArray();
      if (!emptyVao) throw new Error("vertex array allocation failed");
      disposers.push(() => gl.deleteVertexArray(emptyVao));

      const locations = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
      const loc = (program: WebGLProgram, name: string) => {
        let map = locations.get(program);
        if (!map) {
          map = new Map();
          locations.set(program, map);
        }
        if (!map.has(name)) map.set(name, gl.getUniformLocation(program, name));
        return map.get(name) ?? null;
      };

      const posData = new Float32Array(SHEET_COUNT * 4);
      const rotData = new Float32Array(SHEET_COUNT * 9);
      const miscData = new Float32Array(SHEET_COUNT * 4);
      const viewProj = new Float32Array(16);

      const winRight = normalize3(cross([0, 1, 0], LIGHT_DIR));
      const winUp = cross(LIGHT_DIR, winRight);
      // Anchor the beam on the hero sheet's resting place so the window never slides.
      const heroRest: Vec3 = [CLOUD[0][0], CLOUD[0][1], CLOUD[0][2]];
      const onAxis: Vec3 = [
        heroRest[0] - HERO_IN_WINDOW[0] * winRight[0] - HERO_IN_WINDOW[1] * winUp[0],
        heroRest[1] - HERO_IN_WINDOW[0] * winRight[1] - HERO_IN_WINDOW[1] * winUp[1],
        heroRest[2] - HERO_IN_WINDOW[0] * winRight[2] - HERO_IN_WINDOW[1] * winUp[2],
      ];
      const axisLength = (onAxis[2] - WALL_Z) / LIGHT_DIR[2];
      const winCenter: Vec3 = [
        onAxis[0] - LIGHT_DIR[0] * axisLength,
        onAxis[1] - LIGHT_DIR[1] * axisLength,
        WALL_Z,
      ];
      const winDist = axisLength + 2.5;

      const setCommon = (program: WebGLProgram, time: number, cam: { pos: Vec3; right: Vec3; up: Vec3; fwd: Vec3; tanHalfFov: number; aspect: number }) => {
        gl.uniform4fv(loc(program, "uPos[0]"), posData);
        gl.uniformMatrix3fv(loc(program, "uRot[0]"), false, rotData);
        gl.uniform4fv(loc(program, "uMisc[0]"), miscData);
        gl.uniform3fv(loc(program, "uLightDir"), LIGHT_DIR);
        gl.uniform3fv(loc(program, "uWinCenter"), winCenter);
        gl.uniform3fv(loc(program, "uWinRight"), winRight);
        gl.uniform3fv(loc(program, "uWinUp"), winUp);
        gl.uniform2fv(loc(program, "uWinHalf"), WIN_HALF);
        gl.uniform1f(loc(program, "uWinDist"), winDist);
        gl.uniform3fv(loc(program, "uCamPos"), cam.pos);
        gl.uniform3fv(loc(program, "uCamRight"), cam.right);
        gl.uniform3fv(loc(program, "uCamUp"), cam.up);
        gl.uniform3fv(loc(program, "uCamFwd"), cam.fwd);
        gl.uniform1f(loc(program, "uTanHalfFov"), cam.tanHalfFov);
        gl.uniform1f(loc(program, "uAspect"), cam.aspect);
        gl.uniform1f(loc(program, "uTime"), time);
        gl.uniform1f(loc(program, "uWallZ"), WALL_Z);
      };

      let sceneTarget: Target | null = null;
      let volTarget: Target | null = null;
      let sceneScale = 1;
      let frameMs = 16;
      let frameCount = 0;
      let lastTime = 0;
      const startTime = performance.now();
      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      let scrollQ = reducedMotion ? 0 : clamp(window.scrollY / Math.max(window.innerHeight, 1), 0, 3);

      const onPointerMove = (event: PointerEvent) => {
        pointer.tx = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
        pointer.ty = 1 - (event.clientY / Math.max(window.innerHeight, 1)) * 2;
      };
      const onContextLost = (event: Event) => {
        event.preventDefault();
        setFailed(true);
      };
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      canvas.addEventListener("webglcontextlost", onContextLost);
      disposers.push(() => {
        window.removeEventListener("pointermove", onPointerMove);
        canvas.removeEventListener("webglcontextlost", onContextLost);
      });

      const render = (now: number) => {
        if (disposed) return;
        const dt = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;
        const time = reducedMotion ? 6 : (now - startTime) / 1000;
        frameCount += 1;

        // Canvas + render targets.
        const cssW = Math.max(canvas.clientWidth, 1);
        const cssH = Math.max(canvas.clientHeight, 1);
        const dpr = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(2.4e6 / (cssW * cssH)));
        const width = Math.round(cssW * dpr);
        const height = Math.round(cssH * dpr);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        const sceneW = Math.max(Math.round(width * sceneScale), 2);
        const sceneH = Math.max(Math.round(height * sceneScale), 2);
        if (!sceneTarget || sceneTarget.width !== sceneW || sceneTarget.height !== sceneH) {
          deleteTarget(gl, sceneTarget);
          deleteTarget(gl, volTarget);
          sceneTarget = createTarget(gl, sceneW, sceneH, floatBuffers);
          volTarget = createTarget(gl, Math.max(sceneW >> 2, 2), Math.max(sceneH >> 2, 2), floatBuffers);
        }

        // Layout: 0 = portrait, 1 = landscape.
        const aspect = cssW / cssH;
        const m = smooth(0.75, 1.45, aspect);

        if (!reducedMotion) {
          const targetQ = clamp(window.scrollY / Math.max(window.innerHeight, 1), 0, 3);
          scrollQ += (targetQ - scrollQ) * (1 - Math.exp(-dt * 9));
          pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 3.5));
          pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 3.5));
        }
        const q = scrollQ;

        // Camera.
        const camPos: Vec3 = [
          lerp(0.0, 0.42, m) + pointer.x * 0.3 * lerp(0.4, 1, m),
          lerp(0.62, 0.02, m) + pointer.y * 0.16,
          lerp(6.2, 5.25, smooth(0.4, 2.2, q)),
        ];
        const camFwd = normalize3([
          -0.02 + pointer.x * 0.05,
          -0.01 + pointer.y * 0.04,
          -1,
        ]);
        const camRight = normalize3(cross(camFwd, [0, 1, 0]));
        const camUp = cross(camRight, camFwd);
        const fovDeg = lerp(clamp((2 * Math.atan(0.2309 / aspect) * 180) / Math.PI, 34, 58), 34, m);
        const tanHalfFov = Math.tan((fovDeg * Math.PI) / 360);

        // Sheets.
        const gridYaw = lerp(-0.25, -0.42, m);
        const gridRight: Vec3 = [Math.cos(gridYaw), 0, -Math.sin(gridYaw)];
        const gridCenter: Vec3 = [lerp(0.35, 1.9, m), lerp(-0.2, 0.0, m), lerp(0.2, 0.6, m)];
        const cellW = lerp(1.18, 1.32, m);
        const cellH = lerp(1.6, 1.78, m);
        const stackCenter: Vec3 = [lerp(0.0, 1.02, m), lerp(-0.45, -0.02, m), lerp(2.3, 1.6, m)];
        let heroPos: Vec3 = [0, 0, 0];

        for (let i = 0; i < SHEET_COUNT; i += 1) {
          const c = CLOUD[i];
          const stagger = i * 0.014;
          const wB = smooth(0.35 + stagger, 1.05 + stagger, q);
          const wC = smooth(1.85 + stagger * 0.6, 2.5 + stagger * 0.6, q);

          // A — drifting in the air.
          let ax = c[0];
          let ay = c[1];
          let az = c[2];
          if (i === 0) {
            ax = lerp(0.0, c[0], m);
            ay = lerp(-0.55, c[1], m);
            az = lerp(2.2, c[2], m);
          } else {
            ax = c[0] * lerp(0.45, 1, m);
            ay = c[1] * 0.85 - 0.35 * (1 - m);
          }
          const floatAmp = 0.075 * (1 - 0.8 * wC);
          ax += Math.sin(time * 0.21 + i * 1.7) * floatAmp;
          ay += Math.sin(time * 0.17 + i * 2.3) * floatAmp;
          az += Math.sin(time * 0.13 + i * 3.1) * floatAmp;
          const qa = quatFromEuler(
            c[3] + Math.sin(time * 0.19 + i) * 0.05,
            c[4] + Math.sin(time * 0.15 + i * 1.3) * 0.04,
            c[5] + Math.sin(time * 0.12 + i * 2.1) * 0.04,
          );

          // B — filed into an ordered wall.
          const slot = GRID_SLOTS[i];
          let bx: number;
          let by: number;
          let bz: number;
          let yawB = gridYaw + (rnd(i, 1) - 0.5) * 0.05;
          let rollB = (rnd(i, 2) - 0.5) * 0.04;
          const pitchB = (rnd(i, 3) - 0.5) * 0.03;
          if (slot) {
            const dx = (slot[0] - (GRID_COLS - 1) / 2) * cellW;
            const dy = ((GRID_ROWS - 1) / 2 - slot[1]) * cellH;
            bx = gridCenter[0] + gridRight[0] * dx;
            by = gridCenter[1] + dy;
            bz = gridCenter[2] + gridRight[2] * dx;
          } else {
            const side = i % 2 === 0 ? 1 : -1;
            const dx = side * (GRID_COLS / 2) * cellW;
            bx = gridCenter[0] + gridRight[0] * dx;
            by = gridCenter[1] + side * 0.9 * cellH;
            bz = gridCenter[2] + gridRight[2] * dx + 0.7;
            yawB += side * 0.55;
            rollB += side * 0.3;
          }
          const qb = quatFromEuler(yawB, pitchB, rollB);

          // C — squared into one paper.
          const pile = i === 0 ? 0 : i;
          const cx = stackCenter[0] - 0.006 * pile + (rnd(i, 4) - 0.5) * 0.05 * (i === 0 ? 0 : 1);
          const cy = stackCenter[1] + 0.006 * pile + (rnd(i, 5) - 0.5) * 0.05 * (i === 0 ? 0 : 1);
          const cz = stackCenter[2] + (i === 0 ? 0.18 : -0.045 * pile);
          const qc = quatFromEuler(-0.13 + (rnd(i, 6) - 0.5) * 0.14 * (i === 0 ? 0 : 1), 0.02 * (rnd(i, 7) - 0.5), -0.03 + (rnd(i, 8) - 0.5) * 0.16 * (i === 0 ? 0 : 1));

          // Intro: sheets arrive out of the dark, one after another.
          const intro = reducedMotion ? 1 : easeOut((time - 0.15 - i * 0.07) / 1.7);
          const away = (1 - intro) * 3.4;

          const px = lerp(lerp(ax, bx, wB), cx, wC);
          const py = lerp(lerp(ay, by, wB), cy, wC) + away * 0.18;
          const pz = lerp(lerp(az, bz, wB), cz, wC) - away;
          const orientation = slerp(slerp(qa, qb, wB), qc, wC);

          posData[i * 4] = px;
          posData[i * 4 + 1] = py;
          posData[i * 4 + 2] = pz;
          posData[i * 4 + 3] = lerp(c[6], 0.5, wB) + (0.06 * wC);
          writeRotation(orientation, rotData, i * 9);
          miscData[i * 4] = i === 0 ? 0 : c[8] - 1;
          miscData[i * 4 + 1] = lerp(lerp(c[7] + Math.sin(time * 0.5 + i * 1.9) * 0.04, 0.05, wB), 0.025, wC);
          miscData[i * 4 + 2] = (rnd(i, 9) - 0.5) * 0.7 * (1 - wB);
          miscData[i * 4 + 3] = rnd(i, 10);
          if (i === 0) heroPos = [px, py, pz];
        }

        // Projection for the dust.
        const near = 0.1;
        const far = 40;
        const f = 1 / tanHalfFov;
        const rx = camRight;
        const uy = camUp;
        const fw = camFwd;
        const projA = (far + near) / (near - far);
        const projB = (2 * far * near) / (near - far);
        const depth = dot(fw, camPos);
        // Column-major projection * view.
        viewProj[0] = (f / aspect) * rx[0];
        viewProj[1] = f * uy[0];
        viewProj[2] = -projA * fw[0];
        viewProj[3] = fw[0];
        viewProj[4] = (f / aspect) * rx[1];
        viewProj[5] = f * uy[1];
        viewProj[6] = -projA * fw[1];
        viewProj[7] = fw[1];
        viewProj[8] = (f / aspect) * rx[2];
        viewProj[9] = f * uy[2];
        viewProj[10] = -projA * fw[2];
        viewProj[11] = fw[2];
        viewProj[12] = -(f / aspect) * dot(rx, camPos);
        viewProj[13] = -f * dot(uy, camPos);
        viewProj[14] = projA * depth + projB;
        viewProj[15] = -depth;

        const cam = { pos: camPos, right: camRight, up: camUp, fwd: camFwd, tanHalfFov, aspect };
        const focus = Math.hypot(heroPos[0] - camPos[0], heroPos[1] - camPos[1], heroPos[2] - camPos[2]);
        const unit = sceneH / 900;
        const aperture = 88 * unit;
        const maxCoc = 13 * unit * sceneScale;
        const penProgress = smooth(2.15, 2.9, q);

        // 1 — room, wall and paper.
        gl.bindFramebuffer(gl.FRAMEBUFFER, sceneTarget.framebuffer);
        gl.viewport(0, 0, sceneTarget.width, sceneTarget.height);
        gl.disable(gl.BLEND);
        gl.useProgram(sceneProgram);
        setCommon(sceneProgram, time, cam);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, heroTexture);
        gl.uniform1i(loc(sceneProgram, "uHero"), 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, penTexture);
        gl.uniform1i(loc(sceneProgram, "uPen"), 1);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, pageTexture);
        gl.uniform1i(loc(sceneProgram, "uPages"), 2);
        gl.uniform1f(loc(sceneProgram, "uPixelAngle"), (2 * tanHalfFov) / sceneTarget.height);
        gl.uniform1f(loc(sceneProgram, "uPenProgress"), penProgress);
        gl.uniform3f(loc(sceneProgram, "uKeyColor"), 1.3, 1.16, 0.98);
        gl.uniform3f(loc(sceneProgram, "uAmbient"), 0.08, 0.083, 0.094);
        gl.uniform3f(loc(sceneProgram, "uFogColor"), 0.016, 0.014, 0.012);
        gl.uniform3f(loc(sceneProgram, "uPaperColor"), 0.93, 0.91, 0.86);
        gl.uniform3f(loc(sceneProgram, "uPenColor"), 0.78, 0.05, 0.09);
        gl.uniform3f(loc(sceneProgram, "uWallColor"), 0.21, 0.185, 0.16);
        gl.bindVertexArray(emptyVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // 2 — dust in the beam.
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(dustProgram);
        setCommon(dustProgram, time, cam);
        gl.uniformMatrix4fv(loc(dustProgram, "uViewProj"), false, viewProj);
        gl.uniform1f(loc(dustProgram, "uViewportHeight"), sceneTarget.height);
        gl.uniform1f(loc(dustProgram, "uFocus"), focus);
        gl.uniform1f(loc(dustProgram, "uAperture"), aperture);
        gl.uniform1f(loc(dustProgram, "uMaxCoc"), maxCoc);
        gl.uniform3f(loc(dustProgram, "uDustColor"), 0.95, 0.82, 0.62);
        gl.bindVertexArray(dustVao);
        gl.drawArrays(gl.POINTS, 0, DUST_COUNT);
        gl.disable(gl.BLEND);

        // 3 — light scattered by the air, at quarter resolution.
        if (volTarget) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, volTarget.framebuffer);
          gl.viewport(0, 0, volTarget.width, volTarget.height);
          gl.useProgram(volProgram);
          setCommon(volProgram, time, cam);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, sceneTarget.texture);
          gl.uniform1i(loc(volProgram, "uScene"), 0);
          gl.uniform1f(loc(volProgram, "uFrame"), reducedMotion ? 0 : frameCount % 64);
          gl.uniform3f(loc(volProgram, "uVolColor"), 0.026, 0.022, 0.017);
          gl.bindVertexArray(emptyVao);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }

        // 4 — lens: depth of field, bloom of the air, film response, grain.
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, width, height);
        gl.useProgram(compositeProgram);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, sceneTarget.texture);
        gl.uniform1i(loc(compositeProgram, "uScene"), 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, volTarget ? volTarget.texture : sceneTarget.texture);
        gl.uniform1i(loc(compositeProgram, "uVol"), 1);
        gl.uniform2f(loc(compositeProgram, "uSceneSize"), sceneTarget.width, sceneTarget.height);
        gl.uniform2f(loc(compositeProgram, "uVolSize"), volTarget ? volTarget.width : sceneTarget.width, volTarget ? volTarget.height : sceneTarget.height);
        gl.uniform1f(loc(compositeProgram, "uFocus"), focus);
        gl.uniform1f(loc(compositeProgram, "uAperture"), aperture);
        gl.uniform1f(loc(compositeProgram, "uMaxCoc"), maxCoc);
        gl.uniform1f(loc(compositeProgram, "uDof"), floatBuffers ? 1 : 0);
        gl.uniform1f(loc(compositeProgram, "uExposure"), 1.0);
        gl.uniform1f(loc(compositeProgram, "uTime"), time);
        gl.uniform1f(loc(compositeProgram, "uReveal"), floatBuffers ? smooth(0, 1.1, time) : 1);
        gl.bindVertexArray(emptyVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);

        // Adaptive resolution: hold the frame rate before holding the pixels.
        if (!reducedMotion && dt > 0) {
          frameMs += (dt * 1000 - frameMs) * 0.05;
          if (frameCount % 45 === 0) {
            const next = frameMs > 24 ? Math.max(sceneScale - 0.12, 0.5) : frameMs < 13 ? Math.min(sceneScale + 0.06, 1) : sceneScale;
            sceneScale = next;
          }
        }
      };

      const loop = (now: number) => {
        if (disposed) return;
        render(now);
        raf = window.requestAnimationFrame(loop);
      };

      if (reducedMotion) {
        render(performance.now());
        const onResize = () => render(performance.now());
        window.addEventListener("resize", onResize);
        disposers.push(() => window.removeEventListener("resize", onResize));
      } else {
        raf = window.requestAnimationFrame(loop);
      }

      disposers.push(() => {
        deleteTarget(gl, sceneTarget);
        deleteTarget(gl, volTarget);
      });
    } catch (error) {
      console.error("HomeScene unavailable", error);
      setFailed(true);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(raf);
      disposers.forEach((dispose) => dispose());
    };
  }, [reducedMotion]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#0e0d0c]">
      {failed ? <StaticFallback /> : <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />}
    </div>
  );
}
