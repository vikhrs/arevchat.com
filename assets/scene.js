for (const sculpture of document.querySelectorAll('.sculpture')) {
  const surface = sculpture.querySelector('canvas');
  const gl = surface.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) continue;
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
      vec3 lit = vColor*(0.22+0.88*diffuse)
        + vec3(0.95,0.82,1.)*reflection*0.92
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

  const vertices = makeSculpture(sculpture.dataset.shape);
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
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let frame = 0;
  let lastTime = 0;
  let phase = 0;
  let pitch = -0.2;
  let yaw = 0.2;
  let pointerX = 0;
  let pointerY = 0;
  let travel = 0;

  function render(time) {
    frame = 0;
    if (!visible || document.hidden || gl.isContextLost()) return;
    const dt = Math.min(50, time - lastTime);
    lastTime = time;
    const width = Math.max(1, Math.round(surface.clientWidth * Math.min(devicePixelRatio, 2)));
    const height = Math.max(1, Math.round(surface.clientHeight * Math.min(devicePixelRatio, 2)));
    if (surface.width !== width || surface.height !== height) {
      surface.width = width;
      surface.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform1f(aspect, width / height);
    if (reduced.matches) {
      pitch = -0.2;
      yaw = 0.2;
    } else {
      phase += dt * 0.00048;
      const smooth = 1 - Math.exp(-dt / 145);
      pitch += (-0.2 + 0.5 * travel + Math.sin(phase) * 0.27 + pointerY - pitch) * smooth;
      yaw += (-0.28 + travel * 2.4 + Math.cos(phase) * 0.48 + pointerX - yaw) * smooth;
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(angle, pitch, yaw);
    gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 9);
    sculpture.classList.add('is-rendered');
    if (!reduced.matches) schedule();
  }

  function schedule() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(render);
  }

  function updateScroll() {
    const rect = sculpture.getBoundingClientRect();
    travel = Math.max(0, Math.min(1, (innerHeight - rect.top) / (innerHeight + rect.height)));
  }

  function resetPointer() {
    pointerX = pointerY = 0;
  }

  sculpture.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reduced.matches) return;
    const rect = sculpture.getBoundingClientRect();
    pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 1.25;
    pointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 0.95;
  });
  sculpture.addEventListener('pointerleave', resetPointer);
  sculpture.addEventListener('pointercancel', resetPointer);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateScroll();
    schedule();
  }).observe(sculpture);
  new ResizeObserver(() => {
    updateScroll();
    schedule();
  }).observe(sculpture);
  window.addEventListener('scroll', updateScroll, { passive: true });
  sculpture.addEventListener('shapechange', () => {
    const next = makeSculpture(sculpture.dataset.shape);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, next, gl.STATIC_DRAW);
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', schedule);
  surface.addEventListener('webglcontextlost', () => sculpture.classList.remove('is-rendered'));
}

function makeSculpture(shape) {
  const tau = 2 * Math.PI;
  if (shape === 'ai') {
    const mesh = [];
    const rows = 48, cols = 96;
    function point(i,j) {
      const p = Math.PI*i/rows, t = tau*j/cols;
      const n = [Math.sin(p)*Math.cos(t), Math.cos(p), Math.sin(p)*Math.sin(t)];
      const wave = Math.sin(7*t+3*p)*Math.sin(p)**2;
      const radius = 1.28 + .11*wave + .07*Math.cos(9*p-2*t)*Math.sin(p)**2;
      const mix = .5+.5*Math.sin(3*t+5*p);
      return [...n.map(v=>v*radius), ...n, .12+.65*mix, .16+.42*(1-mix), 1];
    }
    for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) {
      const a=point(i,j), b=point(i+1,j), c=point(i+1,j+1), d=point(i,j+1);
      mesh.push(...a,...b,...c,...a,...c,...d);
    }
    return new Float32Array(mesh);
  }
  const vertices = [];
  const steps = 192;
  const sides = 32;
  function center(t) {
    if (shape === 'star') {
      const radius = 1.1 + 0.34 * Math.sin(5 * t);
      return [radius * Math.cos(t), radius * Math.sin(t), 0.22 * Math.cos(5 * t)];
    }
    if (shape === 'voice') {
      const radius = 1.14 + 0.13 * Math.sin(8 * t);
      return [radius * Math.cos(t), radius * Math.sin(t), 0.51 * Math.sin(8 * t)];
    }
    if (shape === 'video') {
      const radius = 1.33 / Math.pow(Math.pow(Math.cos(t), 6) + Math.pow(Math.sin(t), 6), 1 / 6);
      return [radius * Math.cos(t), 0.68 * radius * Math.sin(t), 0.36 * Math.sin(2 * t)];
    }
    if (shape === 'wave') {
      const radius = 1.15 + 0.21 * Math.cos(5 * t);
      return [radius * Math.cos(t), radius * Math.sin(t), 0.62 * Math.sin(5 * t)];
    }
    if (shape === 'loop') {
      return [1.32 * Math.cos(t), 0.85 * Math.sin(2 * t), 0.59 * Math.sin(t)];
    }
    return [
      0.49 * (Math.sin(t) + 2 * Math.sin(2*t)),
      0.49 * (Math.cos(t) - 2 * Math.cos(2*t)),
      -0.56 * Math.sin(3*t)
    ];
  }
  function unit(vector) {
    const length = Math.hypot(...vector);
    return vector.map(value => value / length);
  }
  function section(i) {
    const t = tau * i / steps;
    const origin = center(t);
    const next = center(t + 0.001);
    const [x,y,z] = unit(next.map((value,k) => value - origin[k]));
    const [a,b] = unit([-y,x]);
    const across = [a,b,0];
    const up = [-z*b,z*a,x*b-y*a];
    const hue = 0.5 + 0.5 * Math.sin(t*2 + 0.4);
    let color = [0.07 + hue*0.81, 0.1 + (1-hue)**3 * 0.63, 1];
    if (shape === 'star') color = [1, 0.38 + hue * 0.48, 0.12 + hue * 0.26];
    if (shape === 'voice') color = [0.05, 0.48 + 0.5 * hue, 0.9 - hue * 0.26];
    if (shape === 'video') color = [0.94, 0.18 + hue * 0.47, 0.96 - hue * 0.65];
    if (shape === 'wave') color = [0.06, 0.32 + hue * 0.65, 0.98];
    if (shape === 'loop') color = [0.52 + hue * 0.45, 0.16 + hue * 0.24, 1];
    return Array.from({length: sides}, (_,j) => {
      const angle = tau * j / sides;
      const normal = across.map((value,k) => value*Math.cos(angle) + up[k]*Math.sin(angle));
      const position = origin.map((value,k) => value + normal[k]*0.285);
      return [...position,...normal,...color];
    });
  }
  let previous = section(0);
  for (let i = 1; i <= steps; i++) {
    const current = section(i);
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides;
      vertices.push(...previous[j], ...current[j], ...current[k],
        ...previous[j], ...current[k], ...previous[k]);
    }
    previous = current;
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

const calls = document.querySelector('#calls');
const modes = calls.querySelectorAll('[data-mode]');
const callArt = calls.querySelector('.sculpture');
for (const button of modes) {
  button.addEventListener('click', () => {
    const mode = button.dataset.mode;
    if (mode === callArt.dataset.shape) return;
    for (const option of modes) {
      const selected = option === button;
      option.setAttribute('aria-pressed', String(selected));
      document.getElementById(option.getAttribute('aria-controls')).hidden = !selected;
    }
    callArt.dataset.shape = mode;
    callArt.setAttribute('aria-label', mode === 'voice' ? callArt.dataset.voiceLabel : callArt.dataset.videoLabel);
    callArt.dispatchEvent(new Event('shapechange'));
  });
}
