/* The 3D views: the tower on the site screen and the bar cage on the bar schedule.
   One WebGL canvas is shared and moved into whichever page needs it. It draws only
   when something changes, so it does not drain a phone. */
const Scene = (() => {
  let T, R, canvas, host, cam, scene, root, need = false, kind = '', cur = {}, pickers = [], labels = [], anim = 0;
  const view = { az: -.62, el: .26, y: 21, d: 118 }, goal = { ...view };
  const H = 3.1, W = 22, D = 14, X = [-10, -5, 0, 5, 10], Z = [-6.2, -2.1, 2.1, 6.2];
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  /* colours come from the page, so light and dark always match */
  const probe = document.createElement('i'); probe.hidden = true; document.documentElement.append(probe);
  const col = v => { probe.style.color = `var(--${v})`; return getComputedStyle(probe).color };
  const mats = new Map();
  const mat = (name, o = 1, flat) => {
    const k = name + o + !!flat; if (mats.has(k)) return mats.get(k);
    const c = new T.Color().setStyle(name[0] === '#' ? name : col(name));
    const m = flat ? new T.MeshBasicMaterial({ color: c }) : new T.MeshLambertMaterial({ color: c });
    if (o < 1) { m.transparent = true; m.opacity = o; m.depthWrite = false }
    mats.set(k, m); return m;
  };

  let unit, rod;
  const add = (g, m, sx, sy, sz, x, y, z, shadow = true) => {
    const b = new T.Mesh(unit, m); b.scale.set(sx, sy, sz); b.position.set(x, y, z);
    b.castShadow = shadow; b.receiveShadow = true; g.add(b); return b;
  };
  /* many equal parts in one draw: list of [x, y, z, sx, sy, sz] */
  const many = (g, m, list, geo = unit, shadow = true) => {
    if (!list.length) return; const q = new T.InstancedMesh(geo, m, list.length), o = new T.Object3D();
    list.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.scale.set(p[3], p[4], p[5]); o.rotation.set(p[6] || 0, 0, p[7] || 0); o.updateMatrix(); q.setMatrixAt(i, o.matrix) });
    q.castShadow = shadow; q.receiveShadow = true; g.add(q); return q;
  };
  const lines = (g, pts, name, o = 1) => {
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    const l = new T.LineSegments(b, new T.LineBasicMaterial({ color: new T.Color().setStyle(col(name)), transparent: true, opacity: o })); g.add(l); return l;
  };
  const boxLines = (x, y, z, w, h, d) => {
    const a = x - w / 2, b = x + w / 2, c = y - h / 2, e = y + h / 2, f = z - d / 2, k = z + d / 2;
    return [a,c,f,b,c,f, b,c,f,b,c,k, b,c,k,a,c,k, a,c,k,a,c,f, a,e,f,b,e,f, b,e,f,b,e,k, b,e,k,a,e,k, a,e,k,a,e,f, a,c,f,a,e,f, b,c,f,b,e,f, b,c,k,b,e,k, a,c,k,a,e,k];
  };

  function facade(g, f, finish) {
    const y = f * H + H / 2 + .1, wall = [], win = [], rail = [];
    add(g, mat(finish), W - .5, H - .3, D - .5, 0, y, 0);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const x = X[i] + 2.5, bal = (i === 0 || i === 3);
      win.push([x, y - (bal ? .1 : -.1), s * (D / 2 - .24), bal ? 2.9 : 1.9, bal ? 2.2 : 1.4, .1]);
      if (bal) { wall.push([x, f * H + .1, s * (D / 2 + .75), 4.1, .22, 1.7]); rail.push([x, f * H + .75, s * (D / 2 + 1.55), 4.1, .95, .07]) }
    }
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) win.push([s * (W / 2 - .24), y + .1, (Z[i] + Z[i + 1]) / 2, .1, 1.4, i === 1 ? 1.1 : 1.9]);
    many(g, mat('glass'), win, unit, false); many(g, mat('conc'), wall); many(g, mat('glass', .55), rail, unit, false);
  }

  function rooms(g, f) { /* what you see when you look into a finished floor */
    const y = f * H + .75, h = 1.2, w = [];
    for (const s of [-1, 1]) { w.push([0, y, s * (D / 2 - .3), W - .5, h, .25]); w.push([s * (W / 2 - .3), y, 0, .25, h, D - .5]) }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      w.push([sx * 6.8, y, sz * 1, 7.6, h, .16], [sx * 6, y, sz * 3.9, .16, h, 5.4], [sx * 3, y, sz * 3.9, .16, h, 5.6], [sx * 8.4, y, sz * 3.4, 4.6, h, .16]);
    }
    many(g, mat('plaster'), w);
  }

  function crane(g, top) {
    const cx = W / 2 + 4.6, cz = -3.4, p = [], m = [], n = Math.ceil(top / 2);
    for (const a of [-.75, .75]) for (const b of [-.75, .75]) m.push([cx + a, top / 2, cz + b, .16, top, .16]);
    for (let i = 0; i < n; i++) { const y = i * 2, s = i % 2 ? 1 : -1;
      p.push(cx - .75 * s, y, cz + .75, cx + .75 * s, y + 2, cz + .75, cx - .75 * s, y, cz - .75, cx + .75 * s, y + 2, cz - .75, cx + .75, y, cz - .75 * s, cx + .75, y + 2, cz + .75 * s, cx - .75, y, cz - .75 * s, cx - .75, y + 2, cz + .75 * s) }
    many(g, mat('crane'), m); lines(g, p, 'crane');
    const j = new T.Group(); j.position.set(cx, top, cz); j.rotation.y = .32; g.add(j);
    const L = 33, q = [], b = [[-L / 2 + 5, 0, .5, L + 10, .14, .14], [-L / 2 + 5, 0, -.5, L + 10, .14, .14], [-L / 2, 1.2, 0, L, .14, .14], [0, 2.6, 0, .22, 5.2, .22]];
    for (let x = 0; x < L; x += 1.5) q.push(-x, 0, .5, -x - .75, 1.2, 0, -x - .75, 1.2, 0, -x - 1.5, 0, .5, -x, 0, -.5, -x - .75, 1.2, 0, -x - .75, 1.2, 0, -x - 1.5, 0, -.5);
    q.push(0, 5.2, 0, -L * .62, 1.2, 0, 0, 5.2, 0, 9, 0, 0); many(j, mat('crane'), b); lines(j, q, 'crane');
    add(j, mat('conc'), 2.4, 1.8, 1.5, 8.6, -.9, 0); add(j, mat('plaster'), 1.3, 1.5, 1.2, -.3, -1, 1.1);
    const hx = -20, drop = 5.4; lines(j, [hx, 0, 0, hx, -drop, 0, hx, -drop, 0, hx - 1.6, -drop - 1, 0, hx, -drop, 0, hx + 1.6, -drop - 1, 0], 'ink', .7);
    many(j, mat('steel'), [0, 1, 2, 3, 4, 5].map(i => [hx, -drop - 1.05 - (i > 2 ? .16 : 0), (i % 3 - 1) * .16, 5.4, .12, .12]));
  }

  function yard(g) {
    const s = [], bg = [];
    for (let k = 0; k < 3; k++) for (let i = 0; i < 14; i++) s.push([-19 + (i % 7) * .22, .16 + (i > 6 ? .22 : 0), 8 + k * 2.2 - 3, .15, .15, 9]);
    many(g, mat('steel'), s);
    for (let i = 0; i < 18; i++) bg.push([17 + (i % 3) * 1.25, .35 + Math.floor(i / 9) * .62, 9 + Math.floor(i % 9 / 3) * .95, 1.15, .56, .85]);
    many(g, mat('plaster'), bg);
    add(g, mat('brand'), 6.4, 2.7, 2.6, 13, 1.35, 15.5); many(g, mat('glass'), [[11.4, 1.6, 16.83, 1.3, 1, .06], [14, 1.6, 16.83, 1.3, 1, .06]], unit, false);
    /* the next block, only its raft and starter columns */
    add(g, mat('conc'), 19, .7, 11, -1, .35, -23); const c = [], r = [];
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { const x = -8.5 + i * 5, z = -27 + k * 4; c.push([x, 1.5, z, .7, 1.8, .7]); for (const a of [-.2, .2]) for (const b of [-.2, .2]) r.push([x + a, 3, z + b, .07, 1.6, .07]) }
    many(g, mat('conc'), c); many(g, mat('steel'), r);
  }

  function tower(o) {
    const g = new T.Group(), top = o.floor && o.layer !== 'sales' ? o.floor : 99, frameTo = o.cast ? o.cur : o.cur - 1; pickers = [];
    const colm = [], core = [];
    if (o.layer !== 'sales') for (let f = 0; f <= Math.min(frameTo, top); f++) {
      const bare = o.layer === 'quality' || f > o.walls;
      const isTop = f === top, st = o.state(f);
      /* the slab of this floor */
      const q = o.layer === 'quality' && f ? { done: 'good', seven: 'goodlite', curing: 'water' }[st] || 'conc' : 'conc';
      add(g, mat(q), W + 1, .34, D + 1, 0, f * H - .02, 0);
      if (st === 'curing' && o.layer === 'work') add(g, mat('water', .82), W + 1.06, .2, D + 1.06, 0, f * H + .1, 0, false);
      if (f === frameTo && !o.cast && !isTop) { /* props carrying the shuttering above */
        const p = []; for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) p.push([-9.8 + i * 2.45, f * H + H / 2, -6 + k * 2.4, .09, H, .09]); many(g, mat('ply'), p);
      }
      if (f < o.cur || o.cast) for (const x of X) for (const z of Z) if (!isTop || f < frameTo) colm.push([x, f * H + (isTop ? .8 : H / 2), z, .62, isTop ? 1.5 : H, .62]);
      if (!isTop || f < frameTo) core.push([0, f * H + (isTop ? .8 : H / 2), 0, 4.6, isTop ? 1.5 : H, 3.6]);
      if (f && !bare) { if (isTop) rooms(g, f); else facade(g, f, f > o.walls - 1 ? 'conc2' : 'plaster') }
      if (f === o.walls + 1 && !isTop && o.layer !== 'quality') { /* block work, drawn only as far as it is done */
        const b = [], n = Math.round(o.block * 14), y = f * H + H / 2, all = [];
        for (let i = 0; i < 4; i++) all.push([X[i] + 2.5, y, D / 2 - .5, 4.3, H - .4, .3]); for (let i = 2; i >= 0; i--) all.push([W / 2 - .7, y, (Z[i] + Z[i + 1]) / 2, .3, H - .4, 3.4]);
        for (let i = 3; i >= 0; i--) all.push([X[i] + 2.5, y, -D / 2 + .5, 4.3, H - .4, .3]); for (let i = 0; i < 3; i++) all.push([-W / 2 + .7, y, (Z[i] + Z[i + 1]) / 2, .3, H - .4, 3.4]);
        b.push(...all.slice(0, n)); many(g, mat('brick'), b);
      }
    }
    many(g, mat('conc'), colm); many(g, mat('conc2'), core);
    /* the floor being built now: plywood, then the steel mesh laid as far as it is fixed */
    if (o.layer !== 'sales' && !o.cast && o.cur <= top) {
      const y = o.cur * H, m = [], e = [], w = W * o.pct, p = [];
      add(g, mat('ply'), W + 1, .16, D + 1, 0, y - .1, 0);
      for (const s of [-1, 1]) { e.push([0, y + .16, s * (D / 2 + .5), W + 1.2, .42, .1], [s * (W / 2 + .5), y + .16, 0, .1, .42, D + 1.1]) } many(g, mat('ply2'), e);
      if (w > .3) { for (let z = -D / 2 + .3; z < D / 2; z += .56) m.push([-W / 2 + w / 2, y + .12, z, w, .09, .09]); for (let x = -W / 2 + .3; x < -W / 2 + w; x += .56) m.push([x, y + .2, 0, .09, .09, D - .3]); many(g, mat('steel'), m, unit, false) }
      for (const x of X) for (const z of Z) for (const a of [-.2, .2]) for (const b of [-.2, .2]) p.push([x + a, y + .8, z + b, .08, 1.7, .08]); many(g, mat('steel'), p);
    }
    if (o.cast && o.cur <= top) { const p = []; for (const x of X) for (const z of Z) for (const a of [-.2, .2]) for (const b of [-.2, .2]) p.push([x + a, o.cur * H + .9, z + b, .08, 1.7, .08]); many(g, mat('steel'), p) }
    if (o.layer === 'sales') {
      add(g, mat('conc'), W + 1, .34, D + 1, 0, H - .02, 0); for (const x of X) for (const z of Z) colm.push([x, H / 2, z, .62, H, .62]); many(g, mat('conc'), colm);
      const by = { Booked: [], Held: [], Free: [] }, sel = [];
      o.units.forEach(u => { const p = [(u.n % 2 ? 1 : -1) * 6.05, u.f * H + H / 2, (u.n > 2 ? -1 : 1) * 3.75, 9.5, H - .34, 6.5]; by[u.s].push(p); if (u.id === o.unit) sel.push(p);
        const k = new T.Mesh(unit, mat('ink', 0)); k.visible = false; k.position.set(p[0], p[1], p[2]); k.scale.set(p[3], p[4], p[5]); k.userData = { unit: u.id }; g.add(k); pickers.push(k) });
      many(g, mat('booked'), by.Booked); many(g, mat('ply'), by.Held); many(g, mat('sheet'), by.Free);
      add(g, mat('conc2'), 2.2, H * o.total, 4.4, 0, H + H * o.total / 2, 0);
      sel.forEach(p => { const l = boxLines(p[0], p[1], p[2], p[3] + .25, p[4] + .2, p[5] + .25); lines(g, l, 'ink'); add(g, mat('steel'), p[3] + .12, p[4] + .06, p[5] + .12, p[0], p[1], p[2]) });
    } else {
      if (top === 99) { let p = []; for (let f = o.cur + 1; f <= o.total; f++) p = p.concat(boxLines(0, f * H, 0, W + 1, .3, D + 1)); for (const x of [-W / 2 - .5, W / 2 + .5]) for (const z of [-D / 2 - .5, D / 2 + .5]) p.push(x, o.cur * H, z, x, o.total * H, z); lines(g, p, 'ink', .3) }
      for (let f = 1; f <= o.total; f++) if (f <= top) { const k = new T.Mesh(unit, mat('ink', 0)); k.visible = false; k.scale.set(W + 1, H, D + 1); k.position.set(0, f * H + H / 2 - .3, 0); k.userData = { floor: f }; g.add(k); pickers.push(k) }
    }
    if (top === 99) crane(g, o.total * H + 7);
    yard(g); return g;
  }

  /* reinforcement of one member. Bars: {mark, d, run:[[x,y,z],...] , at:[[x,y,z],...]} in metres */
  function cage(o) {
    const g = new T.Group(), c = o.member;
    for (const b of c.bars) {
      const on = !o.mark || o.mark === b.mark, r = b.d / 1000 * .72, m = mat(on ? 'steel' : 'conc', on ? 1 : .55);
      const pts = b.run.map(p => new T.Vector3(...p)), path = new T.CurvePath(); for (let i = 1; i < pts.length; i++) path.add(new T.LineCurve3(pts[i - 1], pts[i]));
      const parts = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], z = pts[i], l = a.distanceTo(z), q = new T.CylinderGeometry(r, r, l, 8), h = new T.Object3D(); h.position.copy(a).add(z).multiplyScalar(.5); h.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), z.clone().sub(a).normalize()); h.updateMatrix(); q.applyMatrix4(h.matrix); parts.push(q) }
      for (const q of parts) { const im = new T.InstancedMesh(q, m, b.at.length), t = new T.Object3D(); b.at.forEach((p, i) => { t.position.set(...p); t.updateMatrix(); im.setMatrixAt(i, t.matrix) }); im.castShadow = on; g.add(im) }
      if (parts.length > 1) { const s = new T.SphereGeometry(r * 1.02, 8, 6), at = []; pts.forEach(p => b.at.forEach(a => at.push([p.x + a[0], p.y + a[1], p.z + a[2], 1, 1, 1]))); many(g, m, at, s, false) }
    }
    const [w, h, d] = c.size; lines(g, boxLines(0, h / 2 + c.lift, 0, w, h, d), 'ink', .45); const box = add(g, mat('ink', .045), w, h, d, 0, h / 2 + c.lift, 0, false); box.receiveShadow = false; box.renderOrder = 5;
    return g;
  }

  const clear = () => { if (!root) return; root.traverse(n => { if (n.geometry && n.geometry !== unit) n.geometry.dispose(); if (n.isLineSegments) n.material.dispose(); if (n.isInstancedMesh) n.dispose() }); scene.remove(root) };
  let sun, floorM;
  function build() {
    if (!T) return; clear(); root = kind === 'cage' ? cage(cur) : tower(cur); scene.add(root);
    const s = kind === 'cage' ? 3.6 : 46, c = sun.shadow.camera; c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = kind === 'cage' ? 14 : 170; c.updateProjectionMatrix();
    sun.position.set(...(kind === 'cage' ? [3, 6, 3.4] : [44, 74, 48])); sun.shadow.radius = kind === 'cage' ? 5 : 3; floorM.position.y = kind === 'cage' ? 0 : -.01; R.shadowMap.needsUpdate = true; frame();
  }
  const frame = () => { need = true; if (!anim) anim = requestAnimationFrame(tick) };
  function tick() {
    anim = 0; if (!T || !host || !need) return; need = false; let far = 0;
    for (const k in goal) { const s = goal[k] - view[k]; if (Math.abs(s) > .002 && !still.matches) { view[k] += s * .16; far = 1 } else view[k] = goal[k] }
    const r = Math.cos(view.el) * view.d; cam.position.set(Math.sin(view.az) * r, view.y + Math.sin(view.el) * view.d, Math.cos(view.az) * r); cam.lookAt(0, view.y, 0); cam.updateMatrixWorld();
    R.render(scene, cam); place(); if (far) frame();
  }
  /* callouts: words at the side, a thin line to the exact floor */
  function place() {
    const box = host.querySelector('.calls'); if (!box) return; const w = host.clientWidth, h = host.clientHeight; if (!labels.length) { box.innerHTML = ''; return }
    if (box.childElementCount !== labels.length + 1 || box.dataset.k !== labels.map(l => l.t).join()) {
      box.dataset.k = labels.map(l => l.t).join(); box.innerHTML = '<svg></svg>' + labels.map(l => `<button data-go="${l.go}">${l.t}</button>`).join('');
    }
    const v = new T.Vector3(), low = h - (innerWidth < 700 ? 98 : 40); let last = -99;
    const pts = labels.map((l, i) => { let b = { x: -9 }; for (const a of [-1, 1]) for (const c of [-1, 1]) { v.set((W / 2 + .5) * a, l.y * H, (D / 2 + .5) * c).project(cam); if (v.x > b.x) b = { x: v.x, y: v.y } } return { i, x: (b.x + 1) / 2 * w, y: (1 - b.y) / 2 * h } }).sort((a, b) => a.y - b.y);
    let d = ''; pts.forEach(p => { const b = box.children[p.i + 1], bw = b.offsetWidth, y = Math.min(low, Math.max(p.y, last + 44, 92)), x = w - bw - (innerWidth < 700 ? 12 : 28); last = y; b.style.transform = `translate(${x}px,${y - 18}px)`; if (p.x < x) d += `<path d="M${p.x} ${p.y}L${Math.max(p.x + 6, x - 14)} ${y}H${x}"/><circle cx="${p.x}" cy="${p.y}" r="2.500"/>` });
    box.firstChild.innerHTML = d;
  }
  const size = () => { if (!host || !T) return; const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; shift(); aim(); frame() };
  /* room for the callouts on the right */
  const shift = () => { const w = host.clientWidth, h = host.clientHeight, s = kind === 'tower' && !cur.floor ? (w < 700 ? .11 : .06) : 0; cam.setViewOffset(w, h, w * s, 0, w, h) };
  function aim() {
    const a = host ? host.clientWidth / host.clientHeight : 1, phone = innerWidth < 700;
    if (kind === 'cage') { const m = cur.member, s = Math.max(m.size[1] + m.lift, 1); Object.assign(goal, { y: m.wide ? .8 : 1.36 + (phone ? .1 : 0), d: m.wide ? Math.max(8.4, 11.5 / a) : Math.max(phone ? 8.8 : 7.4, 5 / a), el: .24 }); return }
    if (cur.floor && cur.layer !== 'sales') Object.assign(goal, { y: cur.floor * H - (phone ? 5 : 1), d: Math.max(64, 62 / a), el: .52 });
    else Object.assign(goal, { y: phone ? (cur.layer === 'sales' ? 24.5 : 22) : 22, d: Math.max(phone ? 142 : 128, 100 / a), el: cur.layer === 'sales' ? .3 : .24 });
  }
  const ro = new ResizeObserver(size);

  function start(lib) {
    T = lib; try { R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }) } catch { T = null; return false }
    canvas = R.domElement; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
    unit = new T.BoxGeometry(1, 1, 1); scene = new T.Scene(); cam = new T.PerspectiveCamera(26, 1, .5, 400);
    const dark = matchMedia('(prefers-color-scheme: dark)');
    scene.add(new T.HemisphereLight(0xffffff, 0xb9b2a6, 2.1)); sun = new T.DirectionalLight(0xfff4e2, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun, sun.target);
    floorM = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: .2 })); floorM.rotation.x = -Math.PI / 2; floorM.receiveShadow = true; scene.add(floorM);
    const theme = () => { for (const m of mats.values()) m.dispose(); mats.clear(); build() };
    dark.addEventListener('change', theme); new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    let sx, sy, moved, down = 0;
    canvas.addEventListener('pointerdown', e => { down = 1; sx = e.clientX; sy = e.clientY; moved = 0; canvas.setPointerCapture?.(e.pointerId) });
    canvas.addEventListener('pointermove', e => { if (!down) return; const x = e.clientX - sx, y = e.clientY - sy; moved += Math.abs(x) + Math.abs(y); sx = e.clientX; sy = e.clientY; goal.az -= x * .009; view.az = goal.az; if (e.pointerType === 'mouse') goal.el = view.el = Math.min(1.2, Math.max(.06, goal.el + y * .006)); frame() });
    const up = e => { if (!down) return; down = 0; if (moved < 8 && e.type === 'pointerup' && kind !== 'cage') { const b = canvas.getBoundingClientRect(), r = new T.Raycaster(); r.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); pickers.forEach(p => p.visible = true); const h = r.intersectObjects(pickers)[0]; pickers.forEach(p => p.visible = false); if (h) Scene.onpick?.(h.object.userData) } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    if (host) attach(host); return true;
  }
  const attach = el => { host = el; if (!T) return; el.querySelector('.gl').replaceChildren(canvas); ro.disconnect(); ro.observe(el); build(); size() };
  return {
    start, onpick: null, get ready() { return !!T },
    show(el, o) { const k = o.kind, fresh = k !== kind || host !== el; kind = k; cur = o; labels = o.labels || []; if (fresh) { const p = k === 'cage' ? { az: o.member.wide ? -.5 : -.6 } : { az: -.62 }; Object.assign(goal, p); Object.assign(view, p); if (k === 'cage') { host = el; aim(); Object.assign(view, goal) } else { host = el; aim(); Object.assign(view, goal, { d: goal.d * (still.matches ? 1 : 1.12), az: still.matches ? goal.az : goal.az - .35 }) } attach(el) } else { build(); shift(); aim(); frame() } },
    hide() { host = null; kind = '' }
  };
})();
