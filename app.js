/* 圣诞树 3D —— Three.js 单页场景 */
(function () {
  'use strict';

  window.onerror = function (m, src, ln, col) {
    var d = document.createElement('pre');
    d.id = 'jserr';
    d.style.cssText = 'position:fixed;z-index:99;color:#f66;font-size:14px;left:8px;top:8px;background:#000;padding:8px;white-space:pre-wrap;max-width:90vw';
    d.textContent = 'ERR: ' + m + ' @' + ln + ':' + col;
    document.body.appendChild(d);
  };

  var qs = new URLSearchParams(location.search);
  var SHOT = qs.has('shot');
  // 资源走 jsDelivr（镜像本仓库），源码/HTML 留在 GitHub Pages
  var CDN_BASE = 'https://cdn.jsdelivr.net/gh/Blea-Ya/wyxxxxx@main/';

  var CFG = { H: 10.0, R: 2.20 };
  var R = CFG.R, H = CFG.H, BASE_Y = 0.42;
  var R_LIGHT = 2.55;

  function cv(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* ---------------------------------------------------------- 纹理 */
  // 一根冷杉枝条：主枝 + 两侧密排针叶，比例约 4.2:1
  function frondTexture() {
    var Wd = 512, Hd = 122, c = cv(Wd, Hd), g = c.getContext('2d');
    g.clearRect(0, 0, Wd, Hd);
    g.lineCap = 'round';

    var grd = g.createLinearGradient(0, 0, Wd, 0);
    grd.addColorStop(0, 'rgba(58,44,30,0.95)');
    grd.addColorStop(0.35, 'rgba(52,58,40,0.95)');
    grd.addColorStop(1, 'rgba(44,60,40,0.9)');
    g.strokeStyle = grd;
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(4, Hd / 2);
    g.quadraticCurveTo(Wd * 0.55, Hd / 2 - 5, Wd - 10, Hd / 2 - 3);
    g.stroke();

    // 稀疏扇形针叶：留出空隙，缩到屏幕上才不会糊成一块板
    var n = 74;
    for (var i = 0; i < n; i++) {
      var t = i / (n - 1);
      var x = 12 + t * (Wd - 46);
      var baseY = Hd / 2 - 4 + t * 3;
      var spread = 34 + 34 * Math.sin(t * Math.PI * 0.9);
      var ang = (Math.random() - 0.5) * spread;          // 扇形张角
      var side = (i % 2 === 0) ? -1 : 1;
      var len = (26 + 34 * Math.sin(t * Math.PI * 0.95)) * (0.8 + Math.random() * 0.45);
      var rad = (ang - 90 * side) * Math.PI / 180;
      var ex = x + Math.cos(rad) * len;
      var ey = baseY + Math.sin(rad) * len;
      var sh = 0.5 + 0.6 * t + Math.random() * 0.15;
      g.strokeStyle = 'rgba(' + Math.round(32 * sh) + ',' + Math.round(74 * sh) + ',' +
        Math.round(44 * sh) + ',0.9)';
      g.lineWidth = 1.5 + Math.random() * 1.4;
      g.beginPath();
      g.moveTo(x, baseY);
      g.quadraticCurveTo(x + (ex - x) * 0.35, baseY + (ey - baseY) * 0.75, ex, ey);
      g.stroke();
    }

    g.strokeStyle = 'rgba(96,132,78,0.92)';
    for (var k = 0; k < 9; k++) {
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(Wd - 34 + k * 3, Hd / 2 - 3);
      g.lineTo(Wd - 8 + k, Hd / 2 + (k - 4) * 7);
      g.stroke();
    }

    var out = cv(Wd, Hd), og = out.getContext('2d');
    og.filter = 'blur(0.35px)';
    og.drawImage(c, 0, 0);
    var tex = new THREE.CanvasTexture(out);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  function glowTexture(inner) {
    var S = 128, c = cv(S, S), g = c.getContext('2d');
    var grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(inner || 0.18, 'rgba(255,255,255,0.85)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.20)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function envTexture() {
    var W = 512, Hh = 256, c = cv(W, Hh), g = c.getContext('2d');
    var grd = g.createLinearGradient(0, 0, 0, Hh);
    grd.addColorStop(0, '#04060a');
    grd.addColorStop(0.52, '#0a1018');
    grd.addColorStop(0.66, '#181a1c');
    grd.addColorStop(1, '#05070b');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, Hh);

    var warm = g.createRadialGradient(W * 0.5, Hh * 0.62, 4, W * 0.5, Hh * 0.62, W * 0.34);
    warm.addColorStop(0, 'rgba(255,196,120,0.95)');
    warm.addColorStop(0.35, 'rgba(255,160,80,0.32)');
    warm.addColorStop(1, 'rgba(255,150,80,0)');
    g.fillStyle = warm;
    g.fillRect(0, 0, W, Hh);

    var cool = g.createRadialGradient(W * 0.18, Hh * 0.2, 2, W * 0.18, Hh * 0.2, W * 0.2);
    cool.addColorStop(0, 'rgba(120,160,255,0.5)');
    cool.addColorStop(1, 'rgba(120,160,255,0)');
    g.fillStyle = cool;
    g.fillRect(0, 0, W, Hh);

    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  /* ---------------------------------------------------------- 渲染器 */
  var renderer = new THREE.WebGLRenderer({
    antialias: true, alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  document.getElementById('app').appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x05070c, 0.022);

  var camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
  var DIST0 = 17.4;
  var camDist = DIST0;
  camera.position.set(0, 5.25, camDist);
  camera.lookAt(0, 5.0, 0);

  var pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  var envMap = pmrem.fromEquirectangular(envTexture()).texture;
  scene.environment = envMap;

  /* ---------------------------------------------------------- 天空 */
  (function sky() {
    var mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        cTop: { value: new THREE.Color(0x03050a) },
        cMid: { value: new THREE.Color(0x101a2c) },
        cBot: { value: new THREE.Color(0x070a10) }
      },
      vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: [
        'uniform vec3 cTop;uniform vec3 cMid;uniform vec3 cBot;varying vec3 vP;',
        'void main(){',
        '  float h = clamp(vP.y/40.0,-1.0,1.0);',
        '  vec3 col = mix(cBot,cMid,smoothstep(-0.35,0.08,h));',
        '  col = mix(col,cTop,smoothstep(0.05,0.85,h));',
        '  gl_FragColor = vec4(col,1.0);',
        '}'
      ].join('\n')
    });
    var m = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 16), mat);
    m.frustumCulled = false;
    scene.add(m);
  })();

  /* ---------------------------------------------------------- 灯光 */
  scene.add(new THREE.HemisphereLight(0x8fa6c8, 0x0a0f16, 1.25));

  var innerLight = new THREE.PointLight(0xffb066, 1.1, 14, 1.6);
  innerLight.position.set(0, 4.6, 0);
  scene.add(innerLight);

  var lowLight = new THREE.PointLight(0xffa04a, 0.6, 8, 1.8);
  lowLight.position.set(0.6, 1.6, 1.6);
  scene.add(lowLight);

  var key = new THREE.DirectionalLight(0x9dbdff, 0.7);
  key.position.set(-7, 10, 6);
  scene.add(key);

  var rim = new THREE.DirectionalLight(0xffd9a0, 0.5);
  rim.position.set(5, 6, -8);
  scene.add(rim);

  /* ---------------------------------------------------------- 树 */
  var treeRoot = new THREE.Group();
  scene.add(treeRoot);

  var frondTex = frondTexture();

  /* ---------------------------------------------------------- 模型 */
  var pickables = [];
  var giftMeshes = [];
  var modelReady = false;
  var modelRoot = new THREE.Group();
  treeRoot.add(modelRoot);

  var modelLoaded = false;

  function onModelLoaded(gltf) {
      var root = gltf.scene;
      root.updateMatrixWorld(true);
      var box = new THREE.Box3().setFromObject(root);
      var size = box.getSize(new THREE.Vector3());
      var s = H / size.y;
      root.scale.setScalar(s);
      root.updateMatrixWorld(true);
      box.setFromObject(root);
      root.position.x -= (box.min.x + box.max.x) / 2;
      root.position.z -= (box.min.z + box.max.z) / 2;
      root.position.y -= box.min.y;

      root.traverse(function (o) {
        if (!o.isMesh) return;
        var mats = Array.isArray(o.material) ? o.material : [o.material];
        var isGift = false;
        mats.forEach(function (m) {
          if (!m) return;
          if (m.map) m.map.encoding = THREE.sRGBEncoding;
          m.side = THREE.DoubleSide;
          var n = (m.name || '').toLowerCase();
          if (n.indexOf('gifts') === 0) isGift = true;
          if (n === 'lametta') {                 // 银色金属丝 -> 香槟金
            m.color.setHex(0xd8bd80);
            m.metalness = 0.9; m.roughness = 0.3;
          } else if (n === 'marbles') {          // 黑球 -> 红金
            m.color.setHex(0x7d1416);
            m.metalness = 0.3; m.roughness = 0.38;
            m.emissive = new THREE.Color(0x000000);
            m.emissiveIntensity = 0.0;
          } else if (n === 'top_star') {         // 模型自带的星太小，用我们的
            o.visible = false;
          } else if (n.indexOf('needl') === 0 || n === 'branch' || n === 'material_0') {
            m.color.setHex(0xd7e0cf);
            m.emissive = new THREE.Color(0x070f06);
            m.emissiveIntensity = 0.2;
          }
        });
        pickables.push(o);
        if (isGift) giftMeshes.push(o);
      });

      modelRoot.position.y = 0.16;
      modelRoot.add(root);
      modelReady = true;
      hideLoading();
  }

  function loadModel(base, isRetry) {
    if (modelLoaded) return;
    var loader = new THREE.GLTFLoader();
    if (THREE.DRACOLoader) {
      var draco = new THREE.DRACOLoader();
      draco.setDecoderPath(base + 'lib/draco/');
      loader.setDRACOLoader(draco);
    }
    loader.load(base + 'assets/xmas_tree.glb', function (gltf) {
      modelLoaded = true;
      onModelLoaded(gltf);
    }, function (ev) {
      if (ev && ev.total) {
        var pct = Math.min(99, Math.round(ev.loaded / ev.total * 100));
        setLoading(pct);
      }
    }, function (err) {
      console.error('GLB load failed from ' + (base || 'local'), err);
      if (!isRetry) {
        setLoadingText('主线路失败，切换备用线路…');
        loadModel('', true);
      } else {
        setLoadingText('模型加载失败，检查网络后刷新');
      }
    });
  }

  loadModel(CDN_BASE, false);
  /* ---------------------------------------------------------- 加载提示 */
  var loadEl = document.getElementById('loading');
  var loadText = document.getElementById('loadingText');
  var loadBar = document.getElementById('loadingBar');

  function setLoading(pct) {
    if (!loadEl) return;
    loadText.textContent = '正在加载 ' + pct + '%';
    loadBar.style.width = pct + '%';
  }
  function setLoadingText(t) {
    if (!loadEl) return;
    loadText.textContent = t;
  }
  function hideLoading() {
    if (!loadEl) return;
    loadEl.classList.add('gone');
    setTimeout(function () { loadEl.style.display = 'none'; }, 700);
  }
  if (SHOT && loadEl) { loadEl.style.display = 'none'; }
  /* ---------------------------------------------------------- 交互 */
  var ptrs = new Map();
  var yaw = 0, yawVel = 0, pitch = 0;
  var dragging = false, lastX = 0, lastY = 0;
  var downX = 0, downY = 0, downT = 0, moved = 0;
  var pinchStart = 0, distStart = DIST0;
  var userTouched = false;
  var el = renderer.domElement;
  var lastPointer = { x: 0, y: 0 };

  var raycaster2 = new THREE.Raycaster();
  var ndc2 = new THREE.Vector2();
  var grabbed = null;
  var grabPlane = new THREE.Plane();
  var tmpV3 = new THREE.Vector3();

  function pointerNDC(e, out) {
    out.x = (e.clientX / window.innerWidth) * 2 - 1;
    out.y = -(e.clientY / window.innerHeight) * 2 + 1;
  }

  /* 地上散一批彩球（固定位置），可以拖到树上 */
  var groundBaubles = [];
  (function scatterBaubles() {
    var palette = [0xa8262a, 0xd8a33c, 0xb8221f, 0xe8cf9a, 0xc0392b];
    var geo = new THREE.SphereGeometry(1, 22, 16);
    for (var i = 0; i < 14; i++) {
      // 只在树前方铺开，保证都在画面里
      var a = -1.15 + (i / 13) * 2.3 + (i % 2 ? 0.07 : -0.07);
      var rad = 2.95 + (i % 3) * 0.42;
      var sc = 0.125 + (i % 4) * 0.012;
      var mat = new THREE.MeshStandardMaterial({
        color: palette[i % palette.length],
        metalness: 0.35, roughness: 0.28,
        envMap: envMap, envMapIntensity: 1.3
      });
      var m = new THREE.Mesh(geo, mat);
      m.position.set(Math.sin(a) * rad, sc, Math.cos(a) * rad);
      m.scale.setScalar(sc);

      // 接地阴影
      var sh = new THREE.Mesh(
        new THREE.PlaneGeometry(sc * 3.2, sc * 3.2),
        new THREE.MeshBasicMaterial({
          map: glowTexture(0.0), color: 0x000000, transparent: true,
          depthWrite: false, opacity: 0.55
        })
      );
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(m.position.x, 0.012, m.position.z);
      scene.add(sh);
      m.userData.shadow = sh;

      m.userData.home = m.position.clone();
      m.userData.sc = sc;
      scene.add(m);
      groundBaubles.push(m);
    }
  })();

  function tryGrab(e) {
    pointerNDC(e, ndc2);
    raycaster2.setFromCamera(ndc2, camera);
    var hits = raycaster2.intersectObjects(groundBaubles, false);
    if (!hits.length) return false;
    grabbed = hits[0].object;
    var n = camera.getWorldDirection(tmpV3).negate();
    grabPlane.setFromNormalAndCoplanarPoint(n, grabbed.position);
    grabbed.scale.setScalar(grabbed.userData.sc * 1.4);
    return true;
  }

  function moveGrab(e) {
    pointerNDC(e, ndc2);
    raycaster2.setFromCamera(ndc2, camera);
    var p = new THREE.Vector3();
    if (raycaster2.ray.intersectPlane(grabPlane, p)) {
      p.y = Math.max(grabbed.userData.sc * 0.9, p.y);
      grabbed.position.copy(p);
    }
  }

  function releaseGrab() {
    if (!grabbed) return;
    var obj = grabbed;
    grabbed = null;
    obj.scale.setScalar(obj.userData.sc);

    pointerNDC({ clientX: lastPointer.x, clientY: lastPointer.y }, ndc2);
    raycaster2.setFromCamera(ndc2, camera);
    var hit = raycaster2.intersectObjects(pickables, false);
    if (hit.length) {
      var p = treeRoot.worldToLocal(hit[0].point.clone());
      var dir = new THREE.Vector3(p.x, 0, p.z);
      if (dir.lengthSq() > 0.0001) dir.normalize();
      p.addScaledVector(dir, 0.05);
      scene.remove(obj);
      if (obj.userData.shadow) { scene.remove(obj.userData.shadow); obj.userData.shadow = null; }
      treeRoot.add(obj);
      obj.position.copy(p);
      obj.scale.set(0.001, 0.001, 0.001);
      extra.push({ obj: obj, t: 0, s: obj.userData.sc });
      chime(980, 0.18);
      vibrate(14);
      return;
    }
    obj.userData.returning = true;
  }

  el.addEventListener('pointerdown', function (e) {
    el.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastPointer.x = e.clientX; lastPointer.y = e.clientY;
    if (ptrs.size === 1) {
      moved = 0;
      downT = performance.now();
      lastX = e.clientX; lastY = e.clientY;
      downX = e.clientX; downY = e.clientY;
      if (tryGrab(e)) {
        dragging = false;
      } else {
        dragging = true;
        yawVel = 0;
      }
    } else if (ptrs.size === 2) {
      var a = Array.from(ptrs.values());
      pinchStart = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      distStart = camDist;
    }
    userTouched = true;
  });

  el.addEventListener('pointermove', function (e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastPointer.x = e.clientX; lastPointer.y = e.clientY;
    if (grabbed) { moveGrab(e); return; }
    if (ptrs.size >= 2) {
      var a = Array.from(ptrs.values());
      var d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      if (pinchStart > 0) camDist = clamp(distStart * (pinchStart / d), 8.5, 24);
      return;
    }
    if (!dragging) return;
    var dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    yaw += dx * 0.0072;
    yawVel = dx * 0.0072 * 0.85;
    pitch = clamp(pitch + dy * 0.0016, -0.12, 0.12);
  });

  function endPointer(e) {
    var had = ptrs.has(e.pointerId);
    ptrs.delete(e.pointerId);
    if (ptrs.size === 0) {
      dragging = false;
      pinchStart = 0;
      if (grabbed) { releaseGrab(); return; }
      if (had) {
        var dt = performance.now() - downT;
        if (moved < 14 && dt < 400) tap(e.clientX, e.clientY);
      }
    }
    if (ptrs.size < 2) pinchStart = 0;
  }
  el.addEventListener('pointerup', endPointer);
  el.addEventListener('pointercancel', function (e) {
    ptrs.delete(e.pointerId); dragging = false; pinchStart = 0;
    if (grabbed) { grabbed.userData.returning = true; grabbed.scale.setScalar(grabbed.userData.sc); grabbed = null; }
  });
  el.addEventListener('wheel', function (e) {
    e.preventDefault();
    camDist = clamp(camDist + e.deltaY * 0.012, 8.5, 24);
  }, { passive: false });
  /* ---------------------------------------------------------- 挂球 */
  var raycaster = new THREE.Raycaster();
  var ndc = new THREE.Vector2();
  var extra = [];
  var effects = [];
  var flashTex = glowTexture(0.0);

  function tap(cx, cy) {
    ndc.x = (cx / window.innerWidth) * 2 - 1;
    ndc.y = -(cy / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    var gift = raycaster.intersectObjects(giftMeshes, false);
    if (gift.length) {
      pulse(gift[0].point);
      popLid(gift[0].object.parent || gift[0].object);
      showPop();
      return;
    }
    var body = raycaster.intersectObjects(pickables, false);
    if (body.length) addOrnament(body[0].point);
  }

  /* 礼物盒盖：被点后弹飞、翻转、落地反弹、淡出 */
  var lids = [];


  var lidByGift = {};

  function popLid(gift) {
    var bb = new THREE.Box3().setFromObject(gift);
    var size = bb.getSize(new THREE.Vector3());
    var center = bb.getCenter(new THREE.Vector3());
    // 万一拿到的是整棵模型，直接放弃，别造出巨型盖子
    if (size.x > 2.4 || size.z > 2.4 || size.y > 2.4) return;
    if (size.x < 0.001 || size.y < 0.001) return;

    if (qs.has('lidtest')) { var _d = document.createElement('pre'); _d.id = 'lidsize'; _d.style.cssText = 'position:fixed;left:4px;top:4px;color:#0f0;font:12px monospace;z-index:99'; _d.textContent = 'gift size ' + size.x.toFixed(2) + ' x ' + size.y.toFixed(2) + ' x ' + size.z.toFixed(2); document.body.appendChild(_d); }

    // 同一个盒子再点时，先清掉上一块盖子，避免无限堆叠
    var prev = lidByGift[gift.uuid];
    if (prev) {
      for (var pi = lids.length - 1; pi >= 0; pi--) {
        if (lids[pi].mesh === prev) {
          scene.remove(prev);
          prev.geometry.dispose();
          prev.material.dispose();
          lids.splice(pi, 1);
        }
      }
    }

    // 传进来的可能是 Group，取第一个有材质的子网格
    var srcMesh = gift.isMesh ? gift : null;
    if (!srcMesh) {
      gift.traverse(function (c) { if (!srcMesh && c.isMesh && c.material) srcMesh = c; });
    }
    var baseMat = srcMesh ? (Array.isArray(srcMesh.material) ? srcMesh.material[0] : srcMesh.material) : null;
    if (!baseMat) baseMat = new THREE.MeshStandardMaterial({ color: 0xb01f26, metalness: 0.2, roughness: 0.6 });
    var mat = baseMat.clone();
    mat.side = THREE.DoubleSide;

    var hh = Math.max(0.05, size.y * 0.13);
    var geo = new THREE.BoxGeometry(size.x * 1.10, hh, size.z * 1.10);
    var lid = new THREE.Mesh(geo, mat);
    lid.position.set(center.x, bb.max.y + hh * 0.3, center.z);
    lidByGift[gift.uuid] = lid;
    scene.add(lid);

    var dir = new THREE.Vector3(lid.position.x, 0, lid.position.z);
    if (dir.lengthSq() > 0.001) dir.normalize(); else dir.set(0, 0, 1);
    var power = 3.0 + Math.random() * 1.4;

    lids.push({
      mesh: lid,
      v: new THREE.Vector3(
        dir.x * power * 0.55 + (Math.random() - 0.5) * 0.8,
        3.2 + Math.random() * 1.3,
        dir.z * power * 0.55 + (Math.random() - 0.5) * 0.8
      ),
      w: new THREE.Vector3(
        (Math.random() - 0.5) * 7,
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 7
      ),
      floor: hh * 0.5 + 0.02,
      bounces: 0, fade: 0, resting: false
    });


    if (lids.length > 8) {
      var old = lids.shift();
      scene.remove(old.mesh);
      old.mesh.geometry.dispose();
      old.mesh.material.dispose();
    }
  }
  var popEl = document.getElementById('pop');
  var popT = null;
  function showPop() {
    popEl.classList.add('show');
    clearTimeout(popT);
    popT = setTimeout(function () { popEl.classList.remove('show'); }, 1800);
  }
  function pulse(worldPos) {
    var p = treeRoot.worldToLocal(worldPos.clone());
    var s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flashTex, color: 0xffdca6, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9
    }));
    s.position.copy(p);
    s.scale.set(0.4, 0.4, 1);
    s.userData.life = 0;
    treeRoot.add(s);
    effects.push({ obj: s });
    chime(1320, 0.16);
    vibrate(12);
  }

  function addOrnament(worldPos) {
    var p = treeRoot.worldToLocal(worldPos.clone());
    var dir = new THREE.Vector3(p.x, 0, p.z).normalize();
    p.addScaledVector(dir, 0.06);

    var palette = [0xd8a33c, 0xc0392b, 0xe8cf9a, 0xb01f26, 0xf3d98b];
    var mat = new THREE.MeshStandardMaterial({
      color: palette[Math.floor(Math.random() * palette.length)],
      roughness: 0.2, metalness: 0.9, envMap: envMap, envMapIntensity: 1.4
    });
    var mesh = new THREE.Mesh(baubleGeo, mat);
    var sc = 0.052 + Math.random() * 0.032;
    mesh.position.copy(p);
    mesh.scale.set(0.001, 0.001, 0.001);
    treeRoot.add(mesh);
    extra.push({ obj: mesh, t: 0, s: sc });
    if (extra.length > 36) {
      var old = extra.shift();
      treeRoot.remove(old.obj);
      old.obj.material.dispose();
    }
    chime(880 + Math.random() * 260, 0.22);
    vibrate(10);
    toast('挂上一颗');
  }

  function vibrate(ms) {
    if (navigator.vibrate && !SHOT) { try { navigator.vibrate(ms); } catch (e) { } }
  }

  /* ---------------------------------------------------------- 声音 */
  var ac = null, soundOn = false;
  function ensureAudio() {
    if (ac) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ac = new AC();
  }
  function chime(freq, dur) {
    if (!soundOn || !ac) return;
    var t0 = ac.currentTime;
    var g = ac.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.14, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    g.connect(ac.destination);
    [1, 2.01, 3.02].forEach(function (mult, i) {
      var o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * mult;
      var gg = ac.createGain();
      gg.gain.value = [1, 0.32, 0.14][i];
      o.connect(gg); gg.connect(g);
      o.start(t0); o.stop(t0 + dur + 0.02);
    });
  }

  /* ---------------------------------------------------------- UI */
  var modeSnow = 1;
  var bSnow = document.getElementById('bSnow');
  bSnow.classList.add('on');   // 默认小雪
  var bSound = document.getElementById('bSound');
  var bShot = document.getElementById('bShot');
  var toastEl = document.getElementById('toast');
  var toastT = null;

  // 提示文字全部停用（按键不再弹小字）
  function toast() { }


  bSnow.addEventListener('click', function () {
    modeSnow = (modeSnow + 1) % 3;
    snowUniforms.uMode.value = modeSnow;
    bSnow.classList.toggle('on', modeSnow !== 0);
    toast(['雪停了', '小雪', '大雪'][modeSnow]);
    chime(520, 0.1);
  });

  bSound.addEventListener('click', function () {
    ensureAudio();
    soundOn = !soundOn;
    if (soundOn && ac && ac.state === 'suspended') ac.resume();
    bSound.classList.toggle('on', soundOn);
    toast(soundOn ? '音效开' : '音效关');
    if (soundOn) chime(990, 0.3);
  });

  bShot.addEventListener('click', saveImage);

  /* 菜单 */
  var toolsEl = document.getElementById('tools');
  var sheetEl = document.getElementById('sheet');
  var bMenu = document.getElementById('bMenu');
  var mCleanLabel = document.getElementById('mCleanLabel');

  function closeSheet() { sheetEl.classList.remove('show'); }

  bMenu.addEventListener('click', function (e) {
    e.stopPropagation();
    sheetEl.classList.toggle('show');
  });
  document.addEventListener('pointerdown', function (e) {
    if (!sheetEl.contains(e.target) && e.target !== bMenu && !bMenu.contains(e.target)) {
      closeSheet();
    }
  });

  if (qs.has('sheet')) sheetEl.classList.add('show');

  /* 祝福输入框 */
  var dlg = document.getElementById('dlg');
  var wishInput = document.getElementById('wishInput');

  function openWish() {
    dlg.classList.add('show');
    setTimeout(function () { wishInput.focus(); }, 120);
  }
  function closeWish() {
    dlg.classList.remove('show');
    wishInput.blur();
  }
  document.getElementById('mWish').addEventListener('click', function () {
    closeSheet();
    openWish();
  });
  document.getElementById('wishCancel').addEventListener('click', closeWish);
  document.getElementById('wishOk').addEventListener('click', function () {
    var v = wishInput.value.trim();
    if (v) {
      var tag = addWishTag(v);
      chime(1180, 0.2);
      tag.scale.set(0.001, 0.001, 0.001);
      tag.userData.pop = 0;
    }
    wishInput.value = '';
    closeWish();
  });
  wishInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') document.getElementById('wishOk').click();
  });
  document.getElementById('mReset').addEventListener('click', function () {
    yaw = 0; yawVel = 0; pitch = 0; camDist = DIST0;
    closeSheet();
    toast('视角已复位');
  });

  document.getElementById('mShot').addEventListener('click', function () {
    closeSheet();
    saveImage();
  });

  document.getElementById('mClean').addEventListener('click', function () {
    var on = toolsEl.classList.toggle('collapsed');
    mCleanLabel.textContent = on ? '展开按钮' : '收起按钮';
    closeSheet();
  });

  function saveImage() {
    toast('正在生成图片…');
    requestAnimationFrame(function () {
      setTimeout(function () {
        var src = renderer.domElement;
        var w = src.width, h = src.height;
        var out = document.createElement('canvas');
        out.width = w; out.height = h;
        var g = out.getContext('2d');
        g.drawImage(src, 0, 0);
        var vg = g.createRadialGradient(w / 2, h * 0.45, w * 0.2, w / 2, h * 0.5, w * 0.95);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,0.5)');
        g.fillStyle = vg; g.fillRect(0, 0, w, h);
        out.toBlob(function (blob) {
          if (!blob) { toast('生成失败'); return; }
          var file = new File([blob], 'christmas-tree.png', { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], title: '圣诞树' }).catch(function () { });
            toast('已唤起分享');
          } else {
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'christmas-tree.png';
            a.click();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
            toast('已保存');
          }
        }, 'image/png');
      }, 180);
    });
  }

  /* ---------------------------------------------------------- 循环 */
  var clock = new THREE.Clock();
  var tAcc = 0;
  var introT = SHOT ? 1 : 0;

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 220); });

  if (SHOT) {
    var v = document.getElementById('veil');
    if (v) v.style.display = 'none';
  } else {
    setTimeout(function () {
      var v = document.getElementById('veil');
      if (v) v.classList.add('gone');
    }, 60);
  }

  function frame() {
    var dt = Math.min(clock.getDelta(), 0.05);
    tAcc += dt;

    // 地面积雪：小雪 45s 铺满，大雪 2 倍速；不下雪时缓慢融化（90s 化完）
    if (modeSnow === 1) snowCover += dt / 45.0;
    else if (modeSnow === 2) snowCover += dt / 22.5;
    else snowCover -= dt / 90.0;
    snowCover = Math.max(0, Math.min(1, snowCover));
    if (snowGroundUniforms) snowGroundUniforms.uCover.value = snowCover;

    lightUniforms.uTime.value = tAcc;
    snowUniforms.uTime.value = tAcc;
    lightUniforms.uPixel.value = renderer.getPixelRatio();
    snowUniforms.uPixel.value = renderer.getPixelRatio();

    if (!dragging) {
      yaw += yawVel;
      yawVel *= 0.945;
      if (Math.abs(yawVel) < 0.0006) {
        yawVel = 0;
        if (!SHOT && !userTouched) yaw += dt * 0.10;
      }
    }
    treeRoot.rotation.y = yaw;
    bokeh.rotation.y = yaw * 0.08;

    var k = camDist / DIST0;
    camera.position.y = 5.25 * (0.55 + 0.45 * k);
    camera.position.z = camDist;
    camera.lookAt(0, 5.0 + pitch * 6, 0);

    if (introT < 1) {
      introT = Math.min(1, introT + dt / 1.15);
      var e = 1 - Math.pow(1 - introT, 3);
      treeRoot.scale.set(1, 0.35 + 0.65 * e, 1);
    }

    var pulse2 = 0.94 + 0.06 * Math.sin(tAcc * 1.6);
    innerLight.intensity = 9.0 * pulse2;

    for (var i = 0; i < bokeh.children.length; i++) {
      var s = bokeh.children[i];
      s.position.y += Math.sin(tAcc * s.userData.sp + s.userData.ph) * dt * 0.08;
    }

    for (var j = 0; j < extra.length; j++) {
      var o = extra[j];
      if (o.t < 1) {
        o.t = Math.min(1, o.t + dt * 4.2);
        var e2 = 1 - Math.pow(1 - o.t, 3);
        o.obj.scale.setScalar(o.s * (1 + 0.35 * Math.sin(o.t * Math.PI)) * e2);
      }
    }

    for (var n = effects.length - 1; n >= 0; n--) {
      var fx = effects[n];
      fx.obj.userData.life += dt;
      var p = fx.obj.userData.life / 0.6;
      if (p >= 1) {
        treeRoot.remove(fx.obj);
        fx.obj.material.dispose();
        effects.splice(n, 1);
      } else {
        var sc2 = 0.4 + p * 1.6;
        fx.obj.scale.set(sc2, sc2, 1);
        fx.obj.material.opacity = 0.9 * (1 - p);
      }
    }

    // 接地阴影跟随
    for (var si = 0; si < groundBaubles.length; si++) {
      var sb = groundBaubles[si];
      if (sb.userData.shadow) {
        sb.userData.shadow.position.set(sb.position.x, 0.012, sb.position.z);
        var dscale = 1 / (1 + Math.max(0, sb.position.y) * 0.8);
        sb.userData.shadow.scale.setScalar(dscale);
        sb.userData.shadow.material.opacity = 0.55 * dscale;
      }
    }
    // 没挂上、飞回原位
    for (var gi = 0; gi < groundBaubles.length; gi++) {
      var gb = groundBaubles[gi];
      if (gb.userData.returning) {
        gb.position.lerp(gb.userData.home, Math.min(1, dt * 6));
        if (gb.position.distanceTo(gb.userData.home) < 0.02) {
          gb.position.copy(gb.userData.home);
          gb.userData.returning = false;
        }
      }
    }
    // 盒盖物理
    for (var li = lids.length - 1; li >= 0; li--) {
      var L = lids[li];
      var lmesh = L.mesh;
      if (!L.resting) {
        L.v.y -= 13.5 * dt;
        lmesh.position.addScaledVector(L.v, dt);
        lmesh.rotation.x += L.w.x * dt;
        lmesh.rotation.y += L.w.y * dt;
        lmesh.rotation.z += L.w.z * dt;
        if (lmesh.position.y <= L.floor) {
          lmesh.position.y = L.floor;
          if (Math.abs(L.v.y) > 1.1 && L.bounces < 2) {
            L.v.y = -L.v.y * 0.34;
            L.v.x *= 0.62; L.v.z *= 0.62;
            L.w.multiplyScalar(0.55);
            L.bounces++;
          } else {
            L.resting = true;
            L.v.set(0, 0, 0);
            L.w.set(0, 0, 0);
            lmesh.rotation.x = Math.round(lmesh.rotation.x / Math.PI) * Math.PI;
          }
        }
      } else {
        L.fade += dt;
        lmesh.material.transparent = true;
        lmesh.material.opacity = Math.max(0, 1 - L.fade / 2.6);
        if (L.fade > 2.6) {
          scene.remove(lmesh);
          lmesh.geometry.dispose();
          lmesh.material.dispose();
          lids.splice(li, 1);
        }
      }
    }

    // 祝福牌：轻微摆动 + 弹出
    for (var w = 0; w < wishTags.length; w++) {
      var tag = wishTags[w];
      if (tag.userData.pop !== undefined && tag.userData.pop < 1) {
        tag.userData.pop = Math.min(1, tag.userData.pop + dt * 3.6);
        var pe = 1 - Math.pow(1 - tag.userData.pop, 3);
        var ps = 1 + 0.18 * Math.sin(tag.userData.pop * Math.PI);
        tag.scale.setScalar(pe * ps);
      }
      tag.rotation.z = Math.sin(tAcc * 1.2 + tag.userData.ph) * 0.055;
      tag.position.y = tag.userData.base + Math.sin(tAcc * 0.9 + tag.userData.ph) * 0.03;
    }

    renderer.render(scene, camera);
  }

  renderer.setAnimationLoop(frame);

  if (qs.has('demo')) {
    setTimeout(function () {
      addOrnament(new THREE.Vector3(1.1, 4.2, 1.7));
      modeSnow = 2; snowUniforms.uMode.value = 2;
      bSnow.classList.add('on');
    }, 700);
  }

  if (qs.has('autosnow')) { setTimeout(function () { modeSnow = 2; snowUniforms.uMode.value = 2; }, 400); }

  if (qs.has('lidtest')) { setTimeout(function () { var grp = new THREE.Group(); var body = new THREE.Mesh(new THREE.BoxGeometry(0.7,0.7,0.7), new THREE.MeshStandardMaterial({ color: 0xb01f26 })); var band = new THREE.Mesh(new THREE.BoxGeometry(0.22,0.72,0.72), new THREE.MeshStandardMaterial({ color: 0x2f7a3a })); grp.add(body); grp.add(band); grp.position.set(1.6, 0.35, 2.4); scene.add(grp); popLid(grp); }, 800); }

  if (qs.has('gift')) { setTimeout(function () { document.getElementById('pop').style.transition = 'none'; showPop(); clearTimeout(popT); }, 1200); }

  if (qs.has('dragtest')) { setTimeout(function () { var before = extra.length; grabbed = groundBaubles[0]; lastPointer.x = innerWidth * 0.5; lastPointer.y = innerHeight * 0.42; grabbed.position.set(0, 4.6, 1.6); releaseGrab(); var d = document.createElement('pre'); d.id = 'dgbg'; d.style.cssText = 'position:fixed;left:4px;top:4px;color:#0f0;font:12px monospace;z-index:99'; d.textContent = 'pickables=' + pickables.length + ' extra ' + before + '->' + extra.length; document.body.appendChild(d); }, 20000); }

  if (qs.get('wish')) { setTimeout(function () { addWishTag(qs.get('wish')); }, 300); }

  if (qs.has('dlg')) { setTimeout(function () { document.getElementById('dlg').style.transition = 'none'; openWish(); }, 250); }

  if (qs.get('yaw')) { yaw = parseFloat(qs.get('yaw')) || 0; userTouched = true; }

  if (qs.get('cover')) { snowCover = parseFloat(qs.get('cover')) || 0; }

  if (qs.has('snowfull')) { snowCover = 1; }

  if (qs.has('nogr')) { var _g = scene.getObjectByName('groundMesh'); if (_g) _g.visible = false; }
  if (qs.has('nosnowg')) { var _s = scene.getObjectByName('snowGround'); if (_s) _s.visible = false; }

  if (qs.has('probe')) {
    setTimeout(function () {
      var out = [];
      var v = new THREE.Vector3();
      scene.traverse(function (o) {
        if (!o.isMesh && !o.isPoints && !o.isSprite) return;
        o.getWorldPosition(v);
        if (v.y > 10.0) {
          out.push((o.type || '?') + ' ' + (o.geometry ? o.geometry.type : '') +
            ' y=' + v.y.toFixed(2) + ' x=' + v.x.toFixed(2) + ' z=' + v.z.toFixed(2) +
            ' vis=' + o.visible + ' n=' + (o.count || '') +
            ' mat=' + (o.material && o.material.type));
        }
      });
      var d = document.createElement('pre');
      d.id = 'probe';
      d.style.cssText = 'position:fixed;z-index:99;color:#0f0;font-size:11px;left:4px;bottom:4px;background:#000;padding:6px;max-width:96vw;white-space:pre-wrap';
      d.textContent = out.join('\n') || 'none';
      document.body.appendChild(d);
    }, 1200);
  }

  window.__tree = { scene: scene, camera: camera, renderer: renderer, get modelReady() { return modelReady; }, get pickables() { return pickables; } };
})();
