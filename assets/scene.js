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
  let restingPitch = -0.2;
  let restingYaw = -0.45;
  function scrollPose() {
    const rect = sculpture.getBoundingClientRect();
    const travel = reduced.matches ? 0 : Math.max(0, Math.min(1, (innerHeight * 0.6 - rect.top) / innerHeight));
    restingPitch = -0.2 + 0.63 * travel;
    restingYaw = -0.28 + 1.65 * travel;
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

  let animation = 0;
  let visible = false;
  let lastTime = 0;
  function animate(time) {
    if (time - lastTime >= 33) {
      const offset = time * 0.00048;
      draw(restingPitch + Math.sin(offset) * 0.27, restingYaw + Math.cos(offset) * 0.48);
      lastTime = time;
    }
    animation = requestAnimationFrame(animate);
  }
  function syncMotion() {
    cancelAnimationFrame(animation);
    if (visible && !document.hidden && !reduced.matches && !(motion.matches && sculpture.matches(':hover'))) {
      animation = requestAnimationFrame(animate);
    } else {
      draw();
    }
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  }).observe(sculpture);
  document.addEventListener('visibilitychange', syncMotion);
  reduced.addEventListener('change', syncMotion);
  sculpture.addEventListener('pointerenter', syncMotion);
  sculpture.addEventListener('pointerleave', syncMotion);
  observer.observe(sculpture);
  resize();
  scrollPose();
  sculpture.classList.add('is-rendered');
}

function makeSculpture() {
  const tau = 2 * Math.PI;
  const vertices = [];
  const steps = 192;
  const sides = 32;
  function center(t) {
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
    const color = [0.07 + hue*0.81, 0.1 + (1-hue)**3 * 0.63, 1];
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
