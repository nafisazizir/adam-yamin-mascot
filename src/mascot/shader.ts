export const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1), 0, 1); }`

// Object space: 480-unit square, y up, front face towards +z.
export const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uField;
uniform float uPixels;      // side of the output, in pixels
uniform mat3 uTurn;         // object -> view
uniform vec2 uHoles[6];
uniform int uHoleCount;
uniform vec2 uScreen;
uniform vec3 uScreenSize;   // half size, corner radius
uniform vec4 uPanels[2];    // centre, half size
uniform vec4 uPanelInfo[2]; // corner radius, depth, taper, groove
uniform float uPanelShade[2]; // 1: darker than the casing
uniform int uPanelCount;
uniform vec4 uLeds[3];      // centre, half size
uniform int uLedCount;
uniform float uSocketed;    // 1: each light sits in a socket of its own
uniform vec4 uPocket;
uniform int uPattern;       // index in PATTERNS
uniform float uPitch;       // LED spacing, 1 is normal
uniform float uTime;        // seconds
uniform int uBezel;         // index in BEZELS
uniform float uRoom;         // how far a bezel may reach out from the screen
uniform float uUnlit;        // 1: LEDs that are off show faintly
uniform int uGlare;          // index in GLARES
uniform float uPocketRadius;
uniform vec3 uColor;        // linear
uniform vec3 uGlow;         // linear
uniform vec3 uGlowEnd;      // linear, at the bottom of the eyes
uniform float uPower;
uniform vec3 uLedState;     // brightness, sweep position (-1..1), sweep amount
uniform vec4 uEye[3];       // centre (relative to the screen), half size
uniform vec4 uLid[3];       // corner radius, upper lid (0..1), lid slope, cheek (0..1)
out vec4 outColor;

const float T = 14.0;       // half the plate's thickness
const float CAMERA = 1500.0;
#define SCREEN uScreenSize.xy

float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float outline(vec2 p) {
  vec2 c = clamp(p, -239.0, 239.0);
  float d = texture(uField, c / 480.0 + 0.5).r + length(p - c);
  for (int i = 0; i < uHoleCount; i++) d = max(d, 8.0 - length(p - uHoles[i]));
  return d;
}
float screenAt(vec2 p) { return box(p - uScreen, SCREEN, uScreenSize.z); }
float ledAt(vec2 p, int i, float grow) {
  vec4 l = uLeds[i];
  return box(p - l.xy, l.zw + grow, min(l.z, l.w) + grow);
}
int nearestLed(vec2 p) {
  int best = 0;
  for (int i = 1; i < uLedCount; i++) if (ledAt(p, i, 0.0) < ledAt(p, best, 0.0)) best = i;
  return best;
}
float panelAt(vec2 p, int i) {
  vec2 q = p - uPanels[i].xy;
  return box(vec2(max(abs(q.x) + uPanelInfo[i].z * q.y, 0.0), q.y), uPanels[i].zw, uPanelInfo[i].x);
}
// Height of the bezel above (or below) the front of the casing, by index in BEZELS.
float formAt(vec2 p) {
  float s = screenAt(p), R = uRoom, u = clamp(s / R, 0.0, 1.0);
  float sunk = smoothstep(0.0, -1.2, s);
  if (uBezel == 1) return -2.0 * sunk;
  if (uBezel == 2) return 8.0 * sqrt(max(sin(3.14159 * u), 0.0)) * step(0.0, s) * step(s, R) - 3.0 * sunk;
  if (uBezel == 3) return -12.0 * (1.0 - sin(u * 1.5708)) - 1.0 * sunk;
  if (uBezel == 4) return -1.6 * smoothstep(0.6, -0.6, s - R) - 1.6 * sunk;
  return sqrt(max(36.0 - (s - 6.0) * (s - 6.0), 0.0)) - 3.0 * sunk;
}
float heightAt(vec2 p) {
  // A sloping wall around the screen, a sheer one around the LED, sharing one floor.
  float slope = smoothstep(1.0, -11.0, box(p - uScreen, SCREEN + 17.0, uScreenSize.z + 17.0));
  float sheer = smoothstep(0.4, -2.2, box(p - uPocket.xy, uPocket.zw, uPocketRadius));
  // Lights in a row each get a shallow socket of their own.
  float socket = uSocketed < 0.5 ? 0.0 : smoothstep(0.4, -1.4, ledAt(p, nearestLed(p), 3.2));
  float pressed = 0.0;
  for (int i = 0; i < uPanelCount; i++) {
    vec4 info = uPanelInfo[i];
    float d = panelAt(p, i);
    pressed += info.y * (info.w > 0.5 ? smoothstep(2.6, 0.8, abs(d)) : smoothstep(0.6, -1.4, d));
  }
  if (uBezel == 0) return T - max(9.0 * max(slope, sheer), pressed) - 3.5 * socket - 3.0 * smoothstep(0.0, -1.2, screenAt(p));
  return T - pressed - 3.5 * socket + formAt(p);
}
bool raised() { return uBezel == 2 || uBezel == 5; }
float solid(vec3 p) {
  const float bevel = 2.2;
  vec2 w = vec2(outline(p.xy), abs(p.z) - T) + bevel;
  float plate = min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - bevel;
  float body = p.z > 0.0 ? max(plate, (p.z - heightAt(p.xy)) * 0.75) : plate;
  if (raised()) {
    // Ends right at the foot of the bezel; any further out and its border shows on the casing.
    float edge = max(screenAt(p.xy) - (uBezel == 5 ? 12.0 : uRoom), -screenAt(p.xy));
    body = min(body, max(max((p.z - T - formAt(p.xy)) * 0.5, edge), -p.z));
  }
  return body;
}
vec3 normalAt(vec3 p) {
  const vec2 e = vec2(0.7, -0.7);
  return normalize(e.xyy * solid(p + e.xyy) + e.yyx * solid(p + e.yyx) + e.yxy * solid(p + e.yxy) + e.xxx * solid(p + e.xxx));
}
float grain(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y) - 0.5;
}
// Cut one shape by another, keeping the distance round (not spiky) outside the new corners.
float cut(float a, float b) { return min(max(a, b), 0.0) + length(max(vec2(a, b), 0.0)); }
float eyeAt(vec2 q, int i) {
  vec4 e = uEye[i], l = uLid[i];
  if (e.z < 0.5 || e.w < 0.5) return 1e3;
  q -= e.xy;
  float d = box(q, e.zw, min(l.x, min(e.z, e.w)));
  if (l.y > 0.001) d = cut(d, (q.y - e.w * (1.0 - 2.0 * l.y) - l.z * q.x) / sqrt(1.0 + l.z * l.z));
  if (l.w > 0.001) d = cut(d, e.z * 1.15 - length(q - vec2(0.0, -e.w - e.z * 1.15 + 1.25 * e.w * l.w)));
  // Bars are too slim to hollow out, so they smile by bending into an arch.
  if (l.w < -0.001) {
    vec2 a = vec2(abs(q.x), q.y + 10.0), tip = vec2(0.96, 0.28);
    float arch = (tip.y * a.x > tip.x * a.y ? length(a - tip * 21.0) : abs(length(a) - 21.0)) - 10.5;
    d = mix(d, arch, smoothstep(0.1, 0.55, -l.w));
  }
  return d;
}
// 0 for greys, 1 for anything with a clear colour.
float hueOf(vec3 c) { return smoothstep(0.0, 0.5, 1.0 - min(c.r, min(c.g, c.b)) / max(max(c.r, max(c.g, c.b)), 1e-4)); }
vec3 ledLight() { return mix(mix(vec3(0.97), vec3(0.93, 1.0, 0.99), hueOf(uGlow)), uGlow, 0.04); }
// When busy, brightness sweeps along a single bar, or from light to light.
float ledLevel(vec2 p, int i) {
  vec4 l = uLeds[i];
  vec2 q = p - l.xy;
  float along = uLedCount > 1 ? 2.0 * float(i) / float(uLedCount - 1) - 1.0 : l.z > l.w ? q.x / l.z : -q.y / l.w;
  return uLedState.x * mix(1.0, 0.12 + 1.1 * exp(-pow((along - uLedState.y) * 2.2, 2.0)), uLedState.z);
}

const vec3 KEY = vec3(-0.35, 0.62, 0.78);
// How much of the key light reaches a point on the front: 1 in the open, less behind an edge.
float shadeAt(vec3 p) {
  vec3 keyLocal = normalize(KEY) * uTurn;   // transpose multiply: view -> object
  float occ = 0.0;
  for (int i = 1; i <= 4; i++) {
    float t = float(i) * 3.0;
    occ = max(occ, (heightAt(p.xy + keyLocal.xy * t) - p.z - max(keyLocal.z, 0.2) * t * 0.35) / 5.0);
  }
  return 1.0 - 0.88 * clamp(occ, 0.0, 1.0);
}

float eyesAt(vec2 e) { return min(eyeAt(e, 0), min(eyeAt(e, 1), eyeAt(e, 2))); }

// Evens out the patterns, so that one density setting looks equally dense in all of them. By index in PATTERNS.
const float SCALE[9] = float[9](1.0, 0.78, 0.9, 0.8, 0.8, 0.72, 0.68, 0.6, 0.87);
// Size of one repeat.
vec2 cellAt(float k) {
  return k * (uPattern == 0 ? vec2(7.6, 5.8) : uPattern == 1 ? vec2(8.0) : uPattern == 2 ? vec2(10.0, 5.4) : uPattern == 3 ? vec2(17.0, 6.0) : uPattern == 4 ? vec2(9.0, 7.8) : uPattern == 5 ? vec2(9.5) : vec2(1e4, uPattern == 6 ? 6.4 : uPattern == 7 ? 12.5 : 4.6));
}
// The bright marks inside a lit eye, 0 to 1. The classic dots are drawn in display().
float marks(vec2 e) {
  float aa = 480.0 / uPixels, k = uPitch * SCALE[uPattern];
  bool brick = uPattern == 2 || uPattern == 3 || uPattern == 4;
  vec2 cell = cellAt(k);
  vec2 g = e / cell; g.x += brick ? 0.5 * mod(floor(g.y), 2.0) : 0.5;
  vec2 f = (fract(g) - 0.5) * cell, a = abs(f);
  float s, soft = 0.7 * k;
  if (uPattern == 1) s = box(f, vec2(2.7 * k), 0.5 * k);
  else if (uPattern == 2) s = (a.x + a.y * 1.85 - 4.3 * k) * 0.476;
  else if (uPattern == 3) s = box(f, vec2(6.4, 1.5) * k, 1.5 * k);
  else if (uPattern == 4) s = max(a.x, a.x * 0.5 + a.y * 0.866) - 3.5 * k;
  else if (uPattern == 5) s = min(box(f, vec2(3.4, 1.15) * k, 0.3 * k), box(f, vec2(1.15, 3.4) * k, 0.3 * k));
  else if (uPattern == 6) s = a.y - 1.7 * k;
  else if (uPattern == 7) { s = a.y - 2.6 * k; soft = 2.6 * k; }
  else { s = a.y - 1.1 * k; soft = 1.2 * k; }
  float m = smoothstep(max(soft, aa * 0.6), -max(soft, aa * 0.6), s);
  return mix(0.4, m, smoothstep(1.6, 3.4, min(cell.x, cell.y) / aa));
}
// A worn tape: lines waver, and a tear drifts down the picture.
float wobble(float y) {
  float line = floor(y / 4.6), at = SCREEN.y + 30.0 - mod(uTime * 26.0 + SCREEN.y + 16.0, 2.0 * SCREEN.y + 60.0);
  float tear = exp(-pow((y - at) / 7.0, 2.0));
  return 0.9 * sin(line * 1.7 + uTime * 5.0) + tear * (8.0 + 3.0 * sin(line * 2.3 + uTime * 17.0));
}

// Eye colour at a height above the middle of the screen: one colour, or a blend from top to bottom.
vec3 glowAt(float y) { return mix(uGlowEnd, uGlow, smoothstep(-36.0, 36.0, y)); }

// What the glass reflects, by index in GLARES. m is where a point on the slightly domed glass looks
// in the room: about -0.5 to 0.5 across the screen, sliding as the head turns.
vec3 glare(vec2 q, float edge, vec3 view) {
  vec2 v = q / SCREEN, m = v * 0.5 + view.xy * vec2(-0.9, -0.9), wide = vec2(SCREEN.x / SCREEN.y, 1.0);
  float soft = 0.6 / SCREEN.y * max(480.0 / uPixels, 1.0), l = 0.0;
  // The cut edge of the glass catches the key light at the top left and a little bounce opposite.
  float lip = smoothstep(-3.6, -2.4, edge) * smoothstep(-0.2, -1.2, edge);
  float side = dot(normalize(q / SCREEN + 1e-3), normalize(vec2(-0.55, 0.83)) );
  float rim = lip * (0.30 * pow(max(side + view.y * 0.6, 0.0), 2.0) + 0.07 * pow(max(-side, 0.0), 3.0));
  float inside = smoothstep(-3.0, -5.0, edge);
  // Glass mirrors more at a slant.
  float slant = 1.0 + 1.2 * pow(clamp(dot(v, v) * 0.5, 0.0, 1.0), 2.0);
  if (uGlare == 3) {        // soft: one big diffused lamp, up and to the left
    vec2 k = (m - vec2(-0.36, 0.42)) * wide;
    l = 0.085 * exp(-dot(k, k) * 5.5) + 0.012 * exp(-dot(m - vec2(0.45, -0.5), m - vec2(0.45, -0.5)) * 14.0);
  } else if (uGlare == 4) { // sweep: a broad slanted sheen with one crisp side
    float a = m.x * wide.x * 0.86 - m.y * 0.5 + 0.06;
    l = 0.055 * smoothstep(soft, -soft, a) * smoothstep(-0.95, 0.0, a) * smoothstep(-0.75, 0.55, m.y);
    l += 0.03 * smoothstep(soft, -soft, abs(a - 0.09) - 0.022) * smoothstep(-0.75, 0.55, m.y);
  } else if (uGlare == 5) { // arc: a bright ceiling, its edge curved by the dome
    float a = m.y - 0.13 - 0.42 * m.x * m.x;
    l = 0.065 * smoothstep(-soft, soft, a) * (0.25 + 1.6 * clamp(a, 0.0, 0.5));
  } else if (uGlare == 6) { // window: four panes, leaning with the dome
    vec2 k = (m - vec2(-0.29, 0.25)) * wide;
    k.x += k.y * 0.16; k += k * dot(k, k) * 0.5;
    vec2 pane = abs(abs(k) - vec2(0.105, 0.095)) - vec2(0.093, 0.083);
    l = 0.13 * smoothstep(0.012, -0.012, max(pane.x, pane.y)) * (0.75 + 1.4 * k.y - 0.5 * k.x);
  } else if (uGlare == 7) { // studio: a tall softbox on each side
    float left = abs(m.x + 0.43 + 0.10 * m.y * m.y) - 0.022, right = abs(m.x - 0.44 - 0.10 * m.y * m.y) - 0.009;
    float tall = smoothstep(0.46, 0.30, abs(m.y));
    l = tall * (0.20 * smoothstep(0.012, -0.006, left) + 0.09 * smoothstep(0.010, -0.004, right)) + 0.018 * exp(-max(left, 0.0) * 14.0) * tall;
  } else if (uGlare == 8) { // ring: a photographer's ring light
    vec2 k = (m - vec2(-0.33, 0.27)) * wide;
    float a = abs(length(k) - 0.115) - 0.016;
    l = 0.24 * smoothstep(0.010, -0.008, a) + 0.02 * exp(-max(a, 0.0) * 16.0);
  }
  return vec3(1.0, 0.985, 0.97) * (l * inside * slant + rim);
}

vec3 display(vec3 p, vec3 rd, vec3 view) {
  vec2 q = p.xy - uScreen;
  float edge = box(q, SCREEN, uScreenSize.z);
  // The picture sits a little behind the glass, so it slides as the head turns.
  vec2 e = q + rd.xy / max(-rd.z, 0.25) * 5.0;
  vec2 panel = e;   // the LEDs themselves stay put when the picture wobbles
  if (uPattern == 8) e.x += wobble(e.y);
  vec3 glow = glowAt(e.y);
  float d = min(eyeAt(e, 0), min(eyeAt(e, 1), eyeAt(e, 2)));
  float halo = 0.0;
  for (int i = 0; i < 3; i++) { float k = max(eyeAt(e, i), 0.0); halo += 0.2 * exp(-k * k / 62.0) + 0.24 * exp(-k / 2.6); }
  vec2 cell = vec2(7.6, 5.8) * uPitch;
  vec2 g = e / cell; g.x += 0.5 * mod(floor(g.y), 2.0);
  float dots = 1.0 - smoothstep(0.9, 2.3, length((fract(g) - 0.5) * cell * vec2(0.68, 1.0)) / uPitch);
  float unlit = dots;
  // dots melt into a flat tone when they are smaller than the pixels
  dots = mix(0.32, dots, smoothstep(0.35, 0.9, uPixels / 480.0 * uPitch));
  float core = smoothstep(0.0, -16.0, d);
  // Colours shift a little in hue from core to rim; greys must stay grey, and white needs less haze.
  float hue = hueOf(glow);
  halo *= mix(0.38, 1.0, hue);
  vec3 rim = glow * glow * mix(vec3(0.62), vec3(0.7, 0.55, 0.95), hue);
  vec3 body = mix(glow * mix(vec3(0.8), vec3(0.9, 1.35, 1.1), hue), vec3(1.0), 0.18 + 0.5 * core);
  vec3 lit = mix(rim, body, smoothstep(1.5, -4.5, d));
  if (uPattern == 0) lit = mix(lit, vec3(1.0), dots * smoothstep(0.0, -5.0, d) * (0.75 + 0.25 * core));
  else {
    // A deeper body than the classic one, so that the shape of the marks reads.
    float m = marks(e);
    lit = mix(rim, mix(glow * mix(vec3(0.62), vec3(0.9, 1.15, 1.05), hue), vec3(1.0), 0.06 + 0.12 * core), smoothstep(1.5, -4.5, d));
    if (uPattern > 5) lit *= mix(uPattern == 7 ? 0.3 : 0.55, 1.0, m);
    lit = mix(lit, vec3(1.0), m * smoothstep(0.5, -3.5, d) * (0.8 + 0.2 * core));
  }
  float aa = 480.0 / uPixels;
  vec3 c = vec3(0.00005);
  c += mix(glow, vec3(1.0), 0.07) * halo * uPower * (0.7 + 0.3 * smoothstep(0.0, -14.0, edge));
  if (uUnlit > 0.5) {
    // LEDs that are off: barely there, a little clearer where the eyes shine on them, gone when too small to see.
    if (uPattern > 0) unlit = marks(panel);
    unlit *= smoothstep(2.2, 4.2, cellAt(uPitch * SCALE[uPattern]).y / aa) * smoothstep(-5.0, -14.0, edge);
    vec2 v = q / SCREEN;
    c += unlit * (vec3(0.0021, 0.0023, 0.0028) * (1.0 - 0.6 * smoothstep(0.2, 1.5, dot(v, v))) + glow * 0.06 * halo * uPower);
  }
  if (uPattern == 8) {
    // Colours that no longer line up.
    c += vec3(0.75, 0.03, 0.16) * smoothstep(1.0, -1.5, eyesAt(e - vec2(4.0, 0.0))) * uPower;
    c += vec3(0.02, 0.5, 0.6) * smoothstep(1.0, -1.5, eyesAt(e + vec2(4.0, 0.0))) * uPower;
  }
  c = mix(c, lit, smoothstep(aa * 0.6 + 1.2, -aa * 0.6 - 0.8, d) * uPower);
  // Glass: a softbox reflected along the upper edge, and a hairline where the dome starts.
  float dome = box(q, SCREEN - 7.0, uScreenSize.z - 7.0);
  float top = SCREEN.y - 7.0 - q.y + view.y * 10.0;
  float strip = smoothstep(-0.6, 0.8, top) * smoothstep(13.0, 1.0, top) * smoothstep(SCREEN.x - 28.0, SCREEN.x - 66.0, abs(q.x - view.x * 30.0)) * step(dome, 0.0);
  if (uGlare == 1) c += vec3(0.30, 0.29, 0.30) * strip;
  if (uGlare > 1) c += glare(q, edge, view);
  c += vec3(0.012) * smoothstep(1.2, 0.0, abs(dome)) * smoothstep(-0.4, 0.9, q.y / SCREEN.y - q.x / SCREEN.x);
  return c;
}

vec3 casing(vec3 p, vec3 n, vec3 rd) {
  vec3 tone = uColor;
  if (p.z > 0.0) for (int i = 0; i < uPanelCount; i++)
    tone *= 1.0 - 0.45 * uPanelShade[i] * smoothstep(0.3, -0.7, panelAt(p.xy, i));
  if (p.z > 0.0) {
    float s = screenAt(p.xy), w = 0.4 * max(480.0 / uPixels, 1.0);
    if (uBezel == 4) tone *= mix(1.0, 0.3, smoothstep(w, -w, s - uRoom));
    if (uBezel == 5) tone = mix(tone, vec3(0.012), smoothstep(w, -w, s - 12.0));
  }
  vec3 nv = uTurn * n;
  vec3 key = normalize(KEY);
  float diffuse = max(dot(nv, key), 0.0);
  float sky = 0.5 + 0.5 * nv.y;
  vec3 pv = uTurn * p;
  float wash = 1.0 + 0.0032 * pv.y - 0.0011 * pv.x;
  float shade = p.z > 0.0 ? shadeAt(p) : 1.0;
  float rough = 1.0 + 0.05 * grain(p.xy * 0.9) + 0.04 * grain(p.xy * 0.23);
  vec3 c = tone * (0.07 + 0.2 * sky + 1.35 * diffuse * diffuse * shade) * wash * rough;
  vec3 h = normalize(key - uTurn * rd);
  // Near-black casings: keep the haze off the front, more so the blacker they are.
  float luma = dot(uColor, vec3(0.3, 0.5, 0.2)), dark = 1.0 - smoothstep(0.004, 0.06, luma), body = smoothstep(0.0, 0.0045, luma);
  c += vec3(0.05) * mix(1.0, 0.03 + 0.3 * body, dark) * pow(max(dot(nv, h), 0.0), 18.0) * shade * wash;
  c += (tone * 0.5 + 0.05) * pow(1.0 - max(dot(-(uTurn * rd), nv), 0.0), 4.0) * 0.5 * max(nv.y + 0.3, 0.0);
  // They would lose their shape, so light their edges, and lay a faint sheen over the front.
  if (dark > 0.0) {
    float turned = smoothstep(0.08, 0.7, 1.0 - nv.z);
    c += dark * (0.20 * turned * pow(max(dot(nv.xy, normalize(vec2(-0.5, 0.86))), 0.0), 1.5) + 0.022 * turned) * shade;
    c += dark * (0.0012 + 0.0045 * body) * smoothstep(-190.0, 190.0, pv.y - 0.5 * pv.x) * max(nv.z, 0.0) * shade;
  }
  if (p.z > 0.0) {
    int mine = nearestLed(p.xy);
    float level = ledLevel(p.xy, mine), d = ledAt(p.xy, mine, 0.8);
    vec3 spill = vec3(0.0);
    for (int i = 0; i < uLedCount; i++) {
      float k = max(ledAt(p.xy, i, 0.8), 0.0);
      // Small socketed lights throw a shorter, softer glow than the single bar.
      float reach = mix(1.0, 0.45, uSocketed);
      spill += ledLight() * ledLevel(p.xy, i) * reach * (1.7 * exp(-k / (5.0 * reach)) + 0.6 * exp(-k / (20.0 * reach)));
    }
    c += spill * (tone * 0.6 + 0.16);
    float e = max(screenAt(p.xy), 0.0);
    vec3 glow = glowAt(p.y - uScreen.y);
    c += glow * tone * uPower * 0.07 * exp(-e / 16.0) * max(0.3, dot(n, normalize(vec3(uScreen - p.xy, 60.0))));
    // Rubber is too dark to show the glow on its surface, but its inner side has a sheen.
    if (uBezel == 5) c += glow * uPower * 0.05 * exp(-e / 5.0) * max(dot(n.xy, normalize(uScreen - p.xy + 1e-3)), 0.0);
    float aa = 480.0 / uPixels;
    c = mix(c, mix(uColor * 0.8 + 0.1, ledLight() * 0.96, clamp(level, 0.0, 1.0)), smoothstep(aa * 0.5 + 2.0, -aa * 0.5 - 0.6, d));
  }
  return c;
}

void main() {
  vec2 px = (gl_FragCoord.xy / uPixels - 0.5) * 480.0;
  float unit = 480.0 / uPixels;
  // Scaled so that the front face, not the middle of the plate, is life size.
  vec3 ro = vec3(0.0, 0.0, CAMERA + T) * uTurn;
  vec3 rd = normalize(vec3(px, -CAMERA)) * uTurn;
  float side = rd.z < 0.0 ? 1.0 : -1.0;
  float reach = raised() ? T + 8.0 : T;
  float t = max((side * (reach + 1.0) - ro.z) / rd.z, 0.0);
  if (abs(rd.z) < 0.35) t = CAMERA - 260.0;
  float nearest = 1e3, tNearest = t, stop = t + (abs(rd.z) < 0.35 ? 520.0 : (2.0 * reach + 2.0) / abs(rd.z));
  bool hit = false;
  for (int i = 0; i < 90; i++) {
    float d = solid(ro + rd * t);
    if (d < nearest) { nearest = d; tNearest = t; }
    if (d < 0.04) { hit = true; break; }
    t += max(d, 0.06);
    if (t > stop) break;
  }
  float alpha = hit ? 1.0 : clamp(1.0 - nearest / unit, 0.0, 1.0);
  if (alpha <= 0.0) { outColor = vec4(0.0); return; }
  vec3 p = ro + rd * tNearest;
  vec3 view = uTurn[2];
  vec3 c = casing(p, normalAt(p), rd);
  if (p.z > 0.0 && rd.z < 0.0) {
    float s = screenAt(p.xy);
    if (s < unit) c = mix(c, display(p, rd, view), smoothstep(unit * 0.7, -unit * 0.7, s));
  }
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  outColor = vec4(c * alpha, alpha);
}`
