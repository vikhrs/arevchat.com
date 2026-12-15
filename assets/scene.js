const sculpture = document.querySelector('.sculpture');
const surface = sculpture?.querySelector('canvas');
const gl = surface?.getContext('webgl', { alpha: true, antialias: true });

if (gl) {
  try {
    mountSculpture(gl, sculpture, surface);
  } catch (error) {
    console.warn('ArevChat sculpture could not render', error);
  }
}

function mountSculpture(gl, sculpture, surface) {
  const vertexSource = `
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec3 color;
    uniform vec2 angle;
    uniform float aspect;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying vec3 vPosition;

    vec3 rotate(vec3 p) {
      float c = cos(angle.x), s = sin(angle.x);
      p = vec3(p.x, c*p.y-s*p.z, s*p.y+c*p.z);
      c = cos(angle.y); s = sin(angle.y);
      return vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z);
    }

    void main() {
      vec3 p = rotate(position);
      vNormal = rotate(normal);
      vPosition = p;
      vColor = color;
      float depth = 6.7 - p.z;
      gl_Position = vec4(3.25*p.x/aspect, 3.25*p.y, depth*0.92-0.8, depth);
    }
  `;
  const fragmentSource = `
    precision mediump float;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying vec3 vPosition;

    void main() {
      vec3 n = normalize(vNormal);
      vec3 view = normalize(vec3(0.,0.,6.7) - vPosition);
      vec3 key = normalize(vec3(-0.5, 0.85, 0.95));
      vec3 fill = normalize(vec3(0.9, -0.5, 0.5));
      float diffuse = max(dot(n,key),0.);
      float reflection = pow(max(dot(n,normalize(key+view)),0.),38.);
      float blueReflection = pow(max(dot(n,normalize(fill+view)),0.),12.);
      float rim = pow(1.-max(dot(n,view),0.),3.);
      vec3 lit = vColor*(0.30+0.78*diffuse)
        + vec3(0.95,0.82,1.)*reflection*0.58
        + vec3(0.19,0.47,1.)*blueReflection*0.33
        + vColor*rim*0.31;
      gl_FragColor = vec4(pow(lit,vec3(0.88)),1.);
    }
  `;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  gl.useProgram(program);

  const vertices = makeSculpture();
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  ['position', 'normal', 'color'].forEach((name, index) => {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 36, index * 12);
  });

  gl.enable(gl.DEPTH_TEST);
  const angle = gl.getUniformLocation(program, 'angle');
  const aspect = gl.getUniformLocation(program, 'aspect');
  const motion = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let restingPitch = -0.58;
  let restingYaw = -0.45;
  function scrollPose() {
    const rect = sculpture.getBoundingClientRect();
    const travel = reduced.matches ? 0 : Math.max(0, Math.min(1, (innerHeight * 0.6 - rect.top) / innerHeight));
    restingPitch = -0.58 + 0.42 * travel;
    restingYaw = -0.45 + 1.65 * travel;
    if (rect.bottom > 0 && rect.top < innerHeight) draw();
  }
  window.addEventListener('scroll', scrollPose, { passive: true });
  reduced.addEventListener('change', scrollPose);

  function draw(pitch = restingPitch, yaw = restingYaw) {
    if (gl.isContextLost()) return;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(angle, pitch, yaw);
    gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 9);
  }

  function resize() {
    const density = Math.min(window.devicePixelRatio || 1, 2);
    surface.width = Math.max(1, Math.round(surface.clientWidth * density));
    surface.height = Math.max(1, Math.round(surface.clientHeight * density));
    gl.viewport(0, 0, surface.width, surface.height);
    gl.uniform1f(aspect, surface.width / surface.height);
    draw();
  }

  const observer = new ResizeObserver(resize);
  surface.addEventListener('webglcontextlost', () => {
    observer.disconnect();
    sculpture.classList.remove('is-rendered');
  });
  sculpture.addEventListener('pointermove', (event) => {
    if (!motion.matches || event.pointerType !== 'mouse') return;
    const rect = sculpture.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    draw(restingPitch + y * 0.95, restingYaw + x * 1.25);
  });
  sculpture.addEventListener('pointerleave', () => draw());
  sculpture.addEventListener('pointercancel', () => draw());
  motion.addEventListener('change', () => draw());

  observer.observe(sculpture);
  resize();
  scrollPose();
  sculpture.classList.add('is-rendered');
}

function makeSculpture() {
  const tau = 2 * Math.PI;
  const lengthSteps = 128;
  const crossSteps = 32;
  const vertices = [];
  const rings = [
    { offset: -0.54, radius: 1.05, tilt: 0.50, phase: 0.4, dark: [0.26, 0.05, 0.82], light: [0.93, 0.18, 0.98] },
    { offset:  0.54, radius: 1.05, tilt: 1.08, phase: 2.8, dark: [0.08, 0.19, 0.94], light: [0.04, 0.91, 0.99] },
  ];

  for (const ring of rings) {
    function vertex(extent, cross) {
      const t = extent * tau / lengthSteps;
      const s = cross * tau / crossSteps;
      const twist = 0.32 * Math.sin(t + ring.phase);
      const width = 0.23 + 0.09 * Math.cos(t - ring.phase);
      const thickness = 0.105;
      const u = Math.cos(s) * width;
      const v = Math.sin(s) * thickness;
      const radial = u * Math.cos(twist) - v * Math.sin(twist);
      const depth = u * Math.sin(twist) + v * Math.cos(twist);
      const x = (ring.radius + radial) * Math.cos(t);
      const y = (ring.radius + radial) * Math.sin(t);
      const nx = Math.cos(s) / width;
      const nz = Math.sin(s) / thickness;
      const rn = nx * Math.cos(twist) - nz * Math.sin(twist);
      const zn = nx * Math.sin(twist) + nz * Math.cos(twist);
      const cos = Math.cos(ring.tilt);
      const sin = Math.sin(ring.tilt);
      const blend = 0.52 + 0.46 * Math.sin(t + ring.phase);
      const color = ring.dark.map((value, i) => value * (1 - blend) + ring.light[i] * blend);
      return [
        x + ring.offset, y * cos - depth * sin, y * sin + depth * cos,
        rn * Math.cos(t), rn * Math.sin(t) * cos - zn * sin, rn * Math.sin(t) * sin + zn * cos,
        ...color,
      ];
    }

    for (let i = 0; i < lengthSteps; i++) {
      for (let j = 0; j < crossSteps; j++) {
        const a = vertex(i,j), b = vertex(i+1,j), c = vertex(i+1,j+1), d = vertex(i,j+1);
        vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    }
  }

  return new Float32Array(vertices);
}

function mountStars(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const points = Array.from({ length: 720 }, () => ({
    x: Math.random() * 2 - 1,
    y: Math.random() * 2 - 1,
    z: Math.random(),
    size: Math.random() * 0.9 + 0.25
  }));
  let frame = 0;
  function paint() {
    frame = 0;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const distance = reduced.matches ? 0 : window.scrollY / 4200;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#d2c9ff';
    for (const point of points) {
      const depth = 1.22 - ((point.z + distance) % 1);
      const x = width * (0.65 + point.x / depth);
      const y = height * (0.45 + point.y / depth);
      if (x < 0 || x > width || y < 0 || y > height) continue;
      ctx.globalAlpha = Math.min(0.65, (1.22 - depth) * 2, (depth - 0.22) * 3);
      ctx.beginPath();
      ctx.arc(x, y, point.size / depth, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function resizeStars() {
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint();
  }
  window.addEventListener('resize', resizeStars);
  reduced.addEventListener('change', paint);
  window.addEventListener('scroll', () => {
    if (!reduced.matches && !frame) frame = requestAnimationFrame(paint);
  }, { passive: true });
  resizeStars();
}

mountStars(document.querySelector('#stars'));
