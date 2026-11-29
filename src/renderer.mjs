import { HEIGHT, CHUNK } from './terrain.mjs';
import { BLOCKS, BIOMES } from './catalog.mjs';
import { makeMaterialAtlas, actorPixels, actorFrame, actorArtKey, rgb, pixelHash,
  SPRITE_WIDTH, SPRITE_HEIGHT, SPRITE_BASE } from './art.mjs';
import { ISOMETRIC_PROJECTION, makeIsometricTileset } from './tileset.mjs';

const { halfWidth: HALF_TILE, halfDepth: TILE_SLOPE, rise: BLOCK_RISE } = ISOMETRIC_PROJECTION;
const SCREEN_ANCHOR = 0.56;
const WORLD_MAP_SIZE = 112;
const FACE_NAMES = ['top', 'east', 'south'];
const FACE_SPACE = CHUNK * CHUNK * HEIGHT * FACE_NAMES.length + 1;
const FLOATS_PER_VERTEX = 13;
const ISOMETRIC_ATLAS_FLAG = 8;
const INITIAL_Z = 26;
const WHITE = [1,1,1,1];
const SURFACE_SHADES = [1, 0.88, 0.76];
const AUXILIARY_FACES = new Set(['white', 'water', 'lava']);
const CREATURE_GLOWS = new Set(['spirit','fire_slime','crystal_slime','fire_elemental','water_elemental','dragon']);
const TABLES = new Set(['workbench','carpentry','research','chemistry','alchemy','assembly','loom','tannery','kitchen']);
const MACHINES = new Set(['kiln','forge','mill','pottery','stonecut','purifier','tank','conveyor','axle','gear','waterwheel','pump','components']);
const STATION_BLOCKS = new Set([...TABLES, ...MACHINES, 'campfire', 'chest', 'torch']);
const SHORT_MATERIALS = new Set([...STATION_BLOCKS,'door','floor','bridge','roof','stair','pipe','channel','bush']);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const chunkKey = (x,y) => `${x},${y}`;
const cellKey = (x,y,z) => `${x},${y},${z}`;
const getValues = collection => collection instanceof Map ? collection.values() : collection || [];

export function projectPoint(camera, width, height, x, y, z) {
  const dx = x - camera.x, dy = y - camera.y;
  const zoom = camera.zoom;
  return {
    x: width * 0.5 + (dx - dy) * HALF_TILE * zoom,
    y: height * SCREEN_ANCHOR + ((dx + dy) * TILE_SLOPE - (z - (camera.z ?? INITIAL_Z)) * BLOCK_RISE) * zoom,
  };
}

export function worldPointOnPlane(camera, width, height, x, y, z) {
  const delta = (x - width * 0.5) / (HALF_TILE * camera.zoom);
  const sum = ((y - height * SCREEN_ANCHOR) / camera.zoom + (z - (camera.z ?? INITIAL_Z)) * BLOCK_RISE) / TILE_SLOPE;
  return { x: camera.x + (sum + delta) * 0.5, y: camera.y + (sum - delta) * 0.5 };
}

export function voxelFaceId(x, y, z, face) {
  return 1 + ((z * CHUNK + y) * CHUNK + x) * FACE_NAMES.length + FACE_NAMES.indexOf(face);
}

export function faceFromId(id) {
  if (id < 1 || id >= FACE_SPACE) return null;
  let index = id - 1;
  const face = FACE_NAMES[index % FACE_NAMES.length];
  index = Math.floor(index / FACE_NAMES.length);
  const x = index % CHUNK;
  index = Math.floor(index / CHUNK);
  return { x, y: index % CHUNK, z: Math.floor(index / CHUNK), face };
}

const VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_position;
layout(location=1) in vec2 a_uv;
layout(location=2) in vec4 a_color;
layout(location=3) in vec4 a_data;
uniform vec2 u_shape;
uniform vec2 u_project;
uniform vec3 u_origin;
uniform vec2 u_resolution;
uniform vec2 u_pickPoint;
uniform int u_pick;
uniform float u_baseId;
out vec2 v_uv;
out vec4 v_color;
out vec3 v_position;
out float v_shade;
flat out float v_kind;
flat out float v_id;
void main() {
  vec3 p = a_position + u_origin;
  float sx = (p.x - p.y) * u_shape.x;
  float sy = (p.x + p.y) * u_shape.y - p.z * u_project.y;
  vec2 screen = vec2(sx * u_project.x, -sy * u_project.x) * 2.0 / u_resolution;
  screen.y += ${1 - 2 * SCREEN_ANCHOR};
  if (u_pick == 1) screen = (screen - u_pickPoint) * u_resolution;
  gl_Position = vec4(screen, -(p.x + p.y + p.z + a_data.w) / 384.0, 1.0);
  v_uv = a_uv;
  v_position = p;
  v_shade = a_data.x;
  v_kind = a_data.y;
  v_id = a_data.z + u_baseId;
  v_color = a_color;
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;
in vec2 v_uv;
in vec4 v_color;
in vec3 v_position;
in float v_shade;
flat in float v_kind;
flat in float v_id;
uniform sampler2D u_materials;
uniform sampler2D u_tiles;
uniform sampler2D u_sprites;
uniform sampler2D u_columns;
uniform vec3 u_map;
uniform vec3 u_tint;
uniform vec3 u_fogColor;
uniform vec3 u_sunRay;
uniform float u_light;
uniform float u_sun;
uniform float u_time;
uniform int u_quality;
uniform int u_creative;
uniform int u_pick;
uniform int u_lightCount;
uniform vec4 u_lights[9];
uniform vec3 u_lightColors[9];
out vec4 outColor;
const int SIZE = ${WORLD_MAP_SIZE};
vec2 columnAt(vec2 xy) {
  ivec2 cell = ivec2(floor(xy + u_map.xy));
  if (cell.x < 0 || cell.y < 0 || cell.x >= SIZE || cell.y >= SIZE) return vec2(0.0);
  return texelFetch(u_columns, cell, 0).rg;
}
float shadowFactor() {
  int count = u_quality == 2 ? 9 : 5;
  float shade = 1.0;
  vec2 origin = v_position.xy;
  float z = v_position.z + u_map.z + 0.42;
  for (int i = 0; i < 9; ++i) {
    if (i >= count) break;
    float idx = float(i);
    float distance = 0.65 + idx * (0.75 + idx * 0.18);
    vec2 offset = u_sunRay.xy * distance;
    float elevation = columnAt(origin + offset).r * 255.0;
    float cover = elevation - z - u_sunRay.z * distance;
    shade = min(shade, 1.0 - smoothstep(0.1, 2.25 + idx * 0.24, cover));
    if (shade < 0.015) break;
  }
  return shade;
}
void main() {
  float kind = v_kind;
  vec4 texel;
  if (kind >= ${ISOMETRIC_ATLAS_FLAG}.0) {
    texel = texture(u_tiles, v_uv);
    kind -= ${ISOMETRIC_ATLAS_FLAG}.0;
  } else {
    texel = kind == 3.0 ? texture(u_sprites, v_uv) : texture(u_materials, v_uv);
  }
  if (texel.a * v_color.a < 0.12) discard;
  float visible = (u_creative == 1) ? 1.0 : columnAt(v_position.xy - vec2(0.007)).g;
  if (u_pick == 1) {
    if (visible < 0.25 || v_id < 0.5) discard;
    vec3 id = mod(floor(v_id / vec3(1.0, 256.0, 65536.0)), 256.0);
    outColor = vec4(id / 255.0, 1.0);
    return;
  }
  if (visible < 0.24) {
    if (kind >= 3.0) discard;
    float blur = clamp(v_position.z * 0.0075 + 0.47, 0.15, 0.75);
    outColor = vec4(u_fogColor * blur + vec3(0.012,0.025,0.028), 1.0);
    return;
  }
  vec3 color = texel.rgb * v_color.rgb;
  if (kind == 4.0) {
    outColor = vec4(color, texel.a * v_color.a);
    return;
  }
  if (u_quality == 0) {
    vec3 light = mix(vec3(0.34,0.46,0.64), vec3(0.93,0.95,0.98), u_light);
    light = (light + u_tint * u_sun * 0.23) * (0.79 + 0.21 * v_shade) * v_shade;
    for (int i = 0; i < 2; ++i) {
      if (i >= u_lightCount) break;
      vec3 d = (v_position - u_lights[i].xyz) / u_lights[i].w;
      float brightness = max(0.0, 1.0 - dot(d,d));
      light += u_lightColors[i] * brightness * brightness * (0.95 - 0.55*u_light);
    }
    if (kind == 1.0) {
      float ripple = step(0.91, fract(v_position.x * 0.47 + v_position.y * 0.65 - u_time * 0.30));
      color = mix(color, vec3(0.49,0.71,0.74), ripple * 0.25);
    }
    if (kind == 2.0 || kind == 5.0) light = max(light, vec3(1.06, 0.84, 0.66));
    color *= light;
    if (visible < 0.75) color = mix(color, u_fogColor * 0.81, 0.53);
    outColor = vec4(color, texel.a * v_color.a);
    return;
  }
  float shade = (u_sun < 0.025 || kind == 5.0) ? 1.0 : shadowFactor();
  float sunshine = mix(0.64, 1.0, shade) * u_sun;
  vec3 ambient = mix(vec3(0.31,0.43,0.63), vec3(0.87,0.92,0.96), clamp(u_light,0.0,1.0));
  vec3 light = ambient * (0.76 + 0.24 * v_shade) + u_tint * sunshine * (0.20 + 0.14 * v_shade);
  light *= v_shade;
  for (int i = 0; i < 9; ++i) {
    if (i >= u_lightCount) break;
    vec3 d = v_position - u_lights[i].xyz;
    float intensity = clamp(1.0 - sqrt(dot(d.xy,d.xy) + d.z * d.z * 1.2) / u_lights[i].w, 0.0, 1.0);
    light += u_lightColors[i] * intensity * intensity * (1.55 - 0.78 * u_light);
  }
  if (kind == 1.0) {
    vec3 p = floor(v_position * 18.0) / 18.0;
    float wave = sin(p.x*3.8 + p.y*4.3 - u_time*2.45) * cos(p.x*6.8 - p.y*3.9 + u_time*1.4);
    float glint = smoothstep(0.77,0.96,wave) * (0.16 + u_sun * 0.22);
    color = mix(color, vec3(0.60,0.76,0.69), glint);
    color += 0.055 * vec3(0.30,0.62,1.0) + glint * 0.11;
  }
  if (kind == 2.0 || kind == 5.0) {
    float pulse = 0.86 + 0.11 * sin(u_time * 5.0 + v_position.x * 1.5);
    light = max(light, vec3(1.17,0.92,0.72) * pulse);
  }
  color *= light;
  float mist = smoothstep(12.0, 43.0, length(v_position.xy));
  color = mix(color, u_fogColor, mist * 0.42);
  if (visible < 0.75) color = mix(color * vec3(0.81,0.93,1.12), u_fogColor * 0.81, 0.51);
  outColor = vec4(color, texel.a * v_color.a);
}`;

const SKY_VERTEX = `#version 300 es
const vec2 POS[3] = vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3));
out vec2 v_uv;
void main() { vec2 p = POS[gl_VertexID]; v_uv = p * 0.5 + 0.5; gl_Position = vec4(p,0.999,1.0); }`;
const SKY_FRAGMENT = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform vec3 u_top;
uniform vec3 u_bottom;
uniform float u_night;
uniform float u_time;
uniform int u_detail;
out vec4 outColor;
float n(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7))) * 43758.545); }
void main() {
  vec3 sky = mix(u_bottom,u_top,smoothstep(0.0,1.0,v_uv.y));
  if (u_detail == 0) {
    outColor = vec4(sky, 1.0);
    return;
  }
  vec2 grid = floor(gl_FragCoord.xy / 3.0);
  float grain = (n(grid) - 0.5) * 0.021;
  float band = sin(floor((v_uv.y + 0.032 * sin(v_uv.x * 9.0 + u_time * 0.06)) * 83.0) * 0.92);
  float star = step(0.997,n(grid)) * smoothstep(0.44,0.92,v_uv.y) * u_night * 0.29;
  outColor = vec4(sky + grain + band * 0.004 + star, 1.0);
}`;

function program(gl, vertexCode, fragmentCode, names) {
  function compile(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const reason = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Error de sombreado: ${reason}`);
    }
    return shader;
  }
  const vertex = compile(gl.VERTEX_SHADER, vertexCode);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentCode);
  const handle = gl.createProgram();
  gl.attachShader(handle, vertex);
  gl.attachShader(handle, fragment);
  gl.linkProgram(handle);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) throw new Error(`Error gráfico: ${gl.getProgramInfoLog(handle)}`);
  return { handle, uniform: Object.fromEntries(names.map(name => [name, gl.getUniformLocation(handle, `u_${name}`)])) };
}

function texture(gl, width, height, pixels) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  return tex;
}

class SpriteAtlas {
  constructor(gl) {
    this.gl = gl;
    this.width = 1024;
    this.height = 1024;
    this.stride = Math.floor(this.width / SPRITE_WIDTH);
    this.capacity = this.stride * Math.floor(this.height / SPRITE_HEIGHT);
    this.entries = new Map();
    this.nextSlot = 0;
    this.texture = texture(gl, this.width, this.height, null);
  }

  coordinates(actor, frame) {
    const key = actorArtKey(actor, frame);
    const known = this.entries.get(key);
    if (known) {
      this.entries.delete(key);
      this.entries.set(key, known);
      return known.rect;
    }
    let slot = this.nextSlot;
    if (this.entries.size < this.capacity) this.nextSlot++;
    else {
      const firstKey = this.entries.keys().next().value;
      slot = this.entries.get(firstKey).slot;
      this.entries.delete(firstKey);
    }
    const x = slot % this.stride * SPRITE_WIDTH, y = Math.floor(slot / this.stride) * SPRITE_HEIGHT;
    const { pixels } = actorPixels(actor, frame);
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, SPRITE_WIDTH, SPRITE_HEIGHT, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const rect = [(x + 0.5)/this.width, (y + 0.5)/this.height, (x + SPRITE_WIDTH - 0.5)/this.width, (y + SPRITE_HEIGHT - 0.5)/this.height];
    this.entries.set(key, { slot, rect });
    return rect;
  }
}

class Mesh {
  constructor(gl, dynamic = false) {
    this.gl = gl;
    this.dynamic = dynamic;
    this.vao = gl.createVertexArray();
    this.vertices = gl.createBuffer();
    this.indices = gl.createBuffer();
    this.count = 0;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    for (const [location, size, offset] of [[0,3,0],[1,2,3],[2,4,5],[3,4,9]]) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, FLOATS_PER_VERTEX * 4, offset * 4);
    }
    gl.bindVertexArray(null);
  }

  upload(builder) {
    const gl = this.gl;
    this.count = builder.indices.length;
    if (!this.count) { this.bytes = 0; return; }
    const usage = this.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    const vertices = new Float32Array(builder.vertices);
    const indices = new Uint32Array(builder.indices);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, usage);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, usage);
    gl.bindVertexArray(null);
    this.bytes = vertices.byteLength + indices.byteLength;
  }

  draw() {
    if (!this.count) return;
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
  }

  destroy() {
    const gl = this.gl;
    gl.deleteVertexArray(this.vao);
    gl.deleteBuffer(this.vertices);
    gl.deleteBuffer(this.indices);
  }
}

function facePoints(x0,y0,z0,x1,y1,z1,index) {
  if (index === 0) return [[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
  if (index === 1) return [[x1,y0,z1],[x1,y1,z1],[x1,y1,z0],[x1,y0,z0]];
  return [[x1,y1,z1],[x0,y1,z1],[x0,y1,z0],[x1,y1,z0]];
}

class Geometry {
  constructor(atlas, tileset) {
    this.atlas = atlas;
    this.tileset = tileset;
    this.vertices = [];
    this.indices = [];
  }

  quad(points, uv, color = WHITE, shade = 1, kind = 0, id = 0, bias = 0) {
    const coords = [[uv[0],uv[1]],[uv[2],uv[1]],[uv[2],uv[3]],[uv[0],uv[3]]];
    this.quadUV(points,coords,color,shade,kind,id,bias);
  }

  quadUV(points, coords, color, shade, kind, id, bias) {
    const i = this.vertices.length / FLOATS_PER_VERTEX;
    const cornerShades = Array.isArray(shade);
    for (let n = 0; n < 4; n++) {
      this.vertices.push(...points[n], ...coords[n], ...color, cornerShades ? shade[n] : shade, kind, id, bias);
    }
    this.indices.push(i, i+1, i+2, i, i+2, i+3);
  }

  face(x0,y0,z0,x1,y1,z1,index,material,variant = 0,color = WHITE,shade = SURFACE_SHADES[index],kind = 0,id = 0,bias = 0) {
    this.texturedFace(facePoints(x0,y0,z0,x1,y1,z1,index), index,material,variant,color,shade,kind,id,bias);
  }

  texturedFace(points,index,material,variant,color,shade,kind,id,bias) {
    const face = FACE_NAMES[index];
    if (AUXILIARY_FACES.has(material)) {
      this.quad(points,this.atlas.rect(material,face,variant),color,shade,kind,id,bias);
      return;
    }
    this.quadUV(points,this.tileset.coords(material,face,variant),color,shade,kind + ISOMETRIC_ATLAS_FLAG,id,bias);
  }

  cube(x,y,z,origin,extent,tile,variant = 0,id = 0,color = WHITE,type = 0) {
    const [ox, oy, oz] = origin;
    const [w, d, h] = extent;
    for (let i = 0; i < 3; i++) this.face(x+ox,y+oy,z+oz,x+ox+w,y+oy+d,z+oz+h,i,tile,variant,color,SURFACE_SHADES[i],type,id ? id+i : 0);
  }

  billboard(x,y,z,left,top,width,height,uv,color,kind,id = 0,bias = 0) {
    const l = left / (HALF_TILE * 2), r = (left + width)/(HALF_TILE * 2);
    const high = z - top/BLOCK_RISE, low = z - (top + height)/BLOCK_RISE;
    this.quad([[x+l,y-l,high],[x+r,y-r,high],[x+r,y-r,low],[x+l,y-l,low]],uv,color,1,kind,id,bias);
  }

  line(a,b,width,color,kind = 4,bias = 0.025) {
    const delta = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const dx = (delta[0] - delta[1]) * HALF_TILE;
    const dy = (delta[0] + delta[1]) * TILE_SLOPE - delta[2] * BLOCK_RISE;
    const correction = width / Math.max(0.01, Math.hypot(dx,dy));
    const ox = -dy * correction / (HALF_TILE * 2);
    const oz = -dx * correction / BLOCK_RISE;
    const shifted = (p, sign) => [p[0] + ox * sign, p[1] - ox * sign, p[2] + oz * sign];
    this.quad([shifted(a,-0.5),shifted(b,-0.5),shifted(b,0.5),shifted(a,0.5)], this.atlas.rect('white'), color,1,kind,0,bias);
  }

  surround(points,color,width = 1.25,bias = 0.04) {
    for (let i = 0; i < points.length; i++) this.line(points[i], points[(i+1) % points.length],width,color,4,bias);
  }

  disc(x,y,z,rx,ry,color,outer = null) {
    const uv = this.atlas.rect('white');
    const points = Array.from({ length: 16 }, (_, i) => {
      const t = i / 16 * 2 * Math.PI;
      return [x + Math.cos(t)*rx, y + Math.sin(t)*ry,z];
    });
    for (let i = 0; i < 16; i += 2) this.quad([[x,y,z],points[i],points[(i+1)%16],points[(i+2)%16]],uv,color,1,4,0,0.01);
    if (outer) this.surround(points,outer,1.35);
  }
}

function localColumns(world, chunk, ceiling) {
  const columns = [];
  const width = CHUNK + 2;
  const cx0 = chunk.cx * CHUNK, cy0 = chunk.cy * CHUNK;
  const neighbors = new Map();
  for (let y = -1; y <= CHUNK; y++) for (let x = -1; x <= CHUNK; x++) {
    const realX = cx0 + x, realY = cy0 + y;
    const cx = Math.floor(realX / CHUNK), cy = Math.floor(realY / CHUNK);
    const key = chunkKey(cx,cy);
    if (!neighbors.has(key)) neighbors.set(key, world.chunks.get(key));
    const source = neighbors.get(key);
    const lx = realX - cx * CHUNK, ly = realY - cy * CHUNK;
    const top = source?.top(lx,ly,ceiling) ?? -1;
    columns.push({ source, lx, ly, top });
  }
  function get(x, y, z) {
    const col = columns[(y + 1) * width + x + 1];
    return !col || z > col.top || z < 0 ? 'air' : col.source.getBlock(col.lx,col.ly,z);
  }
  function top(x,y) { return columns[(y + 1) * width + x + 1].top; }
  return { get, top };
}

function cover(id, neighbor) {
  return neighbor !== 'air' && !SHORT_MATERIALS.has(neighbor)
    && (BLOCKS[neighbor]?.opaque || (id === neighbor && id !== 'glass'));
}

function faceShade(get,x,y,z,index) {
  const corners = index === 0 ? [[-1,-1],[1,-1],[1,1],[-1,1]] : [[-1,1],[1,1],[1,-1],[-1,-1]];
  return corners.map(([u,v]) => {
    let a,b,c;
    if (index === 0) {
      a = get(x+u,y,z+1); b = get(x,y+v,z+1); c = get(x+u,y+v,z+1);
    } else if (index === 1) {
      a = get(x+1,y+u,z); b = get(x+1,y,z+v); c = get(x+1,y+u,z+v);
    } else {
      a = get(x-u,y+1,z); b = get(x,y+1,z+v); c = get(x-u,y+1,z+v);
    }
    const edge = Number(cover('air',a)) + Number(cover('air',b));
    const corner = Number(cover('air',c));
    return SURFACE_SHADES[index] * (1 - (edge >= 2 ? 0.31 : 0.10 * edge + 0.07 * corner));
  });
}

function terrainTile(id, biome, z, colorNoise) {
  const palette = BIOMES[biome]?.palette;
  let tint = [1,1,1,1];
  let tile = id;
  if (id === 'grass' || id === 'leaves' || id === 'dirt' || id === 'sand' || id === 'stone') {
    const [r,g,b] = rgb(palette?.[0] || '#8b9a77');
    const variation = (colorNoise - 0.5)*0.13;
    const colorStrength = id === 'grass' || id === 'leaves' ? 0.28 : 0.13;
    const heightShift = (z - INITIAL_Z) * 0.0034;
    tint = [1 +(r/150-1)*colorStrength + variation + heightShift,
      1 +(g/150-1)*colorStrength + variation + heightShift,1+(b/150-1)*colorStrength + variation + heightShift*1.5,1];
  }
  if (id === 'grass' && /tundra|snow|alpine|ice/.test(biome)) tile = 'frostGrass';
  if (id === 'grass' && /desert|savann|steppe|badlands/.test(biome)) tile = 'dryGrass';
  if (id === 'leaves' && /taiga|pine|tundra/.test(biome)) tile = 'pine';
  if (id === 'leaves' && /autumn|savann|steppe/.test(biome)) tile = 'amberLeaf';
  if (id === 'stone' && z < 15) tile = 'deep';
  return { tile, tint };
}

function customBlock(g,x,y,z,id,variant,faceId) {
  const part = (fx,fy,fz,w,d,h,tile=id,kind=0) => g.cube(x,y,z,[fx,fy,fz],[w,d,h],tile,variant,faceId,WHITE,kind);
  if (TABLES.has(id)) {
    const tabletop = ['research','alchemy','loom','tannery'].includes(id) ? id : 'planks';
    for (const [a,b] of [[0.13,0.18],[0.73,0.18],[0.13,0.68],[0.73,0.68]]) part(a,b,0,0.12,0.12,0.46,'door');
    part(0.08,0.09,0.24,0.80,0.65,0.13,'door');
    part(0.07,0.09,0.43,0.86,0.74,0.14,tabletop);
    if (id === 'chemistry' || id === 'alchemy') {
      part(0.20,0.19,0.57,0.18,0.21,0.25,'glass');
      part(0.22,0.21,0.78,0.13,0.14,0.13,'pipe');
      part(0.49,0.19,0.57,0.19,0.16,0.13,'copper');
      part(0.55,0.28,0.57,0.24,0.20,0.24,'glass');
    } else if (id === 'research') {
      part(0.31,0.23,0.57,0.42,0.35,0.065,'cloth'); part(0.48,0.23,0.64,0.03,0.34,0.015,'door');
    } else if (id === 'kitchen') {
      part(0.21,0.21,0.57,0.38,0.30,0.21,'kiln'); part(0.19,0.19,0.77,0.41,0.34,0.04,'gear');
    } else if (id === 'assembly' || id === 'loom' || id === 'tannery') {
      part(0.18,0.19,0.57,0.62,0.22,0.26,id === 'assembly' ? 'tank' : 'door');
      part(0.19,0.43,0.57,0.46,0.15,0.09,tabletop);
    } else {
      part(0.18,0.23,0.57,0.35,0.20,0.12,'log');
      part(0.47,0.28,0.57,0.31,0.14,0.075,'tank');
      part(0.68,0.48,0.57,0.13,0.20,0.16,'pipe');
    }
  } else if (id === 'campfire') {
    const stones = [[0.13,0.27],[0.29,0.12],[0.56,0.14],[0.73,0.32],[0.65,0.61],[0.40,0.72],[0.15,0.57]];
    for (const [a,b] of stones) part(a,b,0,0.21,0.18,0.12 + (a+b)%0.06,'wall');
    part(0.33,0.25,0.03,0.18,0.42,0.10,'log'); part(0.22,0.40,0.08,0.47,0.16,0.10,'log');
    part(0.33,0.32,0.16,0.34,0.29,0.04,'embers',5);
  } else if (id === 'torch') {
    part(0.41,0.41,0,0.17,0.17,0.08,'wall'); part(0.46,0.46,0.06,0.08,0.08,0.68,'log');
    part(0.43,0.43,0.69,0.14,0.14,0.10,'embers',5);
  } else if (id === 'chest') {
    part(0.12,0.15,0.02,0.76,0.66,0.49,'door'); part(0.08,0.11,0.48,0.83,0.74,0.13,'planks');
    part(0.11,0.12,0.25,0.78,0.70,0.07,'planks'); part(0.43,0.80,0.40,0.16,0.075,0.13,'pipe');
  } else if (id === 'kiln' || id === 'forge') {
    part(0.09,0.09,0,0.81,0.77,0.18,'wall'); part(0.11,0.11,0.17,0.77,0.68,0.48,id === 'kiln' ? 'brick' : 'wall');
    part(0.22,0.17,0.65,0.52,0.54,0.22,id === 'kiln' ? 'brick' : 'forge');
    part(0.32,0.79,0.23,0.32,0.03,0.26,'charcoal'); part(0.38,0.813,0.25,0.21,0.023,0.14,'embers',5);
    part(0.30,0.18,0.86,0.29,0.29,0.14,'wall');
  } else if (MACHINES.has(id)) {
    if (id === 'conveyor' || id === 'axle') {
      part(0.02,0.1,0,0.96,0.82,0.20,'door'); part(0.02,0.30,0.18,0.96,0.40,0.11,'tank');
      for (let n=0;n<4;n++) part(0.13+n*0.24,0.12,0.26,0.065,0.76,0.04,'pipe');
    } else if (id === 'waterwheel' || id === 'gear') {
      part(0.10,0.14,0,0.16,0.14,0.86,'door'); part(0.75,0.14,0,0.14,0.14,0.85,'door');
      part(0.11,0.42,0.25,0.78,0.12,0.44,id); part(0.16,0.41,0.13,0.68,0.15,0.67,id);
      part(0.31,0.40,0.035,0.40,0.16,0.9,id); part(0.08,0.39,0.40,0.84,0.23,0.17,'pipe');
    } else {
      part(0.11,0.14,0,0.74,0.71,0.18,'wall'); part(0.16,0.18,0.16,0.68,0.59,0.48,id);
      part(0.20,0.23,0.63,0.60,0.52,0.11,'tank'); part(0.29,0.31,0.73,0.38,0.36,0.12,'pipe');
    }
  } else if (id === 'bush') {
    part(0.19,0.19,0,0.62,0.57,0.27,'bush'); part(0.26,0.24,0.25,0.48,0.45,0.27,'bush');
    part(0.10,0.39,0.10,0.25,0.31,0.24,'leaves'); part(0.62,0.43,0.12,0.26,0.29,0.20,'bush');
  } else if (id === 'door') {
    part(0.11,0.14,0,0.13,0.15,1,'door'); part(0.75,0.14,0,0.14,0.15,1,'door');
    part(0.20,0.10,0.03,0.58,0.15,0.88,'planks'); part(0.66,0.23,0.44,0.09,0.06,0.08,'pipe');
  } else if (id === 'pipe' || id === 'channel') {
    part(0,0.19,0.03,1,0.13,0.16,id); part(0,0.66,0.03,1,0.13,0.16,id);
    part(0,0.31,0.04,1,0.38,id === 'pipe' ? 0.37 : 0.11,id);
  } else if (id === 'stair') {
    for (let i = 0; i < 4; i++) part(i * 0.25,0,0,0.25,1,(i + 1) * 0.25,'stair');
  } else if (id === 'roof') {
    part(0,0,0.66,1,1,0.34,'roof'); part(0.10,0.09,0.52,0.83,0.84,0.17,'door');
  } else if (id === 'floor' || id === 'bridge') {
    part(0,0,0.77,1,1,0.23,id);
    if (id === 'bridge') { part(0,0.03,0.53,1,0.10,0.26,'door'); part(0,0.87,0.53,1,0.10,0.26,'door'); }
  }
}

function buildLand(atlas,tileset,world,chunk,ceiling) {
  const geometry = new Geometry(atlas,tileset);
  const lights = [];
  const {get,top} = localColumns(world,chunk,ceiling);
  const originX = chunk.cx * CHUNK, originY = chunk.cy * CHUNK;
  for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
    const highest = top(x,y);
    if (highest < 0) continue;
    const wx = originX+x, wy = originY+y;
    const biome = world.column(wx,wy).biome;
    const random = pixelHash(wx,wy,12);
    const variant = Math.floor(random * 3);
    for (let z = highest; z >= 0; z--) {
      const id = get(x,y,z);
      if (id === 'air') continue;
      const {tile,tint} = terrainTile(id,biome,z,random);
      const faceId = voxelFaceId(x,y,z,'top');
      const visibleTop = !cover(id,get(x,y,z+1));
      const visibleEast = !cover(id,get(x+1,y,z));
      const visibleSouth = !cover(id,get(x,y+1,z));
      if (!visibleTop && !visibleEast && !visibleSouth) continue;
      if (SHORT_MATERIALS.has(id)) customBlock(geometry,x,y,z,id,variant,faceId);
      else {
        for (const [i, visible] of [visibleTop,visibleEast,visibleSouth].entries()) {
          if (visible) geometry.face(x,y,z,x+1,y+1,z+1,i,tile,variant,tint,faceShade(get,x,y,z,i),0,faceId+i);
        }
      }
      const glow = BLOCKS[id]?.light;
      if (glow || id === 'campfire' || id === 'torch') lights.push({x:wx+0.5,y:wy+0.5,z:z+0.65,power: typeof glow === 'number' ? Math.max(2,glow) : 4,kind:id});
      if (!visibleTop) continue;
      if (id === 'farm') geometry.billboard(x+0.5,y+0.5,z+1, -14,-17,28,20,atlas.rect('crop','top',variant),WHITE,6,faceId);
      if (z === highest && id === 'grass' && random < 0.32 && get(x,y,z+1) === 'air') {
        const decor = random < 0.055 ? 'flower' : 'sprout';
        geometry.billboard(x+0.46,y+0.48,z+1,-13,-13,26,14,atlas.rect(decor,'top',variant),[0.91,0.99,0.94,1],6,faceId);
      }
      if (z === highest && id === 'sand' && random < 0.12 && get(x,y,z+1) === 'air') {
        geometry.billboard(x+0.51,y+0.47,z+1,-14,-18,28,19,atlas.rect('reed','top',variant),[0.96,0.94,0.83,1],6,faceId);
      }
    }
  }
  return {geometry,lights};
}

function buildWater(atlas,tileset,world,liquids,chunk,ceiling) {
  const geometry = new Geometry(atlas,tileset);
  const lights = [];
  if (!liquids) return {geometry,lights};
  const {get} = localColumns(world,chunk,ceiling);
  const originX = chunk.cx * CHUNK, originY = chunk.cy * CHUNK;
  const known = new Map();
  const at = (x,y,z) => {
    if (z > ceiling) return null;
    const key = cellKey(x,y,z);
    if (!known.has(key)) known.set(key, liquids.get(x,y,z));
    return known.get(key);
  };
  const entries = [...liquids.entriesForChunk(chunk.cx,chunk.cy,ceiling)];
  for (const cell of entries) known.set(cellKey(cell.x,cell.y,cell.z),cell);
  // Draw rear layers first. The z-buffer still clips liquid against land and entities.
  entries.sort((a,b) => a.x + a.y + a.z - (b.x+b.y+b.z));
  for (const cell of entries) {
    const {x:wx,y:wy,z,kind,amount} = cell;
    const x = wx-originX, y = wy-originY;
    const top = cell.height ?? z + amount/16;
    const lava = kind === 'lava', type = lava ? 2 : 1;
    const tint = lava ? [1.08,0.93,0.82,0.97] : [0.88,1.02,1.07,0.82];
    const sameAbove = at(wx,wy,z+1)?.kind === kind && amount === 16;
    const variant = Math.floor(pixelHash(wx,wy,z)*3);
    const id = voxelFaceId(x,y,z,'top');
    if (!sameAbove && !cover('air',get(x,y,z+1))) {
      geometry.face(x,y,z,x+1,y+1,top,0,kind,variant,tint,1,type,id);
      if (lava && pixelHash(wx,wy,71) < 0.25) lights.push({x:wx+0.5,y:wy+0.5,z:top+0.26,power:3.5,kind:'lava'});
    }
    for (const [i,dx,dy] of [[1,1,0],[2,0,1]]) {
      if (cover('air',get(x+dx,y+dy,z))) continue;
      const next = at(wx+dx,wy+dy,z);
      const lower = next?.kind === kind ? z + next.amount/16 : z;
      if (lower >= top-0.00001) continue;
      const side = lava ? tint : [0.80,0.97,1.02,cell.falling ? 0.82 : 0.71];
      geometry.face(x,y,lower,x+1,y+1,top,i,kind,variant,side,SURFACE_SHADES[i],type,id+i);
    }
  }
  return {geometry,lights};
}

function sameStamp(a, b) {
  return Boolean(a && a.length === b.length && a.every((value,index) => value === b[index]));
}

function scaleOf(camera,width,height) {
  return camera.zoom * clamp(Math.min(width/960,height/600),0.66,1.16);
}

function visibleBounds(camera,width,height,x0,y0,x1,y1,z0,z1,pad = 30) {
  const a = projectPoint(camera,width,height,x0,y1,z0);
  const b = projectPoint(camera,width,height,x1,y0,z0);
  const t = projectPoint(camera,width,height,x0,y0,z1);
  const d = projectPoint(camera,width,height,x1,y1,z0);
  return b.x >= -pad && a.x <= width+pad && d.y >= -pad && t.y <= height+pad;
}

function colorVector(color, alpha = 1) {
  return [...rgb(color).map(value => value / 255),alpha];
}

function blendColor(a,b,ratio) {
  return a.map((value,index) => value+(b[index]-value)*ratio);
}

function atmosphere(clock, ceiling) {
  const strength = clamp(clock?.sun ?? 0.82,0,1);
  const hour = clock?.hour ?? 8.9;
  const angle = clock?.azimuth ?? (hour-6)/24 * Math.PI * 2;
  const warm = (1-strength) * (strength > 0.02 ? 1 : 0);
  const dim = ceiling < 17 ? 0.59 : 1;
  const base = clock?.light ?? 0.87;
  const fog = blendColor([0.17,0.24,0.35], [0.41,0.54,0.49], strength * 0.88 + 0.07);
  const sky = blendColor([0.075,0.108,0.17], [0.30,0.43,0.50], strength * 0.92 + 0.02);
  const horizon = blendColor([0.13,0.19,0.28], [0.45,0.54,0.46], strength * 0.88 + 0.04);
  horizon[0] += 0.11 * warm; horizon[1] += 0.04 * warm;
  return {
    strength: strength*dim,
    base: base*dim,
    tint: [1.0+warm*0.05,0.95-warm*0.26,0.87-warm*0.41],
    ray: [-Math.cos(angle),-Math.sin(angle),0.19 + strength*1.5],
    fog, sky, horizon, night: 1 - clamp(strength * 5,0,1),
  };
}

function pointOnSection(x,y,z,ox,oy,face,height = 1) {
  return facePoints(x-ox,y-oy,z,x-ox+1,y-oy+1,z+height,Math.max(0,FACE_NAMES.indexOf(face)));
}

function visibleActor(world, actor, ceiling, creative) {
  return actor.z <= ceiling+1.02 && (creative || world.visibility(Math.floor(actor.x),Math.floor(actor.y)) === 2);
}

function glowColor(kind) {
  if (kind === 'crystal' || kind === 'crystal_slime' || kind === 'alchemy') return [0.48,0.51,0.88];
  if (kind === 'water_elemental' || kind === 'spirit') return [0.33,0.73,0.71];
  return [0.98,0.55,0.23];
}

const PARTY_SCALE = {
  sheep:0.95, cow:1.10, donkey:1.10, llama:1.13, rabbit:0.56, deer:1.16, chicken:0.55, boar:0.94, wolf:1.04, bear:1.23, fox:0.86,
  dragonfly:0.7, bee:0.46, fish:0.70, dragon:1.54, golem:1.25, spirit:0.92, settler:1,
};

function viewportPoint(camera,width,height,actor,pad = 58) {
  const p = projectPoint(camera,width,height,actor.x,actor.y,actor.z);
  return p.x >= -pad && p.x < width+pad && p.y >= -pad && p.y < height+pad;
}

function appendRoute(geometry, actor,ox,oy,ceiling) {
  let last = [actor.x-ox,actor.y-oy,actor.z+0.048];
  for (const cell of (actor.path || []).slice(0,64)) {
    if (cell.z > ceiling+1) break;
    const next = [cell.x-ox+0.5,cell.y-oy+0.5,cell.z+0.048];
    const t = 0.67;
    const short = next.map((value,index) => last[index] + (value-last[index])*t);
    geometry.line(last,short,2.7,[0.15,0.29,0.26,0.57]);
    geometry.line(last,short,1.2,[0.76,0.88,0.60,0.88]);
    last = next;
  }
  if (actor.path?.length > 0) geometry.disc(...last,0.19,0.19,[0.72,0.83,0.54,0.36],[0.91,0.93,0.65,0.88]);
}

function putActor(geometry, overlay, sprites, actor, layer, frame, selected, world, occlusionHeight, quality) {
  const {offsetX,offsetY,elapsed} = frame;
  const x = actor.x-offsetX, y = actor.y-offsetY, z = actor.z;
  const size = PARTY_SCALE[actor.kind] ?? 0.87;
  const winged = actor.flying || ['bee','dragonfly','dragon','spirit'].includes(actor.kind);
  const shade = actor.activity === 'dead' ? [0.83,0.84,0.86,1] : actor.activity === 'hurt' ? [1.19,0.83,0.73,1] : [1.13,1.10,1.06,1];
  const radius = actor.kind === 'settler' ? 0.30 : 0.32*size;
  const groundZ = winged ? Math.min(z,world.surface(Math.floor(actor.x),Math.floor(actor.y), occlusionHeight)) : z;
  if (actor.kind !== 'fish') overlay.disc(x+0.04,y+0.025,groundZ+0.026,radius,radius*0.88,[0.066,0.09,0.105,winged ? 0.20 : 0.33]);
  if (selected) {
    overlay.disc(x,y,groundZ+0.043,0.47,0.47,[0.74,0.87,0.49,0.24],[0.93,0.96,0.62,1]);
    appendRoute(overlay,actor,offsetX,offsetY,occlusionHeight);
  }
  if (CREATURE_GLOWS.has(actor.kind)) frame.lights.push({x:actor.x,y:actor.y,z:z+0.8,power:2.8+size,kind:actor.kind});
  if (quality > 0 && selected && actor.health < actor.maxHealth && actor.health > 0) {
    const amount = clamp(actor.health / (actor.maxHealth || 100),0,1);
    const bar = geometry.atlas.rect('white');
    geometry.billboard(x,y,z,-11,-42,22,4,bar,[0.13,0.18,0.18,0.95],4,0,0.04);
    geometry.billboard(x,y,z,-10,-41,20*amount,2,bar,[0.76,0.86,0.58,1],4,0,0.05);
  }
  const index = frame.picks.push({kind:'actor',x:actor.cell?.x ?? Math.floor(actor.x),y:actor.cell?.y ?? Math.floor(actor.y),
    z:actor.cell?.z ?? Math.floor(actor.z),face:'top',id:actor.id,actor});
  const phase = elapsed + pixelHash(Math.floor(actor.x),Math.floor(actor.y),7)*0.28;
  const rect = sprites.coordinates(actor,actorFrame(actor,phase));
  layer.billboard(x,y,z,-SPRITE_WIDTH*size/2,-SPRITE_BASE*size,SPRITE_WIDTH*size,SPRITE_HEIGHT*size,rect,shade,3,index,0.015);
}

function addDrop(geometry, x,y,z, drop, frame) {
  const item = drop.item || '';
  const color = /berry|berries|seed|apple/.test(item) ? [0.95,0.69,0.55,1] : /stone|iron|coal|copper/.test(item) ? [0.90,0.96,1.04,1] : [1.03,0.92,0.79,1];
  const tile = /wood|plank|stick/.test(item) ? 'log' : /stone|ore|copper|iron/.test(item) ? 'stone' : 'cloth';
  const id = frame.picks.push({kind:'drop', x:drop.x, y:drop.y, z:drop.z,face:'top',id:drop.id,drop});
  for (const [dx,dy,w,h] of [[0.21,0.29,0.48,0.25],[0.49,0.55,0.25,0.14]]) {
    for (let face = 0; face < 3; face++) geometry.face(x+dx,y+dy,z+0.019,x+dx+w,y+dy+w,z+h,face,tile,0,color,SURFACE_SHADES[face],0,id);
  }
}

function addStorage(g,store,frame,world) {
  const {offsetX,offsetY,ceiling} = frame;
  const x = store.x-offsetX, y = store.y-offsetY, z = store.z;
  if (z > ceiling+1 || world.getBlock(store.x,store.y,store.z) === 'chest') return;
  const width = store.width ?? 1, height = store.height ?? 1;
  for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) {
    const floor = world.surface(store.x+dx,store.y+dy,ceiling) + 0.025;
    g.face(x+dx,y+dy,floor,x+dx+1,y+dy+1,floor,0,'stockpile',dx+dy,[0.82,0.82,0.58,0.58],1,4);
    const margin = 0.04;
    const diamond = facePoints(x+dx+margin,y+dy+margin,floor+0.025,x+dx+1-margin,y+dy+1-margin,floor+0.025,0);
    g.surround(diamond,[0.86,0.79,0.50,0.84],1.05);
    for (let i = 0; i < 4; i++) {
      const dx1 = x+dx+0.11+i*0.23, dy1 = y+dy+0.11;
      g.line([dx1,dy1,floor+0.036],[dx1+0.10,dy1+0.14,floor+0.036],1.55,[0.91,0.78,0.51,0.62]);
    }
  }
  if ((store.inventory?.entries()?.length ?? 0) > 0) {
    const floor = world.surface(store.x,store.y,ceiling) + 0.02;
    g.cube(x,y,floor,[0.10,0.16,0],[0.62,0.55,0.32],'chest',1);
    g.cube(x,y,floor,[0.57,0.55,0],[0.30,0.30,0.24],'door',0);
    g.cube(x,y,floor,[0.21,0.21,0.32],[0.46,0.38,0.16],'cloth',0);
  }
}

function addPlan(plans,marks,job,frame,view) {
  const {x,y,z} = job.target;
  if (z > frame.ceiling) return;
  const a = x-frame.offsetX, b = y-frame.offsetY;
  const selected = view.hover?.kind === 'plan' && view.hover?.id === job.id;
  const color = selected ? [0.63,0.95,0.82,0.65] : [0.53,0.83,0.72,0.49];
  const edge = selected ? [0.81,0.98,0.85,1] : [0.70,0.89,0.72,0.91];
  const id = frame.picks.push({kind:'plan',x,y,z,face:'top',id:job.id,block:job.data?.block,job});
  for (let face=0;face<3;face++) {
    const points = facePoints(a+0.035,b+0.035,z+0.02,a+0.965,b+0.965,z+0.97,face);
    const materialTint = color.map((value,index) => index < 3 ? value * 1.25 : value);
    plans.texturedFace(points,face,job.data?.block || 'planks',0,materialTint,1,4,id,0.03);
    marks.surround(points,edge,selected ? 1.35 : 1.1);
  }
}

function appendFaceMark(g, target, frame, shade) {
  if (!target || target.z > frame.ceiling || target.kind === 'actor' || target.kind === 'drop' || target.kind === 'plan') return;
  const height = target.kind === 'liquid' ? (target.liquid?.amount ?? 16)/16 : 1;
  const extent = target.kind === 'station' && target.station?.kind === 'campfire' ? 0.36 : height;
  const points = pointOnSection(target.x,target.y,target.z,frame.offsetX,frame.offsetY,target.face,extent);
  g.quad(points,g.atlas.rect('white'),shade,1,4,0,0.062);
  g.surround(points,[0.97,0.93,0.76,0.95],1.45,0.073);
}

function appendPreview(g, preview,frame) {
  if (!preview || preview.z > frame.ceiling) return;
  const coord = [preview.x-frame.offsetX,preview.y-frame.offsetY,preview.z];
  const color = preview.valid ? [0.62,0.85,0.67,0.52] : [0.95,0.49,0.41,0.52];
  const edge = preview.valid ? [0.77,0.97,0.74,1] : [0.96,0.60,0.49,1];
  for (let i = 0; i < 3; i++) {
    const [x,y,z] = coord;
    const points = facePoints(x+0.025,y+0.025,z+0.018,x+0.975,y+0.975,z+0.975,i);
    g.texturedFace(points,i,preview.id || 'white',0,color,1,4,0,0.045);
    g.surround(points,edge,1.6,0.051);
  }
}

function appendMining(g, job,frame,faces) {
  const {x,y,z} = job.target;
  if (z > frame.ceiling) return;
  const step = clamp(Math.floor((job.progress || 0)*3),0,2);
  const tint = job.state === 'active' ? [1.0,0.87,0.66,0.62] : [0.94,0.72,0.46,0.22];
  const {world} = frame.game;
  const cells = [[x,y,z+1],[x+1,y,z],[x,y+1,z]];
  for (let face=0;face<3;face++) {
    if (face === 0 && z !== frame.ceiling && cover('air',world.getBlock(...cells[face]))) continue;
    if (face !== 0 && cover('air',world.getBlock(...cells[face]))) continue;
    const points = pointOnSection(x,y,z,frame.offsetX,frame.offsetY,FACE_NAMES[face]);
    if (job.progress > 0.04) g.quad(points,g.atlas.rect('crack','top',step),tint,1,4,0,0.052);
    if (faces || face === 0) g.surround(points,[0.94,0.74,0.41,job.state === 'active' ? 0.80 : 0.57],1.1,0.053);
  }
}

function appendEffects(g, frame, quality) {
  const time = frame.elapsed, offsetX = frame.offsetX, offsetY = frame.offsetY;
  const atlas = g.atlas;
  for (const light of frame.lights) {
    if (light.kind !== 'campfire' && light.kind !== 'torch' && light.kind !== 'kiln' && light.kind !== 'forge') continue;
    const x = light.x-offsetX, y = light.y-offsetY;
    if (light.kind === 'campfire' || light.kind === 'torch') {
      const fire = light.kind === 'campfire';
      const z = light.z - (fire ? 0.48 : -0.13);
      const w = (fire ? 26 : 14) + Math.sin(time*4.8)*1.2;
      const h = (fire ? 27 : 17) + Math.sin(time*8.2)*2.0;
      const uv = atlas.rect('flame','top',Math.floor(time*7)%3);
      g.billboard(x,y,z,-w/2,-h,w,h,uv,[1.09,1.04,0.97,1],5,0,0.031);
    }
    if (quality === 0 || light.kind === 'torch') continue;
    const uv = atlas.rect('smoke','top');
    const start = light.z + (light.kind === 'campfire' ? 0.55 : 0.78);
    for (let i = 0; i < (quality === 2 ? 5 : 3); i++) {
      const t = (time * 0.46 + i * 0.22 + pixelHash(light.x|0, light.y|0, 7)) % 1;
      const fade = Math.sin(t*Math.PI) * (light.kind === 'campfire' ? 0.32 : 0.22);
      if (fade < 0.13) continue;
      const dx = Math.sin(t*7 + i*1.23) * t*0.24;
      const size = 13 + t*25;
      g.billboard(x+dx+t*0.69,y-dx*0.7,start+t*1.85,-size/2,-size,size,size,uv,[0.93,0.96,0.91,fade],4);
    }
    if (light.kind === 'campfire' && quality === 2) {
      const white = atlas.rect('white');
      for (let k=0;k<7;k++) {
        const t = (time * (0.58 + k*0.014) + k * 0.159) % 1;
        const alpha = (1-t) * 0.82;
        const drift = (pixelHash(k,14,2)-0.48)*t*0.69;
        g.billboard(x+drift,y+drift*0.4,start-0.23+t*1.42,-0.6,-1.4,1.5+(k%2)*0.68,1.8,white,[1,0.71+(k%3)*0.06,0.34,alpha],5);
      }
    }
  }
  if (quality === 2 && frame.environment.night > 0.05 && frame.ceiling >= 23) {
    const {world} = frame.game;
    const rect = atlas.rect('white');
    for (let i = 0; i < 48; i++) {
      const ax = Math.floor(frame.camera.x/4)*4 + Math.floor((pixelHash(i,33,8)-0.5)*34);
      const ay = Math.floor(frame.camera.y/4)*4 + Math.floor((pixelHash(i,61,5)-0.5)*34);
      if (world.visibility(ax,ay) !== 2) continue;
      const random = pixelHash(i,11,68);
      const pulse = Math.sin(time*2.7+random*17)*0.32 + 0.32;
      if (pulse < 0.17) continue;
      const z = world.surface(ax,ay,frame.ceiling)+0.54 + Math.sin(time*1.45+i)*0.36;
      g.billboard(ax-offsetX+0.5+Math.cos(time*0.8+i)*0.46,ay-offsetY+0.5+Math.sin(time*0.7+i)*0.38,z,-1,-1,2,2,rect,[0.94,0.91,0.57,pulse],5);
    }
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.camera = { x:0, y:0, z:INITIAL_Z, zoom:1 };
    this.width = 0;
    this.height = 0;
    this.quality = 2;
    this.preferredQuality = 'high';
    this.resizePending = true;
    this.chunkMeshes = new Map();
    this.frame = null;
    this.stats = { chunks:0, triangles:0, memoryKB:0 };
    this.contextVersion = 0;
    this.available = false;
    this.lost = false;
    this.gl = canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,stencil:false,powerPreference:'high-performance'});
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => { this.resizePending = true; });
      this.resizeObserver.observe(canvas);
    }
    if (!this.gl) {
      this.fallback = canvas.getContext('2d');
      this.resize();
      return;
    }
    this.atlas = makeMaterialAtlas();
    this.tileset = makeIsometricTileset();
    const hardware = this.gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = hardware ? this.gl.getParameter(hardware.UNMASKED_RENDERER_WEBGL) : '';
    if (/swiftshader|llvmpipe|software adapter|software raster/i.test(rendererName)) this.preferredQuality = 'low';
    this.initialize();
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault(); this.lost = true; this.frame = null;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.chunkMeshes.clear(); this.initialize(); this.lost = false;
    });
    this.resize();
  }

  initialize() {
    const gl = this.gl;
    this.gpu = program(gl,VERTEX_SHADER,FRAGMENT_SHADER,[
      'shape','project','origin','resolution','pickPoint','pick','baseId','materials','tiles','sprites','columns','map',
      'tint','fogColor','sunRay','light','sun','time','quality','creative','lightCount','lights[0]','lightColors[0]',
    ]);
    this.sky = program(gl,SKY_VERTEX,SKY_FRAGMENT,['top','bottom','night','time','detail']);
    this.textures = {};
    gl.activeTexture(gl.TEXTURE0);
    this.textures.materials = texture(gl,this.atlas.width,this.atlas.height,this.atlas.pixels);
    gl.activeTexture(gl.TEXTURE1);
    this.sprites = new SpriteAtlas(gl);
    gl.activeTexture(gl.TEXTURE2);
    this.textures.columns = texture(gl,WORLD_MAP_SIZE,WORLD_MAP_SIZE,null);
    gl.activeTexture(gl.TEXTURE4);
    this.textures.tiles = texture(gl,this.tileset.width,this.tileset.height,this.tileset.pixels);
    this.columns = new Uint8Array(WORLD_MAP_SIZE * WORLD_MAP_SIZE * 4);
    this.columnsStamp = null;
    this.layers = Object.fromEntries(['actors','drops','plans','feet','effects','marks'].map(name => [name,new Mesh(gl,true)]));
    this.skyVao = gl.createVertexArray();
    this.pickFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.pickFbo);
    gl.activeTexture(gl.TEXTURE3);
    this.pickTexture = texture(gl,1,1,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.pickTexture,0);
    this.pickDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER,this.pickDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,1,1);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.pickDepth);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.useProgram(this.gpu.handle);
    const u = this.gpu.uniform;
    gl.uniform1i(u.materials,0); gl.uniform1i(u.sprites,1); gl.uniform1i(u.columns,2); gl.uniform1i(u.tiles,4);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DITHER);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    this.pickBytes = new Uint8Array(4);
    this.available = true;
    this.contextVersion++;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1,rect.width || this.canvas.clientWidth || this.canvas.width || 1);
    this.height = Math.max(1,rect.height || this.canvas.clientHeight || this.canvas.height || 1);
    this.deviceRatio = globalThis.devicePixelRatio || 1;
    const pixelRatio = this.quality === 0 ? 0.45 : this.quality === 1 ? 0.79 : clamp(this.deviceRatio, 1, 1.5);
    const w = Math.round(this.width*pixelRatio), h = Math.round(this.height*pixelRatio);
    this.resizePending = false;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  getProjection() {
    return { ...this.camera, zoom:scaleOf(this.camera,this.width,this.height) };
  }

  screenPoint(x,y,z) {
    return projectPoint(this.getProjection(),this.width,this.height,x,y,z);
  }

  panPixels(dx,dy) {
    const offset = worldPointOnPlane(this.getProjection(),this.width,this.height,this.width/2-dx,this.height*SCREEN_ANCHOR-dy,this.camera.z);
    this.camera.x = offset.x;
    this.camera.y = offset.y;
  }

  zoomAt(factor,x=this.width/2,y=this.height*SCREEN_ANCHOR) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    const before = worldPointOnPlane(this.getProjection(),this.width,this.height,x,y,this.camera.z);
    this.camera.zoom = clamp(this.camera.zoom*factor,0.50,2.55);
    const after = worldPointOnPlane(this.getProjection(),this.width,this.height,x,y,this.camera.z);
    this.camera.x += before.x-after.x;
    this.camera.y += before.y-after.y;
  }

  updateColumns(frame) {
    const {world} = frame.game;
    const worldX = (Math.floor(frame.camera.x/CHUNK)-3) * CHUNK;
    const worldY = (Math.floor(frame.camera.y/CHUNK)-3) * CHUNK;
    frame.worldX = worldX; frame.worldY = worldY;
    const stamp = [world,worldX,worldY,world.revision,world.fogRevision,frame.ceiling,world.chunks.size];
    if (sameStamp(this.columnsStamp,stamp)) return;
    const col = this.columns;
    col.fill(0);
    for (const chunk of world.chunks.values()) {
      const ox = chunk.cx*CHUNK-worldX, oy = chunk.cy*CHUNK-worldY;
      if (ox < 0 || ox >= WORLD_MAP_SIZE || oy < 0 || oy >= WORLD_MAP_SIZE) continue;
      for (let y=0;y<CHUNK;y++) for (let x=0;x<CHUNK;x++) {
        let high = chunk.top(x,y,frame.ceiling);
        while (high >= 0 && (SHORT_MATERIALS.has(chunk.getBlock(x,y,high)) || !BLOCKS[chunk.getBlock(x,y,high)]?.solid)) high--;
        const index = ((oy+y)*WORLD_MAP_SIZE+ox+x)*4;
        col[index] = high+1;
        col[index+1] = world.visibility(worldX+ox+x,worldY+oy+y)*127;
      }
    }
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D,this.textures.columns);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,WORLD_MAP_SIZE,WORLD_MAP_SIZE,gl.RGBA,gl.UNSIGNED_BYTE,col);
    this.columnsStamp = stamp;
  }

  visibleChunks(frame) {
    const {world,liquids} = frame.game;
    for (const [key, record] of this.chunkMeshes) {
      if (world.chunks.get(key) !== record.chunk) {
        record.land.destroy(); record.water.destroy();
        this.chunkMeshes.delete(key);
      }
    }
    const visible = [];
    for (const [key,chunk] of world.chunks) {
      const originX = chunk.cx * CHUNK, originY = chunk.cy * CHUNK;
      if (!visibleBounds(frame.camera,this.width,this.height,originX,originY,originX+CHUNK,originY+CHUNK,0,frame.ceiling+1)) continue;
      let record = this.chunkMeshes.get(key);
      if (!record) {
        record = {chunk, land:new Mesh(this.gl),water:new Mesh(this.gl), originX, originY};
        this.chunkMeshes.set(key,record);
      }
      const neighborhood = [];
      for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++) {
        const other = world.chunks.get(chunkKey(chunk.cx+dx,chunk.cy+dy));
        neighborhood.push(other, other?.revision ?? -1);
      }
      const landStamp = [frame.ceiling,...neighborhood];
      const waterStamp = [frame.ceiling,...neighborhood,liquids,liquids?.revisionForChunk(chunk.cx,chunk.cy)];
      if (!sameStamp(record.landStamp,landStamp)) {
        const {geometry,lights} = buildLand(this.atlas,this.tileset,world,chunk,frame.ceiling);
        record.land.upload(geometry);
        record.lights = lights;
        record.landStamp = landStamp;
      }
      if (!sameStamp(record.waterStamp,waterStamp)) {
        const {geometry,lights} = buildWater(this.atlas,this.tileset,world,liquids,chunk,frame.ceiling);
        record.water.upload(geometry);
        record.liquidLights = lights;
        record.waterStamp = waterStamp;
      }
      if (record.land.count || record.water.count) visible.push(record);
      if (frame.activeLights) frame.lights.push(...record.lights,...record.liquidLights);
    }
    visible.sort((a,b) => a.originX + a.originY - (b.originX+b.originY));
    return visible;
  }

  buildDynamic(frame,view) {
    const g = Object.fromEntries(Object.keys(this.layers).map(key => [key,new Geometry(this.atlas,this.tileset)]));
    const {game,camera,ceiling,offsetX,offsetY,creative} = frame;
    const {world} = game;
    for (const actor of [...getValues(game.units),...getValues(game.creatures)]) {
      if (!visibleActor(world,actor,ceiling,creative) || !viewportPoint(camera,this.width,this.height,actor)) continue;
      putActor(g.marks,g.feet,this.sprites,actor,g.actors,frame,view.selected?.has(actor.id),world,ceiling,this.quality);
    }
    for (const drop of getValues(game.drops)) {
      if (drop.z > ceiling || (!creative && world.visibility(drop.x,drop.y) !== 2) || !viewportPoint(camera,this.width,this.height,drop)) continue;
      addDrop(g.drops,drop.x-offsetX,drop.y-offsetY,drop.z,drop,frame);
    }
    for (const store of getValues(game.stores)) {
      if (creative || world.visibility(store.x,store.y) > 0) addStorage(g.feet,store,frame,world);
    }
    for (const job of getValues(game.jobs?.jobs)) {
      if (!job.target || !['queued','active','manual'].includes(job.state)) continue;
      if ((!creative && world.visibility(job.target.x,job.target.y) === 0) || !viewportPoint(camera,this.width,this.height,job.target)) continue;
      if (job.type === 'build') addPlan(g.plans,g.marks,job,frame,view);
      if (['extract','mine','dig','chop'].includes(job.type) && !job.data.performed) appendMining(g.marks,job,frame,this.quality>0);
    }
    appendFaceMark(g.marks,view.hover,frame,[0.98,0.94,0.68,0.22]);
    const preview = view.hover?.preview;
    for (const cell of Array.isArray(preview) ? preview : [preview]) appendPreview(g.marks,cell,frame);
    if (frame.activeLights || frame.environment.night > 0.05) appendEffects(g.effects,frame,this.quality);
    for (const [name, mesh] of Object.entries(this.layers)) mesh.upload(g[name]);
  }

  draw(game, view = {}) {
    const quality = view.quality === 'low' ? 0 : view.quality === 'medium' ? 1 : 2;
    const resize = this.resizePending || this.quality !== quality
      || this.deviceRatio !== (globalThis.devicePixelRatio || 1) || !this.resizeObserver;
    this.quality = quality;
    if (resize) this.resize();
    if (!this.gl) {
      const ctx = this.fallback;
      if (ctx) {
        ctx.fillStyle = '#24393a'; ctx.fillRect(0,0,this.canvas.width,this.canvas.height);
        ctx.fillStyle = '#f0dfab'; ctx.font = '16px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('El mapa isométrico necesita WebGL 2.',this.canvas.width/2,this.canvas.height/2);
      }
      return;
    }
    if (this.lost || !game.world) return;
    const ceiling = clamp(Math.floor(view.ceiling ?? HEIGHT-1),0,HEIGHT-1);
    const world = game.world;
    const centerX = Math.floor(this.camera.x), centerY = Math.floor(this.camera.y);
    const loaded = world.chunks.has(chunkKey(Math.floor(centerX/CHUNK),Math.floor(centerY/CHUNK)));
    const terrainZ = loaded && world.visibility(centerX,centerY) > 0 ? world.surface(centerX,centerY,HEIGHT-1) : this.camera.z;
    const top = ceiling === HEIGHT-1 ? terrainZ : Math.min(terrainZ,ceiling+1);
    // Keep the settlement framed while panning over a ridge or descending underground.
    this.camera.z += (clamp(top,1,HEIGHT-2)-this.camera.z) * (ceiling !== this.frame?.ceiling ? 0.87 : 0.11);
    const camera = this.getProjection();
    const elapsed = Number.isFinite(game.elapsed) ? game.elapsed : 0;
    const environment = atmosphere(game.clock,ceiling);
    const frame = {
      game,camera,ceiling,elapsed,environment,width:this.width,height:this.height,
      creative:game.mode === 'creative', activeLights:true,
      offsetX: Math.floor(camera.x/CHUNK)*CHUNK, offsetY:Math.floor(camera.y/CHUNK)*CHUNK,
      picks: [], lights:[], stations:new Map([...getValues(game.stations)].map(station => [cellKey(station.x,station.y,station.z),station])),
    };
    this.updateColumns(frame);
    frame.chunks = this.visibleChunks(frame);
    this.buildDynamic(frame,view);
    frame.dynamicBase = frame.chunks.length * FACE_SPACE * 2;
    this.frame = frame;
    this.renderScene(frame);
    this.stats.chunks = frame.chunks.length;
    this.stats.triangles = Math.round((frame.chunks.reduce((sum,chunk) => sum+chunk.land.count+chunk.water.count,0) +
      Object.values(this.layers).reduce((sum,mesh) => sum+mesh.count,0)) / 3);
    this.stats.memoryKB = Math.round([...this.chunkMeshes.values()].reduce((sum,chunk) => sum+(chunk.land.bytes || 0)+(chunk.water.bytes || 0),0)/1024);
  }

  bindGlobals(frame,pickPoint) {
    const gl = this.gl, uniforms = this.gpu.uniform;
    gl.useProgram(this.gpu.handle);
    gl.uniform1i(uniforms.pick,pickPoint ? 1 : 0);
    gl.uniform2f(uniforms.shape,HALF_TILE,TILE_SLOPE);
    gl.uniform2f(uniforms.project,frame.camera.zoom,BLOCK_RISE);
    gl.uniform2f(uniforms.resolution,frame.width,frame.height);
    gl.uniform3f(uniforms.map,frame.camera.x-frame.worldX,frame.camera.y-frame.worldY,frame.camera.z);
    gl.uniform1i(uniforms.creative,frame.creative ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.textures.materials);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,this.sprites.texture);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,this.textures.columns);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D,this.textures.tiles);
    if (pickPoint) {
      gl.uniform2f(uniforms.pickPoint,pickPoint.x*2/frame.width-1,1-pickPoint.y*2/frame.height);
      return;
    }
    const sky = frame.environment;
    gl.uniform3f(uniforms.tint,...sky.tint);
    gl.uniform3f(uniforms.fogColor,...sky.fog);
    gl.uniform3f(uniforms.sunRay,...sky.ray);
    gl.uniform1f(uniforms.light,sky.base);
    gl.uniform1f(uniforms.sun,sky.strength);
    gl.uniform1f(uniforms.time,frame.elapsed % 3600);
    gl.uniform1i(uniforms.quality,this.quality);
    const lights = frame.lights.filter(light => frame.creative || frame.game.world.visibility(Math.floor(light.x),Math.floor(light.y)) > 0);
    const distance = light => (light.x-frame.camera.x)**2 + (light.y-frame.camera.y)**2;
    lights.sort((a,b) => distance(a)-distance(b));
    const max = this.quality === 2 ? 9 : this.quality === 1 ? 5 : 2;
    const selected = lights.slice(0,max);
    gl.uniform1i(uniforms.lightCount,selected.length);
    if (selected.length) {
      gl.uniform4fv(uniforms['lights[0]'],selected.flatMap(light => [light.x-frame.camera.x,light.y-frame.camera.y,
        light.z-frame.camera.z,(light.kind === 'campfire' ? 5.4 : light.kind === 'torch' ? 4.1 : light.power+1.3) *
        (1+0.035*Math.sin(frame.elapsed*7.5+light.x))]));
      gl.uniform3fv(uniforms['lightColors[0]'],selected.flatMap(light => glowColor(light.kind)));
    }
  }

  renderScene(frame, pickPoint = null, options = {}) {
    const gl = this.gl, u = this.gpu.uniform;
    const camera = frame.camera;
    const picking = Boolean(pickPoint);
    gl.bindFramebuffer(gl.FRAMEBUFFER,picking ? this.pickFbo : null);
    gl.viewport(0,0,picking ? 1 : this.canvas.width,picking ? 1 : this.canvas.height);
    gl.clearColor(0,0,0,0);
    gl.clearDepth(1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    if (!picking) {
      gl.disable(gl.DEPTH_TEST);
      const sky = this.sky.uniform, env = frame.environment;
      gl.useProgram(this.sky.handle);
      gl.uniform3f(sky.top,...env.sky);
      gl.uniform3f(sky.bottom,...env.horizon);
      gl.uniform1f(sky.night,env.night);
      gl.uniform1f(sky.time,frame.elapsed % 3600);
      gl.uniform1i(sky.detail,this.quality);
      gl.bindVertexArray(this.skyVao);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    gl.enable(gl.DEPTH_TEST);
    this.bindGlobals(frame,pickPoint);
    for (let index=0;index<frame.chunks.length;index++) {
      const chunk = frame.chunks[index];
      gl.uniform3f(u.origin,chunk.originX-camera.x,chunk.originY-camera.y,-camera.z);
      gl.uniform1f(u.baseId,index*FACE_SPACE*2);
      chunk.land.draw();
    }
    const dynamic = () => {
      gl.uniform3f(u.origin,frame.offsetX-camera.x,frame.offsetY-camera.y,-camera.z);
      gl.uniform1f(u.baseId,frame.dynamicBase);
    };
    dynamic();
    if (!picking) {
      gl.enable(gl.BLEND);
      this.layers.feet.draw();
    }
    if (!picking || options.drops !== false) this.layers.drops.draw();
    if (!picking || (options.entities !== false && options.includeActors !== false)) this.layers.actors.draw();
    if (!picking || options.liquids !== false) {
      for (let index=0;index<frame.chunks.length;index++) {
        const chunk = frame.chunks[index];
        gl.uniform3f(u.origin,chunk.originX-camera.x,chunk.originY-camera.y,-camera.z);
        gl.uniform1f(u.baseId,index*FACE_SPACE*2+FACE_SPACE);
        chunk.water.draw();
      }
    }
    dynamic();
    if (!picking || options.plans !== false) this.layers.plans.draw();
    if (!picking) {
      gl.depthMask(false);
      this.layers.effects.draw();
      this.layers.marks.draw();
      gl.depthMask(true);
    }
    gl.bindVertexArray(null);
  }

  pick(x,y,options = {}) {
    const frame = this.frame;
    if (!this.available || this.lost || !frame || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x >= frame.width || y >= frame.height) return null;
    const gl = this.gl;
    this.renderScene(frame,{x,y},options);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,this.pickBytes);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    const [a,b,c] = this.pickBytes;
    const id = a + b*256 + c*65536;
    if (!id) return null;
    if (id > frame.dynamicBase) return frame.picks[id-frame.dynamicBase-1] ?? null;
    const slot = Math.floor(id/FACE_SPACE);
    const chunk = frame.chunks[Math.floor(slot/2)];
    const face = faceFromId(id%FACE_SPACE);
    if (!chunk || !face) return null;
    face.x += chunk.originX;
    face.y += chunk.originY;
    if (slot % 2) {
      const liquid = frame.game.liquids?.get(face.x,face.y,face.z);
      return liquid ? {...face,kind:'liquid',id:liquid.kind,liquid} : null;
    }
    const station = frame.stations.get(cellKey(face.x,face.y,face.z));
    if (station && options.entities !== false && options.stations !== false) return {...face,kind:'station',id:station.id,station};
    const block = frame.game.world.getBlock(face.x,face.y,face.z);
    return block === 'air' ? null : {...face,kind:'block',id:block};
  }
}
