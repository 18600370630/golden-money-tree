function createGoldenScene(viewport, reducedMotion, shakeDuration, onFrame, onEffect) {
  const T = THREE;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const TAU = Math.PI * 2;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  viewport.append(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 35);
  camera.position.set(0, 5.65, 12);
  camera.lookAt(0, 3.10, 0);

  const lightboxes = [
    [V(-0.62, 0.69, 0.42).normalize(), [4.2, 3.8, 3.1], 11],
    [V(0.56, 0.57, -0.53).normalize(), [4.0, 3.5, 2.9], 16],
    [V(0.66, 0.06, 0.71).normalize(), [1.8, 1.4, 0.97], 25],
    [V(-0.12, -0.35, 0.93).normalize(), [0.48, 0.40, 0.28], 12],
  ];
  const envWidth = 256;
  const envHeight = 128;
  const pixels = new Float32Array(envWidth * envHeight * 4);
  for (let y = 0; y < envHeight; y++) {
    const latitude = ((y + 0.5) / envHeight - 0.5) * Math.PI;
    for (let x = 0; x < envWidth; x++) {
      const longitude = ((x + 0.5) / envWidth - 0.5) * TAU;
      const normal = V(Math.cos(longitude) * Math.cos(latitude), Math.sin(latitude), Math.sin(longitude) * Math.cos(latitude));
      const offset = (y * envWidth + x) * 4;
      const ambient = 0.14 + Math.max(0, normal.y) * 0.20;
      pixels.set([ambient, ambient * 0.79, ambient * 0.55, 1], offset);
      for (const [direction, color, spread] of lightboxes) {
        const amount = Math.exp((normal.dot(direction) - 1) * spread);
        for (let channel = 0; channel < 3; channel++) pixels[offset + channel] += color[channel] * amount;
      }
    }
  }
  const environment = new T.DataTexture(pixels, envWidth, envHeight, T.RGBAFormat, T.FloatType);
  environment.mapping = T.EquirectangularReflectionMapping;
  environment.needsUpdate = true;
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(environment).texture;
  environment.dispose();
  pmrem.dispose();
  scene.add(new T.HemisphereLight(0xffeed1, 0xb77a3b, 1.35));
  const keyLight = new T.DirectionalLight(0xffecd4, 2.1);
  keyLight.position.set(-3, 7, 4);
  scene.add(keyLight);

  const gold = (color, roughness, metalness = 0.89) => new T.MeshStandardMaterial({ color, roughness, metalness });
  const bark = gold(0xd9952b, 0.33);
  const branchGold = gold(0xedac37, 0.32);
  const fineGold = gold(0xfbc34f, 0.28);
  const brightGold = gold(0xffce62, 0.23);
  const ingotGold = gold(0xffbf39, 0.25);
  const lacquer = new T.MeshStandardMaterial({ color: 0x5c251b, metalness: 0.36, roughness: 0.35 });
  const darkLacquer = new T.MeshStandardMaterial({ color: 0x3b1714, metalness: 0.40, roughness: 0.34 });
  const tree = new T.Group();
  const trunk = new T.Group();
  const roots = new T.Group();
  roots.position.y = trunk.position.y = 0.42;
  tree.add(roots, trunk);
  scene.add(tree);
  let seed = 61603;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const between = (from, to) => from + (to - from) * random();

  function cylinder(radiusTop, radiusBottom, height, y, material) {
    const mesh = new T.Mesh(new T.CylinderGeometry(radiusTop, radiusBottom, height, 96), material);
    mesh.position.y = y;
    scene.add(mesh);
  }
  function trim(radius, thickness, y, material) {
    const mesh = new T.Mesh(new T.TorusGeometry(radius, thickness, 10, 96), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    scene.add(mesh);
  }
  cylinder(1.60, 1.54, 0.11, 0.055, darkLacquer);
  cylinder(1.55, 1.60, 0.07, 0.14, brightGold);
  cylinder(1.43, 1.57, 0.22, 0.25, lacquer);
  cylinder(1.46, 1.42, 0.085, 0.375, bark);
  cylinder(1.38, 1.44, 0.047, 0.416, branchGold);
  trim(1.567, 0.017, 0.101, fineGold);
  trim(1.546, 0.013, 0.173, fineGold);
  trim(1.456, 0.020, 0.371, brightGold);
  trim(1.370, 0.011, 0.443, brightGold);
  trim(1.260, 0.006, 0.442, bark);

  const studs = new T.InstancedMesh(new T.SphereGeometry(0.030, 8, 6), fineGold, 56);
  const pose = new T.Object3D();
  for (let i = 0; i < studs.count; i++) {
    const angle = i / studs.count * TAU;
    pose.position.set(Math.cos(angle) * 1.504, 0.262, Math.sin(angle) * 1.504);
    pose.updateMatrix();
    studs.setMatrixAt(i, pose.matrix);
  }
  scene.add(studs);

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 128;
  const shadowContext = shadowCanvas.getContext('2d');
  const gradient = shadowContext.createRadialGradient(64, 64, 4, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(109, 66, 21, .48)');
  gradient.addColorStop(0.45, 'rgba(109, 66, 21, .25)');
  gradient.addColorStop(1, 'rgba(109, 66, 21, 0)');
  shadowContext.fillStyle = gradient;
  shadowContext.fillRect(0, 0, 128, 128);
  const shadowMap = new T.CanvasTexture(shadowCanvas);
  shadowMap.colorSpace = T.SRGBColorSpace;
  const shadow = new T.Mesh(new T.PlaneGeometry(7.25, 5.1), new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, -0.02, 0.08);
  scene.add(shadow);
  for (const radius of [2.13, 2.57]) {
    const ring = new T.Mesh(new T.RingGeometry(radius, radius + 0.011, 120), new T.MeshBasicMaterial({ color: 0xb78346, transparent: true, opacity: 0.23, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.012;
    scene.add(ring);
  }

  function makeBranch(points, startRadius, endRadius, material, barkTexture = false, group = trunk) {
    const path = new T.CatmullRomCurve3(points);
    const length = points.length * 5;
    const sides = barkTexture ? 15 : 8;
    const frames = path.computeFrenetFrames(length, false);
    const vertices = [];
    const indices = [];
    for (let row = 0; row <= length; row++) {
      const t = row / length;
      const center = path.getPointAt(t);
      const radius = T.MathUtils.lerp(startRadius, endRadius, t ** 0.81);
      for (let side = 0; side < sides; side++) {
        const angle = side / sides * TAU;
        const ripple = barkTexture ? 1 + 0.105 * Math.sin(angle * 6 + t * 9) + 0.075 * Math.cos(angle * 3 - t * 13) : 1;
        const vertex = center.clone().addScaledVector(frames.normals[row], Math.cos(angle) * radius * ripple).addScaledVector(frames.binormals[row], Math.sin(angle) * radius * ripple);
        vertices.push(vertex.x, vertex.y, vertex.z);
        if (row === 0) continue;
        const next = (side + 1) % sides;
        const previous = (row - 1) * sides;
        const current = row * sides;
        indices.push(previous + side, previous + next, current + side, previous + next, current + next, current + side);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    group.add(new T.Mesh(geometry, material));
    return path;
  }

  const trunkPath = makeBranch([
    V(-0.12, 0, 0.04), V(0.18, 0.65, -0.04), V(-0.08, 1.37, 0.04),
    V(-0.29, 2.19, 0.10), V(0.04, 2.99, -0.04), V(0.24, 3.77, -0.18),
    V(0.06, 4.53, -0.24), V(0.32, 5.50, -0.22), V(0.11, 5.94, -0.31),
  ], 0.39, 0.027, bark, true);

  for (let i = 0; i < 8; i++) {
    const angle = i / 8 * TAU + between(-0.12, 0.12);
    const direction = V(Math.cos(angle), 0, Math.sin(angle));
    const opening = trunkPath.getPoint(between(0.065, 0.17));
    const reach = between(0.80, 1.27);
    const root = makeBranch([opening, direction.clone().multiplyScalar(reach * 0.38).add(V(-0.11, 0.19, 0.04)), direction.clone().multiplyScalar(reach * 0.73).add(V(0, 0.065, 0)), direction.clone().multiplyScalar(reach).add(V(0.02, 0.023, -0.06))], between(0.065, 0.145), 0.013, i % 3 === 0 ? branchGold : bark, true, roots);
    makeBranch([root.getPoint(0.49), root.getPoint(0.72).add(V(0.07, -0.022, 0.08)), root.getPoint(0.95).add(V(0.12, -0.01, 0.12))], 0.026, 0.004, fineGold, false, roots);
  }

  const rootedGeometry = roots.children.map(({ geometry }) => {
    const positions = geometry.getAttribute('position').setUsage(T.DynamicDrawUsage);
    const rest = positions.array.slice();
    const swayWeight = Float32Array.from({ length: positions.count }, (_, index) => T.MathUtils.smoothstep(rest[index * 3 + 1], 0.04, 0.31));
    return { positions, rest, swayWeight };
  });
  const rootMotion = new T.Matrix4();
  const restPoint = V(0, 0, 0);
  const bentPoint = V(0, 0, 0);
  function bendRoots() {
    // The upper roots follow the trunk while their tips stay planted on the base.
    trunk.updateMatrix();
    rootMotion.copy(trunk.matrix);
    rootMotion.elements[13] -= roots.position.y;
    for (const { positions, rest, swayWeight } of rootedGeometry) {
      for (let i = 0; i < positions.count; i++) {
        restPoint.fromArray(rest, i * 3);
        bentPoint.copy(restPoint).applyMatrix4(rootMotion).lerp(restPoint, 1 - swayWeight[i]);
        positions.setXYZ(i, bentPoint.x, bentPoint.y, bentPoint.z);
      }
      positions.needsUpdate = true;
    }
  }

  const leafPoses = [];
  function foliage(path, amount, size, from = 0.30) {
    for (let i = 0; i < amount; i++) {
      const t = between(from, 1.08);
      const end = Math.min(t, 1);
      const point = path.getPoint(end);
      const tangent = path.getTangent(end);
      const tilt = -Math.atan2(tangent.x, Math.max(0.24, tangent.y));
      point.addScaledVector(tangent, Math.max(t - 1, 0));
      point.add(V(between(-0.19, 0.19), between(-0.13, 0.18), between(-0.24, 0.24)));
      leafPoses.push({ point, tilt: tilt + between(-1.06, 1.06), pitch: between(-0.94, 0.85), yaw: between(-1.05, 1.05), size: size * between(0.61, 1.18) });
    }
  }

  const majorBranches = [
    { t: 0.32, r: 0.177, points: [[-0.78, 2.04, 0.28], [-1.52, 2.47, 0.34], [-2.43, 2.83, 0.36], [-2.95, 3.40, 0.19]] },
    { t: 0.39, r: 0.165, points: [[0.52, 2.37, 0.14], [1.33, 2.75, 0.31], [2.15, 2.90, 0.54], [2.86, 3.53, 0.42]] },
    { t: 0.51, r: 0.121, points: [[-0.85, 3.37, -0.37], [-1.72, 3.68, -0.41], [-2.31, 4.05, -0.52], [-2.72, 4.63, -0.54]] },
    { t: 0.57, r: 0.122, points: [[0.91, 3.61, -0.43], [1.56, 3.89, -0.65], [2.12, 4.33, -0.69], [2.72, 4.74, -0.73]] },
    { t: 0.66, r: 0.097, points: [[-0.35, 4.31, -0.39], [-0.85, 4.68, -0.47], [-1.32, 5.15, -0.49], [-1.57, 5.63, -0.44]] },
    { t: 0.75, r: 0.090, points: [[0.62, 4.70, -0.34], [1.11, 5.03, -0.32], [1.40, 5.45, -0.20], [1.66, 5.68, -0.19]] },
    { t: 0.48, r: 0.115, points: [[0.34, 3.11, 0.75], [0.43, 3.49, 1.14], [0.06, 3.96, 1.35], [-0.40, 4.45, 1.47]] },
    { t: 0.52, r: 0.104, points: [[-0.23, 3.39, -0.85], [-0.61, 3.76, -1.23], [-1.21, 4.20, -1.48], [-1.58, 4.65, -1.60]] },
    { t: 0.63, r: 0.089, points: [[0.64, 4.08, -0.96], [0.93, 4.32, -1.40], [1.27, 4.70, -1.59], [1.64, 5.05, -1.72]] },
    { t: 0.36, r: 0.111, points: [[0.04, 2.18, 0.72], [0.37, 2.51, 1.03], [1.02, 2.87, 1.19], [1.48, 3.35, 1.45]] },
    { t: 0.44, r: 0.095, points: [[-0.76, 2.83, 0.48], [-1.08, 3.08, 0.77], [-1.49, 3.51, 1.12], [-1.82, 3.96, 1.20]] },
    { t: 0.82, r: 0.070, points: [[0.35, 5.26, 0.28], [0.71, 5.45, 0.65], [0.97, 5.71, 0.74], [1.02, 5.96, 0.78]] },
  ];
  const supports = [trunkPath];
  for (const { t, r, points } of majorBranches) {
    const path = makeBranch([trunkPath.getPoint(t), ...points.map(([x, y, z]) => V(x, y, z))], r, 0.012, branchGold, true);
    supports.push(path);
    foliage(path, 9, 0.46);
    for (let i = 0; i < 5; i++) {
      const at = 0.36 + i * 0.133;
      const start = path.getPoint(at);
      const tangent = path.getTangent(at);
      const side = i % 2 ? -1 : 1;
      const reach = between(0.44, 0.82);
      const delta = V(tangent.x * 0.50 + between(-0.19, 0.19), between(0.25, 0.94), tangent.z * 0.42 + side * between(0.36, 0.70)).normalize().multiplyScalar(reach);
      const twig = makeBranch([start, start.clone().addScaledVector(delta, 0.38).add(V(0, 0.04, 0)), start.clone().add(delta)], between(0.018, 0.035), 0.004, fineGold);
      supports.push(twig);
      foliage(twig, i % 2 ? 7 : 6, between(0.39, 0.58));
    }
  }
  foliage(trunkPath, 7, 0.48, 0.76);

  const leafShape = new T.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(-0.09, 0.20, -0.55, 0.32, -0.46, 0.66);
  leafShape.bezierCurveTo(-0.425, 0.86, -0.17, 1.005, -0.07, 0.88);
  leafShape.bezierCurveTo(-0.03, 0.84, -0.014, 0.81, 0, 0.79);
  leafShape.bezierCurveTo(0.08, 0.96, 0.25, 0.93, 0.40, 0.79);
  leafShape.bezierCurveTo(0.62, 0.60, 0.40, 0.34, 0.22, 0.23);
  leafShape.bezierCurveTo(0.09, 0.14, 0.04, 0.08, 0, 0);
  const outline = leafShape.getPoints(6).slice(0, -1);
  const leafCenter = new T.Vector2(0, 0.53);
  function leafSurface(x, y) {
    return 0.16 * Math.sin(y * 2.9) - 0.33 * x * x + 0.017 * Math.sin(x * 27 + y * 3) * y;
  }
  const leafVertices = [leafCenter.x, leafCenter.y, leafSurface(leafCenter.x, leafCenter.y)];
  const leafIndices = [];
  const pointsPerRing = outline.length;
  for (const radius of [0.33, 0.67, 1]) {
    for (const end of outline) {
      const point = leafCenter.clone().lerp(end, radius);
      leafVertices.push(point.x, point.y, leafSurface(point.x, point.y));
    }
  }
  for (let i = 0; i < pointsPerRing; i++) {
    const next = (i + 1) % pointsPerRing;
    leafIndices.push(0, next + 1, i + 1);
    for (let ring = 0; ring < 2; ring++) {
      const inner = 1 + ring * pointsPerRing;
      const outer = inner + pointsPerRing;
      leafIndices.push(inner + i, inner + next, outer + i, inner + next, outer + next, outer + i);
    }
  }
  const leafGeometry = new T.BufferGeometry();
  leafGeometry.setAttribute('position', new T.Float32BufferAttribute(leafVertices, 3));
  const leafUVs = [];
  for (let i = 0; i < leafVertices.length; i += 3) leafUVs.push(leafVertices[i] + 0.5, leafVertices[i + 1]);
  leafGeometry.setAttribute('uv', new T.Float32BufferAttribute(leafUVs, 2));
  leafGeometry.setIndex(leafIndices);
  leafGeometry.computeVertexNormals();

  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = leafCanvas.height = 128;
  const leafInk = leafCanvas.getContext('2d');
  leafInk.fillStyle = '#fff';
  leafInk.fillRect(0, 0, 128, 128);
  leafInk.strokeStyle = 'rgba(122, 77, 27, .32)';
  leafInk.lineWidth = 1.25;
  for (const [tipX, tipY] of [[-0.33, 0.68], [-0.18, 0.80], [0.10, 0.79], [0.31, 0.70]]) {
    leafInk.beginPath();
    leafInk.moveTo(64, 128 * 0.93);
    for (let segment = 1; segment <= 8; segment++) {
      const t = segment / 8;
      leafInk.lineTo(128 * (0.5 + tipX * t ** 1.17), 128 * (0.93 - (tipY - 0.07) * t));
    }
    leafInk.stroke();
  }
  const leafMap = new T.CanvasTexture(leafCanvas);
  leafMap.colorSpace = T.SRGBColorSpace;
  const foliageMaterial = gold(0xffffff, 0.31, 0.83);
  foliageMaterial.side = T.DoubleSide;
  foliageMaterial.map = leafMap;
  const leaves = new T.InstancedMesh(leafGeometry, foliageMaterial, leafPoses.length);
  leaves.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const colors = [0xf6b735, 0xffcc52, 0xd89322, 0xf3ac27, 0xffd36b, 0xeaa332];
  leafPoses.forEach((leaf, index) => {
    leaf.delay = 0.03 + Math.abs(leaf.point.x) * 0.042 + (1 - Math.min(leaf.point.y / 6.4, 1)) * 0.08;
    leaves.setColorAt(index, new T.Color(colors[Math.floor(random() * colors.length)]));
  });

  function flutterLeaves(progress, gentle) {
    leafPoses.forEach(({ point, tilt, pitch, yaw, size, delay }, index) => {
      const local = T.MathUtils.clamp((progress - delay) / (1 - delay), 0, 1);
      const strength = Math.sin(Math.PI * local) ** 0.72 * (1 - local * 0.48) * (gentle ? 0.87 : 1);
      const phase = local * TAU * (gentle ? 1.85 : 3.1) + index % 7 * 0.27;
      const flutter = Math.sin(phase) * strength;
      const fan = Math.cos(phase * 0.72 - point.z * 0.4) * strength;
      pose.position.copy(point);
      pose.rotation.set(pitch + flutter * 1.05, yaw + fan * 0.91, tilt + flutter * 0.50);
      pose.scale.setScalar(size);
      pose.updateMatrix();
      leaves.setMatrixAt(index, pose.matrix);
    });
    leaves.instanceMatrix.needsUpdate = true;
  }
  flutterLeaves(0, false);
  trunk.add(leaves);

  const vesselVertices = [];
  const vesselIndices = [];
  const lip = [];
  const sections = 56;
  const profile = [[0, 0.025, 0], [.49, .026, 0], [.69, .054, .016], [.91, .123, .060], [1, .208, .126], [.985, .238, .147], [.922, .223, .132], [.82, .164, .091], [.62, .103, .044], [.2, .081, 0], [0, .075, 0]];
  function boatPoint(angle, radius, height, wing) {
    const u = Math.cos(angle);
    const v = Math.sin(angle);
    return V(Math.sign(u) * Math.abs(u) ** 0.86 * radius * 0.55, height + Math.abs(u) ** 4 * wing, Math.sign(v) * Math.abs(v) ** 0.72 * radius * 0.28);
  }
  profile.forEach(([radius, height, wing], row) => {
    for (let i = 0; i < sections; i++) {
      const point = boatPoint(i / sections * TAU, radius, height, wing);
      vesselVertices.push(point.x, point.y, point.z);
      if (row === 5) lip.push(point);
      if (row === 0) continue;
      const next = (i + 1) % sections;
      const previous = (row - 1) * sections;
      const current = row * sections;
      vesselIndices.push(previous + i, current + i, previous + next, previous + next, current + i, current + next);
    }
  });
  const vesselGeometry = new T.BufferGeometry();
  vesselGeometry.setAttribute('position', new T.Float32BufferAttribute(vesselVertices, 3));
  vesselGeometry.setIndex(vesselIndices);
  vesselGeometry.computeVertexNormals();
  const lipGeometry = new T.TubeGeometry(new T.CatmullRomCurve3(lip, true), 72, 0.013, 6, true);
  const dome = new T.SphereGeometry(1, 30, 18);
  dome.scale(0.253, 0.181, 0.221);
  dome.translate(0, 0.143, 0);
  function makeIngot() {
    const ornament = new T.Group();
    ornament.add(new T.Mesh(vesselGeometry, ingotGold), new T.Mesh(lipGeometry, brightGold), new T.Mesh(dome, ingotGold));
    return ornament;
  }

  const pendentPositions = [
    [-2.54, 2.75, .55, .71], [-1.44, 2.56, .73, .75], [1.55, 2.84, 1.16, .69], [2.47, 3.05, .59, .75],
    [-2.35, 4.00, -.21, .65], [-1.49, 3.58, 1.06, .70], [-.40, 4.03, 1.54, .74], [.74, 3.46, 1.15, .74],
    [1.82, 3.94, -.34, .70], [2.21, 4.50, -.64, .63], [-1.04, 4.70, -.27, .67], [.78, 5.24, .21, .64],
    [-.22, 5.48, -.20, .55], [1.31, 5.04, -.53, .60], [.42, 2.54, .92, .59],
  ];
  const anchorPoints = supports.flatMap((path) => path.getSpacedPoints(14));
  const pendants = pendentPositions.map(([x, y, z, size], index) => {
    const joint = new T.Group();
    joint.position.set(x, y, z);
    let anchor;
    let best = Infinity;
    for (const point of anchorPoints) {
      const distance = point.distanceToSquared(joint.position) + Math.max(y - point.y, 0) * 0.23;
      if (distance < best) {
        anchor = point;
        best = distance;
      }
    }
    if (anchor.distanceToSquared(joint.position) > 0.003) {
      const bend = anchor.clone().lerp(joint.position, 0.61).add(V(0, 0.039, 0));
      makeBranch([anchor, bend, joint.position], 0.026, 0.008, fineGold);
    }
    const length = between(0.26, 0.43);
    const thread = new T.Mesh(new T.CylinderGeometry(0.010, 0.010, length, 6), bark);
    thread.position.y = -length * 0.5;
    const bead = new T.Mesh(new T.SphereGeometry(0.040, 12, 8), brightGold);
    bead.position.y = -length + 0.01;
    const ingot = makeIngot();
    ingot.position.y = -length - 0.238 * size;
    ingot.scale.setScalar(size);
    ingot.rotation.set(between(0.02, 0.16), between(-0.36, 0.36), between(-0.14, 0.14));
    joint.add(thread, bead, ingot);
    trunk.add(joint);
    return { joint, ingot, index };
  });

  const fallen = new Set();
  const releaseDelay = shakeDuration / 1000;
  const gravity = 15.5;
  const lift = 0.26;
  const firstBounce = 0.29;
  const secondBounce = 0.17;
  const settleTime = 0.17;
  const tumble = new T.Euler(0, 0, 0, 'YXZ');
  const spin = new T.Quaternion();
  const shakeTilt = new T.Euler(0, 0, 0, 'YXZ');
  const oppositeHeading = new T.Quaternion();
  let shakeStart = -100;
  let rotation = -0.045;
  let renderedRotation = rotation;
  let dirty = true;
  let stillShaking = false;
  let width, height;
  function resize() {
    width = viewport.clientWidth;
    height = viewport.clientHeight;
    if (!width || !height) return;
    const aspect = width / height;
    const vertical = Math.max(7.95, 8.60 / aspect);
    camera.top = vertical / 2;
    camera.bottom = -camera.top;
    camera.right = camera.top * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    dirty = true;
  }
  new ResizeObserver(resize).observe(viewport);
  resize();

  function project(position) {
    const point = position.clone().project(camera);
    return { x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2, scale: height / (camera.top - camera.bottom) };
  }

  function drop(slot) {
    const available = pendants.filter(({ ingot }) => ingot.visible);
    const pendant = available[Math.floor(random() * available.length)];
    const mesh = makeIngot();
    const target = V([-0.1, -1.19, 1.02, -2.20, 2.11][slot], 0.005, [2.58, 2.29, 2.23, 1.76, 1.72][slot]);
    const floorRotation = new T.Quaternion().setFromEuler(new T.Euler(0, [0.08, -0.17, 0.18, 0.02, -0.12][slot], 0));
    mesh.visible = false;
    scene.add(mesh);
    const item = { mesh, target, pendant, floorRotation, time: performance.now() / 1000, done: false };
    fallen.add(item);
    shakeStart = item.time;
    return item;
  }

  function release(item) {
    const { pendant, mesh, target } = item;
    item.start = pendant.ingot.getWorldPosition(V(0, 0, 0));
    item.initialRotation = pendant.ingot.getWorldQuaternion(new T.Quaternion());
    item.airTime = (lift + Math.sqrt(lift ** 2 + 2 * gravity * Math.max(0, item.start.y - target.y))) / gravity;
    item.side = Math.sign(item.start.x - target.x) || 1;
    mesh.scale.copy(pendant.ingot.scale);
    mesh.visible = true;
    pendant.ingot.visible = false;
    item.released = true;
    onEffect('release', project(item.start));
  }

  function advanceDrop(item, now, gentle) {
    const age = now - item.time;
    if (age < releaseDelay) return;
    if (!item.start) release(item);
    const { mesh, start, target, initialRotation, floorRotation, airTime, side } = item;
    const flight = age - releaseDelay;
    const grounded = flight - airTime;
    const duration = gentle ? 0 : firstBounce + secondBounce + settleTime;
    if (grounded >= duration) {
      mesh.position.copy(target);
      mesh.quaternion.copy(floorRotation);
      item.done = true;
      return;
    }

    const progress = T.MathUtils.clamp(flight / airTime, 0, 1);
    const slide = 1 - (1 - T.MathUtils.clamp(grounded / (firstBounce + secondBounce), 0, 1)) ** 2;
    mesh.position.lerpVectors(start, target, gentle ? progress : progress * 0.94 + slide * 0.06);
    if (grounded < 0) {
      mesh.position.y = start.y + lift * flight - 0.5 * gravity * flight ** 2;
      mesh.quaternion.slerpQuaternions(initialRotation, floorRotation, progress);
      if (!gentle) {
        const arc = Math.sin(Math.PI * progress);
        mesh.position.x += side * arc * 0.17;
        tumble.set(side * TAU * progress, side * 0.45 * arc, -side * 0.34 * arc, 'YXZ');
        mesh.quaternion.multiply(spin.setFromEuler(tumble));
      }
      return;
    }

    if (!item.landed) {
      item.landed = true;
      onEffect('landing', project(V(mesh.position.x, target.y, mesh.position.z)));
    }
    const p1 = Math.min(grounded / firstBounce, 1);
    const p2 = T.MathUtils.clamp((grounded - firstBounce) / secondBounce, 0, 1);
    const wobble = Math.sin(grounded * 35) * Math.max(1 - grounded / duration, 0) ** 2;
    mesh.position.y = target.y + 0.23 * 4 * p1 * (1 - p1) + 0.064 * 4 * p2 * (1 - p2);
    tumble.set(wobble * 0.28, 0, -side * wobble * 0.19, 'YXZ');
    mesh.quaternion.copy(floorRotation).multiply(spin.setFromEuler(tumble));
  }

  function checkTree(x, y) {
    const bounds = viewport.getBoundingClientRect();
    const point = { x: x - bounds.left, y: y - bounds.top };
    const crownTop = project(V(0, 7.03, 0)).y;
    const base = project(V(0, 0, 1.4)).y;
    const halfWidth = point.y > project(V(0, 1.75, 0)).y ? 1.65 : 3.60;
    const left = project(V(-halfWidth, 3.8, 0)).x;
    const right = project(V(halfWidth, 3.8, 0)).x;
    return point.y >= crownTop && point.y <= base && point.x >= left && point.x <= right;
  }

  renderer.setAnimationLoop((timestamp) => {
    const now = timestamp / 1000;
    const sinceShake = now - shakeStart;
    const gentle = reducedMotion.matches;
    const shakeProgress = T.MathUtils.clamp(sinceShake / releaseDelay, 0, 1);
    const shaking = shakeProgress < 1;
    const turning = Math.abs(rotation - renderedRotation) > 0.0005;
    const dropping = Array.from(fallen).some((item) => !item.done);
    if (!dirty && !shaking && !stillShaking && !turning && !dropping) return;
    const updateShakePose = shaking || stillShaking;
    dirty = false;
    stillShaking = shaking;
    renderedRotation += (rotation - renderedRotation) * (gentle ? 1 : 0.19);
    tree.rotation.y = renderedRotation;
    const phase = shakeProgress * TAU * (gentle ? 1 : 2.5);
    const envelope = Math.sin(shakeProgress * Math.PI);
    const strength = shaking ? (gentle ? envelope ** 0.75 : (1 - shakeProgress) ** 0.85) : 0;
    const pull = Math.sin(phase) * strength;
    const pendantSway = strength * envelope * (gentle ? 0.55 : 1);
    const twist = Math.sin(phase - 0.55) * pendantSway;
    oppositeHeading.copy(tree.quaternion).invert();
    trunk.position.set(0.10 * pull, roots.position.y, 0.035 * twist).applyQuaternion(oppositeHeading);
    shakeTilt.set(0.025 * twist, 0.066 * twist, -0.043 * pull);
    trunk.quaternion.setFromEuler(shakeTilt).premultiply(oppositeHeading).multiply(tree.quaternion);
    if (updateShakePose) {
      bendRoots();
      flutterLeaves(shakeProgress, gentle);
    }
    for (const { joint, index } of pendants) {
      joint.rotation.z = -Math.sin(phase - 0.74 - index * 0.08) * pendantSway * 0.48;
      joint.rotation.x = Math.cos(phase - 0.74 - index * 0.08) * pendantSway * 0.20;
    }

    for (const item of fallen) {
      if (!item.done) advanceDrop(item, now, gentle);
    }

    onFrame();
    renderer.render(scene, camera);
  });

  return {
    drop,
    checkTree,
    rotate(distance) { rotation += distance * 0.009; },
    getPickup(item) { return project(item.target.clone().add(V(0, 0.17, 0.02))); },
    collect(item) {
      scene.remove(item.mesh);
      item.pendant.ingot.visible = true;
      fallen.delete(item);
      dirty = true;
    },
  };
}
