// Downsample the painted world before the HUD pass. The GPU reads only the
// small light map. The browser composites the WebGL layer over the 2D arena.
const vertex = `
attribute vec2 corner;
varying vec2 uv;
void main() {
  uv = corner * 0.5 + 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`
const fragment = `
precision mediump float;
uniform sampler2D scene;
uniform vec2 texel;
varying vec2 uv;
void main() {
  vec3 halo = vec3(0.0);
  for (int y = -2; y <= 2; y++) {
    for (int x = -2; x <= 2; x++) {
      vec2 d = vec2(float(x), float(y));
      vec3 sampleColor = texture2D(scene, uv + d * texel * 1.35).rgb;
      float peak = max(sampleColor.r, max(sampleColor.g, sampleColor.b));
      float weight = exp(-0.42 * dot(d, d));
      halo += sampleColor * smoothstep(0.48, 0.89, peak) * weight;
    }
  }
  vec3 emission = min(halo * 0.16, vec3(0.66));
  gl_FragColor = vec4(emission, max(emission.r, max(emission.g, emission.b)));
}`

export class Bloom {
  private layer = document.createElement('canvas')
  private sample = document.createElement('canvas')
  private brush: CanvasRenderingContext2D | null = null
  private gl: WebGLRenderingContext | null = null
  private texel: WebGLUniformLocation | null = null
  private texture: WebGLTexture | null = null
  private buffer: WebGLBuffer | null = null
  private program: WebGLProgram | null = null
  private unavailable = false
  private last = -Infinity
  constructor(private source: HTMLCanvasElement) {
    this.layer.className = 'arena-bloom'
    this.layer.setAttribute('aria-hidden', 'true')
    this.layer.hidden = true
    this.layer.addEventListener('webglcontextlost', this.lost)
  }
  private lost = () => {
    this.unavailable = true
    this.layer.hidden = true
  }
  private start() {
    try {
      const gl = this.layer.getContext('webgl', { antialias: false, depth: false, stencil: false,
        powerPreference: 'low-power', failIfMajorPerformanceCaveat: true })
      this.gl = gl
      if (!gl) { this.unavailable = true; return }
      const program = gl.createProgram()
      this.program = program
      if (!program) throw new Error()
      for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const shader = gl.createShader(type)
        if (!shader) throw new Error()
        gl.shaderSource(shader, code); gl.compileShader(shader)
        gl.attachShader(program, shader); gl.deleteShader(shader)
      }
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error()
      gl.useProgram(program)
      this.buffer = gl.createBuffer()
      this.texture = gl.createTexture()
      if (!this.buffer || !this.texture) throw new Error()
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      const corner = gl.getAttribLocation(program, 'corner')
      gl.enableVertexAttribArray(corner)
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
      gl.bindTexture(gl.TEXTURE_2D, this.texture)
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR)
      for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
      this.texel = gl.getUniformLocation(program, 'texel')
      this.brush = this.sample.getContext('2d', { alpha: false })
      if (!this.brush) throw new Error()
      this.source.after(this.layer)
    } catch {
      this.destroy()
    }
  }
  draw(enabled: boolean, time: number, width: number, height: number) {
    if (!enabled || this.unavailable) {
      if (!this.layer.hidden) this.layer.hidden = true
      return
    }
    if (!this.gl) this.start()
    const gl = this.gl
    if (!gl || this.unavailable || !this.brush) return
    const w = Math.max(1, Math.min(150, Math.ceil(width / 3)))
    const h = Math.max(1, Math.min(300, Math.ceil(height / 3)))
    const resize = this.sample.width !== w || this.sample.height !== h
    if (!resize && !this.layer.hidden && time - this.last < 1 / 30 - .001) return
    if (resize) {
      this.sample.width = this.layer.width = w
      this.sample.height = this.layer.height = h
      gl.viewport(0, 0, w, h)
      gl.uniform2f(this.texel, 1 / w, 1 / h)
    }
    this.brush.drawImage(this.source, 0, 0, w, h)
    if (resize) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.sample)
    else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.sample)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.last = time
    if (this.layer.hidden) this.layer.hidden = false
  }
  destroy() {
    this.unavailable = true
    this.layer.hidden = true
    this.layer.removeEventListener('webglcontextlost', this.lost)
    this.layer.remove()
    const gl = this.gl
    if (gl && !gl.isContextLost()) {
      gl.deleteBuffer(this.buffer); gl.deleteTexture(this.texture); gl.deleteProgram(this.program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    this.gl = null
  }
}
