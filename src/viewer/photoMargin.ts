import type { RawViewer } from "./CompareLayer";
import { photoEdges } from "./photoFrame";

/**
 * Fuera de la foto las teselas son negras. Esta capa, por encima de las dos fotos y por debajo de los puntos de interés,
 * funde el borde con el color --photo-margin del tema, con la misma cámara y en el mismo fotograma.
 */
const vertex = "attribute vec2 p; varying vec2 q; void main(){ q = p; gl_Position = vec4(p, 0., 1.); }";
const fragment = `
precision highp float;
varying vec2 q;
uniform vec2 k; uniform vec4 turn; uniform vec3 color;
void main(){
  vec3 d = vec3(q * k, 1.);
  d = vec3(d.x, d.y * turn.x + d.z * turn.y, d.z * turn.x - d.y * turn.y);
  d = vec3(d.x * turn.z + d.z * turn.w, d.y, d.z * turn.z - d.x * turn.w);
  float level = length(d.xz), el = degrees(atan(d.y, level)), az = degrees(atan(d.x, d.z));
  float side = (${photoEdges.yaw.toFixed(2)} - abs(az)) * level / length(d);
  float ends = min(${photoEdges.top.toFixed(2)} - el, el - (${photoEdges.bottom.toFixed(2)}));
  float inside = smoothstep(.15, 3.5, side) * smoothstep(.15, 3.5, ends);
  float a = 1. - inside;
  gl_FragColor = vec4(color * a, a);
}`;

export const attachPhotoMargin = (viewer: RawViewer): (() => void) => {
  const renderer = viewer.getRenderer();
  if (!renderer) return () => undefined;

  const source = renderer.getCanvas();
  const canvas = document.createElement("canvas");
  canvas.className = "photo-margin";
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
  if (!gl) return () => undefined;
  source.after(canvas);

  const program = gl.createProgram() as WebGLProgram;
  [[gl.VERTEX_SHADER, vertex] as const, [gl.FRAGMENT_SHADER, fragment] as const].forEach(([type, code]) => {
    const shader = gl.createShader(type) as WebGLShader;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  });
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [k, turn, color] = [at("k"), at("turn"), at("color")];

  let last: [number, number, number] | null = null;
  const draw = () => {
    if (!last) return;
    const [pitch, yaw, hfov] = last;
    if (canvas.width !== source.width || canvas.height !== source.height) {
      canvas.width = source.width;
      canvas.height = source.height;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    const x = Math.tan(hfov / 2);
    gl.uniform2f(k, x, (x * canvas.height) / canvas.width);
    gl.uniform4f(turn, Math.cos(pitch), Math.sin(pitch), Math.cos(yaw), Math.sin(yaw));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const readColor = () => {
    const hex = getComputedStyle(document.body).getPropertyValue("--photo-margin").trim() || "#15171a";
    const value = parseInt(hex.slice(1), 16);
    gl.uniform3f(color, (value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
    draw();
  };
  readColor();
  const theme = new MutationObserver(readColor);
  theme.observe(document.body, { attributes: true, attributeFilter: ["data-bs-theme"] });

  const render = renderer.render;
  renderer.render = (...args) => {
    const result = render.apply(renderer, args);
    last = [args[0], args[1], args[2]];
    draw();
    return result;
  };

  return () => {
    theme.disconnect();
    renderer.render = render;
    canvas.remove();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
};
