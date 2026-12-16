'use strict';
(() => {
  const en = document.documentElement.lang === 'en';
  const language = document.querySelector('nav .language');
  if (document.body.classList.contains('front')) {
    function followOldLink() {
      const paper = /^#paper-([a-z0-9][-a-z0-9]*)$/.exec(location.hash);
      if (paper || location.hash === '#results') {
        location.replace('papers/' + (paper ? paper[1] + '/' : '') + (en ? '' : 'zh.html'));
      }
    }
    window.addEventListener('hashchange', followOldLink);
    followOldLink();
  }
  // A cross-origin "download" attribute alone can open a PDF in a new viewer.
  // Keep the raw link usable without scripts and use the site copy if GitHub is unavailable.
  for (const link of document.querySelectorAll('a.archive-download')) {
    if (!window.fetch || !window.AbortController || !window.crypto?.subtle) continue;
    const label = link.querySelector('span');
    const original = label.textContent;
    link.addEventListener('click', async event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      if (link.hasAttribute('aria-busy')) return;
      link.setAttribute('aria-busy','true');
      label.textContent = en ? 'Downloading…' : '正在下载…';
      const cancel = new AbortController();
      const timeout = setTimeout(() => cancel.abort(), 20000);
      const save = document.createElement('a');
      save.download = new URL(link.href).pathname.split('/').pop();
      let local;
      try {
        const response = await fetch(link.href, {signal: cancel.signal, credentials: 'omit', referrerPolicy: 'no-referrer'});
        if (!response.ok) throw new Error();
        const bytes = await response.arrayBuffer();
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
        const hex = Array.from(hash, b => b.toString(16).padStart(2, '0')).join('');
        if (hex !== link.dataset.sha256) throw new Error();
        local = URL.createObjectURL(new Blob([bytes], {type:'application/pdf'}));
        save.href = local;
      } catch {
        save.href = link.dataset.fallback;
      } finally {
        clearTimeout(timeout);
        label.textContent = original;
        link.removeAttribute('aria-busy');
      }
      document.body.append(save);
      save.click();
      save.remove();
      if (local) setTimeout(() => URL.revokeObjectURL(local), 60000);
    });
  }

  const copy = document.querySelector('.copy-link');
  if (copy && navigator.clipboard?.writeText) {
    copy.hidden = false;
    const label = copy.querySelector('span');
    const original = label.textContent;
    let reset;
    copy.addEventListener('click', async () => {
      const url = document.querySelector('link[rel=canonical]').href;
      try {
        await navigator.clipboard.writeText(url);
        label.textContent = copy.dataset.copied;
        clearTimeout(reset);
        reset = setTimeout(() => { label.textContent = original; }, 1800);
      } catch {
        window.prompt(original, url);
      }
    });
  }

  const tools = document.querySelector('.catalog-tools');
  if (tools) {
    const search = document.querySelector('#find');
    const clear = document.querySelector('#clear');
    const filters = [...tools.querySelectorAll('[data-filter]')];
    const groups = [...document.querySelectorAll('.year-group')];
    const empty = document.querySelector('.nothing');
    const matches = document.querySelector('#matches');
    const normalize = text => text.normalize('NFKD').toLowerCase()
      .replace(/[\u0300-\u036f]/g,'').replace(/[\u2010-\u2015−]/g,'-')
      .replace(/[.,\s_:/\\^(){}-]+/g,'');
    const rows = [...document.querySelectorAll('article[data-index]')].map(node => ({
      node, kind: node.dataset.type, words: normalize(node.dataset.index)
    }));
    const query = new URLSearchParams(location.search);
    let chosen = filters.find(b => b.dataset.filter === query.get('type'))?.dataset.filter || 'all';
    search.value = query.get('q') || '';
    function updateList() {
      const tokens = search.value.trim().split(/\s+/).map(normalize).filter(Boolean);
      let seen = 0;
      const counts = {all:0};
      for (const {node,kind,words} of rows) {
        const hit = tokens.every(part => words.includes(part));
        if (hit) {
          counts.all += 1;
          counts[kind] = (counts[kind] || 0) + 1;
        }
        node.hidden = !hit || chosen !== 'all' && chosen !== kind;
        if (!node.hidden) seen++;
      }
      for (const group of groups) group.hidden = !group.querySelector('article:not([hidden])');
      for (const button of filters) {
        button.setAttribute('aria-pressed', String(button.dataset.filter === chosen));
        button.querySelector('span').textContent = counts[button.dataset.filter] || 0;
      }
      clear.hidden = !search.value;
      empty.hidden = seen !== 0;
      matches.textContent = en ? seen + (seen===1 ? ' result' : ' results') : '共 ' + seen + ' 项';
      const params = new URLSearchParams();
      if (search.value.trim()) params.set('q',search.value.trim());
      if (chosen !== 'all') params.set('type',chosen);
      const suffix = params.toString() ? '?' + params.toString() : '';
      language.search = suffix;
      if (location.search !== suffix && location.protocol !== 'file:') {
        history.replaceState(null,'',location.pathname+suffix+location.hash);
      }
    }
    for (const button of filters) button.addEventListener('click', () => {
      chosen = button.dataset.filter;
      updateList();
    });
    search.addEventListener('input',updateList);
    clear.addEventListener('click',() => {
      search.value = '';
      updateList();
      search.focus({preventScroll:true});
    });
    document.querySelector('#reset-search').addEventListener('click',() => {
      search.value = '';
      chosen = 'all';
      updateList();
      filters[0].focus({preventScroll:true});
    });
    function respectLink() {
      const paper = document.getElementById(location.hash.slice(1));
      if (paper && paper.matches('article[data-index]') && paper.hidden) {
        chosen = 'all';
        search.value = '';
        updateList();
        paper.scrollIntoView({block:'start'});
      }
    }
    window.addEventListener('hashchange',respectLink);
    window.addEventListener('pageshow',updateList);
    tools.hidden = false;
    updateList();
    respectLink();
  }

  const canvas = document.querySelector('.model canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const {sin, cos, PI, hypot, min, max, round} = Math;
  const tau = 2*PI;
  const shapes = [
    {
      label: en ? 'Trefoil knot' : '三叶结',
      view: [3.0416, 2.5385, 0.43], radius: 0.65, steps: 196,
      path: t => [sin(t)+2*sin(2*t), cos(t)-2*cos(2*t), -1.15*sin(3*t)]
    },
    {
      label: en ? 'Torus' : '环面',
      view: [1.08, 0.12, -0.42], radius: 1.08, steps: 136,
      path: t => [2.05*cos(t), 2.05*sin(t), 0]
    },
    {
      label: en ? 'Figure-eight knot' : '八字结',
      view: [0.55, 0.04, -0.36], radius: 0.48, steps: 252,
      path: t => [(2+cos(2*t))*cos(3*t), (2+cos(2*t))*sin(3*t), sin(4*t)]
    }
  ];
  function unit(v) {
    const len = hypot(...v);
    return v.map(a => a / len);
  }
  function cross([a,b,c],[d,e,f]) { return [b*f-c*e,c*d-a*f,a*e-b*d]; }
  let model = 0, pitch, yaw, roll, mesh, frame = 0;
  function generate({path, steps, radius}) {
    const points = [], faces = [];
    const sides = model === 1 ? 66 : 48;
    for (let i=0;i<steps;i++) {
      const t = i*tau/steps, p = path(t);
      const left = path(t-.0001);
      const tangent = unit(path(t+.0001).map((v,k) => v-left[k]));
      const u = unit(cross(tangent,[0,0,1]));
      const v = cross(tangent,u);
      for (let j=0;j<sides;j++) {
        const a = j*tau/sides;
        const n = u.map((s,k) => cos(a)*s + sin(a)*v[k]);
        points.push(p.map((s,k) => s + radius*n[k]));
        const r = i*sides, q = (i+1)%steps*sides, h = (j+1)%sides;
        faces.push([r+j,r+h,q+h,q+j]);
      }
    }
    return {points,faces};
  }
  const palette = Array.from({length:101},(_,i) => [
    'hsl(228, 100%, '+(98-0.51*i)+'%)',
    'hsla(230, 95%, '+(56-.22*i)+'%, '+(.62+.0035*i)+')'
  ]);
  function paint() {
    frame = 0;
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const dpr = min(3, devicePixelRatio || 1);
    const w = round(box.width*dpr), h = round(box.height*dpr);
    if (canvas.width!==w || canvas.height!==h) {
      canvas.width=w; canvas.height=h;
    } else ctx.clearRect(0,0,w,h);
    const a=cos(pitch), b=sin(pitch), c=cos(yaw), d=sin(yaw), e=cos(roll), f=sin(roll);
    let xmin=Infinity, xmax=-Infinity, ymin=Infinity, ymax=-Infinity;
    const pts = mesh.points.map(([x,y,z]) => {
      const y1 = a*y-b*z, z1 = b*y+a*z;
      const x2 = c*x+d*z1, z2 = c*z1-d*x;
      const X = x2*e-y1*f, Y = y1*e+x2*f;
      xmin=min(xmin,X); xmax=max(xmax,X); ymin=min(ymin,Y); ymax=max(ymax,Y);
      return [X,Y,z2];
    });
    const scale = .965*min(w/(xmax-xmin),h/(ymax-ymin));
    const ox = w/2 - scale*(xmin+xmax)/2, oy = h/2 - scale*(ymin+ymax)/2;
    const visible = [];
    for (const face of mesh.faces) {
      const A=pts[face[0]], B=pts[face[1]], C=pts[face[2]], D=pts[face[3]];
      const Ux=C[0]-A[0], Uy=C[1]-A[1], Uz=C[2]-A[2];
      const Vx=D[0]-B[0], Vy=D[1]-B[1], Vz=D[2]-B[2];
      const Nz=Ux*Vy-Uy*Vx;
      if (Nz<=0) continue;
      const Nx=Uy*Vz-Uz*Vy, Ny=Uz*Vx-Ux*Vz;
      const light = (-.32*Nx-.46*Ny+.82*Nz)/hypot(Nx,Ny,Nz);
      const shade = round(100*min(1,max(0,(1-light)*.67)));
      visible.push([face, A[2]+B[2]+C[2]+D[2], shade]);
    }
    visible.sort((x,y) => x[1]-y[1]);
    ctx.lineJoin='round';
    ctx.lineWidth = max(0.58, min(1.1, box.width/625))*dpr;
    for (const [face,,shade] of visible) {
      ctx.beginPath();
      for (const index of face) {
        const p = pts[index];
        ctx.lineTo(ox+scale*p[0],oy+scale*p[1]);
      }
      ctx.closePath();
      ctx.fillStyle=palette[shade][0];
      ctx.strokeStyle=palette[shade][1];
      ctx.fill();
      ctx.stroke();
    }
  }
  function draw() { if (!frame) frame = requestAnimationFrame(paint); }
  function display(i) {
    model=(i+shapes.length)%shapes.length;
    const shape = shapes[model];
    [pitch,yaw,roll]=shape.view;
    mesh=generate(shape);
    document.querySelector('#number').textContent = '0'+(model+1);
    document.querySelector('#figure-title').textContent = shape.label;
    canvas.setAttribute('aria-label', shape.label + (en ? '. Drag or use the arrow keys to rotate.' : '，拖动或按方向键旋转。'));
    draw();
  }
  let drag=null;
  canvas.addEventListener('pointerdown',e => {
    if (e.button!==0 || drag) return;
    canvas.setPointerCapture(e.pointerId);
    drag=[e.pointerId,e.clientX,e.clientY];
  });
  canvas.addEventListener('lostpointercapture',() => {drag=null;});
  canvas.addEventListener('pointermove',e => {
    if (!drag || drag[0]!==e.pointerId) return;
    yaw+=(e.clientX-drag[1])*.009;
    pitch-=(e.clientY-drag[2])*.009;
    drag=[e.pointerId,e.clientX,e.clientY];
    draw();
  });
  canvas.addEventListener('keydown', e => {
    const dir={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[1,0],ArrowDown:[-1,0]}[e.key];
    if (!dir) return;
    e.preventDefault();
    pitch+=dir[0]*.15;
    yaw+=dir[1]*.15;
    draw();
  });
  document.querySelector('#prev').addEventListener('click',() => display(model-1));
  document.querySelector('#next').addEventListener('click',() => display(model+1));
  display(0);
  new ResizeObserver(draw).observe(canvas);
})();
