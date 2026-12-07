/**
 * GLSL for the landing scene: a room with one window, a wall, and paper in the air.
 * Sheets are analytic curved quads, so every pixel is exact: no meshes, no shadow maps.
 */

export const SHEET_COUNT = 14;

const fullscreenVertex = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const common = /* glsl */ `
precision highp float;

#define N_SHEETS ${SHEET_COUNT}
#define ASPECT 1.41421356

uniform vec4 uPos[N_SHEETS];   // xyz centre, w half width
uniform mat3 uRot[N_SHEETS];   // columns: right, up, normal
uniform vec4 uMisc[N_SHEETS];  // x page layer, y curl, z curl origin, w seed
uniform vec3 uLightDir;
uniform vec3 uWinCenter;
uniform vec3 uWinRight;
uniform vec3 uWinUp;
uniform vec2 uWinHalf;
uniform float uWinDist;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform float uTanHalfFov;
uniform float uAspect;
uniform float uTime;
uniform float uWallZ;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}

float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hash13(i), hash13(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), f.x), f.y);
  float b = mix(mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), f.x), f.y);
  return mix(a, b, f.z);
}

float fbm(vec2 p) {
  float amp = 0.5;
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    sum += amp * vnoise(p);
    p = p * 2.03 + 17.1;
    amp *= 0.5;
  }
  return sum;
}

// Light shaped by a tall window with mullions, travelling along uLightDir.
float windowLight(vec3 p) {
  vec3 d = p - uWinCenter;
  float s = uWinDist - dot(d, uLightDir);
  if (s <= 0.0) return 0.0;
  vec2 w = vec2(dot(d, uWinRight), dot(d, uWinUp));
  float blur = 0.03 + 0.034 * s;
  vec2 e = abs(w) - uWinHalf;
  float frame = 1.0 - smoothstep(-blur, blur, max(e.x, e.y));
  float bar = 0.07;
  float mb = blur * 0.7;
  float mull = smoothstep(bar - mb, bar + mb, abs(w.x))
             * smoothstep(bar - mb, bar + mb, abs(w.y - uWinHalf.y * 0.34))
             * smoothstep(bar - mb, bar + mb, abs(w.y + uWinHalf.y * 0.34));
  return frame * mix(1.0, mull, 0.62);
}

// Soft shadow cast by every sheet except 'self'. x = light left, y = how much paper it passed through.
vec2 sheetShadow(vec3 p, int self) {
  float lit = 1.0;
  float warm = 0.0;
  for (int j = 0; j < N_SHEETS; j++) {
    if (j == self) continue;
    vec3 oc = p - uPos[j].xyz;
    // Cheap reject: the sheet centre must lie ahead of p along the light, and near the ray.
    float along = -dot(oc, uLightDir);
    if (along <= 0.0) continue;
    float reach = uPos[j].w * 1.732 + 0.16;
    if (dot(oc, oc) - along * along > reach * reach) continue;
    vec3 n = uRot[j][2];
    float denom = dot(uLightDir, n);
    if (abs(denom) < 1e-4) continue;
    float t = -dot(oc, n) / denom;
    if (t <= 0.0005) continue;
    vec3 h = oc + uLightDir * t;
    vec2 hs = vec2(uPos[j].w, uPos[j].w * ASPECT);
    vec2 e = abs(vec2(dot(h, uRot[j][0]), dot(h, uRot[j][1]))) - hs;
    float pen = 0.012 + 0.085 * t;
    float occ = (1.0 - smoothstep(-pen, pen, max(e.x, e.y))) * mix(0.9, 0.6, clamp(t * 0.4, 0.0, 1.0));
    lit *= 1.0 - occ;
    warm = max(warm, occ);
  }
  return vec2(lit, warm);
}

float fogAmount(float t) {
  return 1.0 - exp(-pow(max(t - 3.2, 0.0) * 0.105, 2.0));
}
`;

const sceneFragment = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2DArray;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uHero;
uniform sampler2DArray uPages;
uniform sampler2D uPen;
uniform float uPixelAngle;
uniform float uPenProgress;
uniform vec3 uKeyColor;
uniform vec3 uAmbient;
uniform vec3 uFogColor;
uniform vec3 uPaperColor;
uniform vec3 uPenColor;
uniform vec3 uWallColor;

${common}

float hitSheet(int i, vec3 ro, vec3 rd, out vec2 lp, out vec3 nl) {
  mat3 R = uRot[i];
  vec3 oc = ro - uPos[i].xyz;
  // Cheap reject against the sheet's bounding sphere before solving the surface.
  float along = -dot(oc, rd);
  if (along <= 0.0) return -1.0;
  float reach = uPos[i].w * 1.732 + 0.16;
  if (dot(oc, oc) - along * along > reach * reach) return -1.0;
  vec3 lo = vec3(dot(oc, R[0]), dot(oc, R[1]), dot(oc, R[2]));
  vec3 ld = vec3(dot(rd, R[0]), dot(rd, R[1]), dot(rd, R[2]));
  float k = uMisc[i].y;
  float y0 = uMisc[i].z;
  float a = k * ld.y * ld.y;
  float b = 2.0 * k * (lo.y - y0) * ld.y - ld.z;
  float c = k * (lo.y - y0) * (lo.y - y0) - lo.z;
  float t;
  if (abs(a) < 1e-7) {
    if (abs(b) < 1e-7) return -1.0;
    t = -c / b;
  } else {
    float disc = b * b - 4.0 * a * c;
    if (disc < 0.0) return -1.0;
    float sq = sqrt(disc);
    float ta = (-b - sq) / (2.0 * a);
    float tb = (-b + sq) / (2.0 * a);
    float tmin = min(ta, tb);
    t = tmin > 0.0 ? tmin : max(ta, tb);
  }
  if (t <= 0.001) return -1.0;
  lp = lo.xy + ld.xy * t;
  float hx = uPos[i].w;
  float slack = t * uPixelAngle * 3.0 + 0.002;
  if (abs(lp.x) > hx + slack || abs(lp.y) > hx * ASPECT + slack) return -1.0;
  nl = normalize(vec3(0.0, -2.0 * k * (lp.y - y0), 1.0));
  return t;
}

vec3 pageColor(int i, vec2 lp, float hx, bool back) {
  vec2 uv = lp / vec2(hx, hx * ASPECT) + 0.5;
  if (back) uv.x = 1.0 - uv.x;
  vec3 heroTex = texture(uHero, uv).rgb;
  vec3 pageTex = texture(uPages, vec3(uv, uMisc[i].x)).rgb;
  vec3 tex = pow(i == 0 ? heroTex : pageTex, vec3(2.2));
  vec4 pen = texture(uPen, uv);
  if (i == 0 && !back) {
    float reveal = smoothstep(uPenProgress + 0.006, uPenProgress - 0.006, pen.g);
    tex = mix(tex, tex * uPenColor, pen.r * reveal * 0.94);
  }
  if (back) tex = mix(uPaperColor, tex, 0.12);
  float fibre = fbm(lp * 70.0 + uMisc[i].w * 19.0);
  float cloud = vnoise(lp * 5.0 + uMisc[i].w * 7.0);
  return vec3(step(0.5, fract(abs(lp.x) / hx * 4.0)), step(0.5, fract(abs(lp.y) / (hx * ASPECT) * 4.0)), 0.0);
}

vec3 shadeSheet(int i, vec3 p, vec2 lp, vec3 nl, vec3 rd, float t) {
  mat3 R = uRot[i];
  float hx = uPos[i].w;
  vec3 n = R * nl;
  bool back = dot(n, rd) > 0.0;
  vec3 nn = back ? -n : n;
  vec3 page = pageColor(i, lp, hx, back);

  float ndl = dot(nn, uLightDir);
  float diffuse = max(ndl, 0.0);
  float through = max(-ndl, 0.0);
  vec2 sh = sheetShadow(p + nn * 0.003, i);
  vec3 key = uKeyColor * windowLight(p) * sh.x * mix(vec3(1.0), vec3(1.0, 0.9, 0.78), sh.y);

  float hemi = 0.55 + 0.45 * nn.y;
  vec3 col = page * (uAmbient * hemi + key * diffuse + key * through * 0.4 * vec3(1.0, 0.86, 0.68));

  vec3 hv = normalize(uLightDir - rd);
  col += key * pow(max(dot(nn, hv), 0.0), 26.0) * 0.05;

  return mix(col, uFogColor, fogAmount(t));
}

vec3 shadeWall(vec3 p, float t) {
  vec2 sh = sheetShadow(p, -1);
  vec3 key = uKeyColor * windowLight(p) * sh.x * mix(vec3(1.0), vec3(1.0, 0.9, 0.78), sh.y);
  float mottle = fbm(p.xy * 0.5 + 3.7);
  float grain = vnoise(p.xy * 26.0);
  vec3 albedo = uWallColor * (0.8 + 0.42 * mottle) * (0.96 + 0.08 * grain);
  float hemi = 0.62 + 0.38 * smoothstep(-3.0, 3.0, p.y);
  vec3 col = albedo * (uAmbient * hemi + key);
  return mix(col, uFogColor, fogAmount(t));
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 ro = uCamPos;
  vec3 rd = normalize(uCamFwd + uCamRight * (ndc.x * uTanHalfFov * uAspect) + uCamUp * (ndc.y * uTanHalfFov));

  int i0 = -1;
  float t0 = 1e9;
  float cov0 = 0.0;
  vec2 lp0 = vec2(0.0);
  vec3 nl0 = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < N_SHEETS; i++) {
    vec2 lp;
    vec3 nl;
    float t = hitSheet(i, ro, rd, lp, nl);
    if (t > 0.0 && t < t0) {
      float hx = uPos[i].w;
      float edge = min(hx - abs(lp.x), hx * ASPECT - abs(lp.y));
      float fw = t * uPixelAngle / max(abs(dot(rd, uRot[i][2])), 0.06);
      float cov = clamp(edge / fw + 0.5, 0.0, 1.0);
      if (cov > 0.0) {
        i0 = i;
        t0 = t;
        cov0 = cov;
        lp0 = lp;
        nl0 = nl;
      }
    }
  }

  float tWall = (uWallZ - ro.z) / min(rd.z, -1e-3);
  vec3 col;
  float depth;
  if (i0 < 0) {
    col = shadeWall(ro + rd * tWall, tWall);
    depth = tWall;
  } else if (cov0 >= 0.999) {
    col = shadeSheet(i0, ro + rd * t0, lp0, nl0, rd, t0);
    depth = t0;
  } else {
    int i1 = -1;
    float t1 = 1e9;
    vec2 lp1 = vec2(0.0);
    vec3 nl1 = vec3(0.0, 0.0, 1.0);
    for (int i = 0; i < N_SHEETS; i++) {
      vec2 lp;
      vec3 nl;
      float t = hitSheet(i, ro, rd, lp, nl);
      if (t > t0 + 1e-4 && t < t1) {
        i1 = i;
        t1 = t;
        lp1 = lp;
        nl1 = nl;
      }
    }
    vec3 front = shadeSheet(i0, ro + rd * t0, lp0, nl0, rd, t0);
    vec3 behind;
    float depthBehind;
    if (i1 >= 0) {
      behind = shadeSheet(i1, ro + rd * t1, lp1, nl1, rd, t1);
      depthBehind = t1;
    } else {
      behind = shadeWall(ro + rd * tWall, tWall);
      depthBehind = tWall;
    }
    col = mix(behind, front, cov0);
    depth = mix(depthBehind, t0, cov0);
  }

  fragColor = vec4(col, depth);
}
`;

const dustVertex = /* glsl */ `#version 300 es
layout(location = 0) in vec4 aSeed;

uniform mat4 uViewProj;
uniform float uViewportHeight;
uniform float uFocus;
uniform float uAperture;
uniform float uMaxCoc;
uniform vec3 uDustColor;

out vec3 vColor;

${common}

void main() {
  vec3 p = (aSeed.xyz - 0.5) * vec3(9.0, 5.6, 7.0) + vec3(0.8, 0.0, -0.2);
  p += 0.24 * vec3(sin(uTime * 0.13 + aSeed.w * 31.0),
                   sin(uTime * 0.09 + aSeed.w * 17.0) * 0.6 + uTime * 0.012,
                   cos(uTime * 0.11 + aSeed.w * 23.0));
  p.y = mod(p.y + 2.8, 5.6) - 2.8;

  vec3 ray = p - uCamPos;
  float depth = length(ray);
  float lit = windowLight(p);
  if (lit > 0.001) {
    for (int j = 0; j < N_SHEETS; j++) {
      vec3 oc = uCamPos - uPos[j].xyz;
      vec3 n = uRot[j][2];
      float denom = dot(ray, n);
      if (abs(denom) < 1e-4) continue;
      float tt = -dot(oc, n) / denom;
      if (tt <= 0.0 || tt >= 1.0) continue;
      vec3 h = oc + ray * tt;
      vec2 hs = vec2(uPos[j].w, uPos[j].w * ASPECT);
      vec2 e = abs(vec2(dot(h, uRot[j][0]), dot(h, uRot[j][1]))) - hs;
      if (max(e.x, e.y) < 0.0) {
        lit = 0.0;
        break;
      }
    }
    lit *= sheetShadow(p, -1).x;
  }
  if (p.z < uWallZ) lit = 0.0;

  float coc = clamp(abs(1.0 / uFocus - 1.0 / depth) * uAperture, 0.0, uMaxCoc);
  float size = (1.3 + aSeed.w * 1.7) * (uViewportHeight / 900.0) + coc * 0.9;
  float energy = lit * (0.35 + 0.65 * fract(aSeed.w * 7.3)) / (1.0 + coc * coc * 0.45);
  gl_Position = uViewProj * vec4(p, 1.0);
  gl_PointSize = size;
  vColor = uDustColor * energy;
}
`;

const dustFragment = /* glsl */ `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 fragColor;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float a = smoothstep(1.0, 0.15, dot(c, c));
  fragColor = vec4(vColor * a, 0.0);
}
`;

const volumetricFragment = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uScene;
uniform float uFrame;
uniform vec3 uVolColor;

${common}

void main() {
  float depth = texture(uScene, vUv).a;
  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 rd = normalize(uCamFwd + uCamRight * (ndc.x * uTanHalfFov * uAspect) + uCamUp * (ndc.y * uTanHalfFov));
  float tMax = min(depth, 12.0);
  const int STEPS = 16;
  float dt = tMax / float(STEPS);
  float jitter = hash12(gl_FragCoord.xy + uFrame * 7.31);
  float acc = 0.0;
  for (int i = 0; i < STEPS; i++) {
    float t = (float(i) + jitter) * dt;
    vec3 p = uCamPos + rd * t;
    float l = windowLight(p);
    if (l > 0.002) {
      l *= sheetShadow(p, -1).x;
      float wisp = 0.5 + 0.95 * vnoise3(p * 0.7 + vec3(uTime * 0.015, -uTime * 0.02, 0.0));
      acc += l * wisp;
    }
  }
  fragColor = vec4(uVolColor * acc * dt, 1.0);
}
`;

const compositeFragment = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uScene;
uniform sampler2D uVol;
uniform vec2 uSceneSize;
uniform vec2 uVolSize;
uniform float uFocus;
uniform float uAperture;
uniform float uMaxCoc;
uniform float uDof;
uniform float uExposure;
uniform float uTime;
uniform float uReveal;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float cocOf(float depth) {
  return clamp(abs(1.0 / uFocus - 1.0 / depth) * uAperture, 0.0, uMaxCoc);
}

vec3 depthOfField(vec2 uv) {
  vec4 centre = texture(uScene, uv);
  if (uDof < 0.5) return centre.rgb;
  float centreCoc = cocOf(centre.a);
  vec2 px = 1.0 / uSceneSize;
  vec3 acc = centre.rgb;
  float total = 1.0;
  float radius = 1.2;
  float angle = hash12(gl_FragCoord.xy) * 0.25;
  for (int i = 0; i < 96; i++) {
    if (radius >= uMaxCoc) break;
    angle += 2.39996323;
    vec4 tap = texture(uScene, uv + vec2(cos(angle), sin(angle)) * px * radius);
    float tapCoc = cocOf(tap.a);
    if (tap.a > centre.a) tapCoc = min(tapCoc, centreCoc * 2.0);
    float m = smoothstep(radius - 0.5, radius + 0.5, tapCoc);
    acc += mix(acc / total, tap.rgb, m);
    total += 1.0;
    radius += 1.6 / radius;
  }
  return acc / total;
}

// Linear through the mid-tones so print keeps its contrast, then a soft shoulder into white.
vec3 tone(vec3 x) {
  const float knee = 0.55;
  vec3 over = max(x - knee, 0.0);
  return min(x, vec3(knee)) + (1.0 - knee) * (1.0 - exp(-over / (1.0 - knee)));
}

void main() {
  vec3 col = depthOfField(vUv);

  vec3 vol = vec3(0.0);
  vec2 vpx = 1.0 / uVolSize;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vol += texture(uVol, vUv + vec2(float(x), float(y)) * vpx * 1.6).rgb;
    }
  }
  col += vol / 9.0;

  col = tone(col * uExposure);

  vec2 q = vUv - 0.5;
  float vignette = smoothstep(1.25, 0.3, length(q * vec2(1.0, 0.86)) * 1.55);
  col *= mix(0.42, 1.0, vignette);

  col = pow(col, vec3(1.0 / 2.2));
  float grain = hash12(gl_FragCoord.xy + fract(uTime * 0.37) * 113.0) - 0.5;
  col += grain * 0.032;

  col *= uReveal;
  fragColor = vec4(col, 1.0);
}
`;

export const shaders = {
  fullscreenVertex,
  sceneFragment,
  dustVertex,
  dustFragment,
  volumetricFragment,
  compositeFragment,
};
