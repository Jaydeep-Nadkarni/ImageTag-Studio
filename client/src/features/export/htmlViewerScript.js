// Vanilla JS for the standalone interactive HTML export. Kept as a plain
// string (no template literals inside) and inserted verbatim. All annotation
// text is written with textContent — never innerHTML.
export const VIEWER_SCRIPT = String.raw`
(function () {
  'use strict';
  var data = JSON.parse(document.getElementById('itag-data').textContent);
  var A = data.area;
  var stageEl = document.getElementById('stage');
  var canvas = document.getElementById('canvas');
  var ctx = canvas.getContext('2d');
  var hotLayer = document.getElementById('hotspots');
  var listEl = document.getElementById('list');
  var detail = document.getElementById('detail');
  var maxSide = 4096;
  var cs = Math.min(1, maxSide / Math.max(A.width, A.height));
  canvas.width = Math.max(1, Math.round(A.width * cs));
  canvas.height = Math.max(1, Math.round(A.height * cs));
  stageEl.style.aspectRatio = A.width + ' / ' + A.height;

  var base = new Image();
  var overlay = new Image();
  var loaded = 0;
  function onLoad() { loaded++; draw(); }
  base.onload = onLoad; overlay.onload = onLoad;
  base.src = data.imageSrc;
  overlay.src = data.overlaySrc;

  var mags = data.magnifiers.map(function (m) { return Object.assign({}, m, { dst: { x: m.dst.x, y: m.dst.y } }); });
  var state = { showMags: true, showHotspots: true, loupe: false, loupePt: null, loupeMag: 3, active: null };

  function dash(style, w) {
    if (style === 'dashed') return [w * 4, w * 2.5];
    if (style === 'dotted') return [0.001, w * 2.2];
    return [];
  }

  function roundRect(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function lensPath(c, m, cx, cy, half) {
    c.beginPath();
    if (m.shape === 'circle') c.arc(cx, cy, half, 0, Math.PI * 2);
    else roundRect(c, cx - half, cy - half, half * 2, half * 2, m.radius);
  }

  function edge(half, ux, uy, shape) {
    if (shape === 'circle') return half;
    var mm = Math.max(Math.abs(ux), Math.abs(uy));
    return mm > 0 ? half / mm : half;
  }

  // Same math as the editor: region = size/mag around source, clamped to the image.
  function drawLens(m, src, dstX, dstY, size, mag) {
    var half = size / 2;
    var region = size / mag;
    var rx = src.x - region / 2, ry = src.y - region / 2;
    var cx0 = Math.max(0, rx), cy0 = Math.max(0, ry);
    var cx1 = Math.min(data.image.width, rx + region), cy1 = Math.min(data.image.height, ry + region);
    ctx.save();
    if (m.shadow) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = size * 0.08 * cs;
      ctx.shadowOffsetY = size * 0.02 * cs;
      lensPath(ctx, m, dstX, dstY, half);
      ctx.fillStyle = m.outsideColor;
      ctx.fill();
      ctx.restore();
    }
    lensPath(ctx, m, dstX, dstY, half);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = m.outsideColor;
    ctx.fillRect(dstX - half, dstY - half, size, size);
    if (cx1 > cx0 && cy1 > cy0 && base.complete && base.naturalWidth) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(base, cx0, cy0, cx1 - cx0, cy1 - cy0,
        dstX - half + (cx0 - rx) * mag, dstY - half + (cy0 - ry) * mag, (cx1 - cx0) * mag, (cy1 - cy0) * mag);
    }
    ctx.restore();
    if (m.borderWidth > 0 && m.borderColor !== 'transparent') {
      lensPath(ctx, m, dstX, dstY, half);
      ctx.lineWidth = m.borderWidth;
      ctx.strokeStyle = m.borderColor;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMagnifier(m) {
    ctx.save();
    ctx.globalAlpha = m.opacity;
    var half = m.size / 2;
    var ih = m.size / m.mag / 2;
    var dx = m.dst.x - m.src.x, dy = m.dst.y - m.src.y, len = Math.hypot(dx, dy);
    ctx.lineCap = 'round';
    if (m.showConnector && m.connectorStyle !== 'none' && len > 0) {
      var ux = dx / len, uy = dy / len;
      var a = edge(ih, ux, uy, m.shape), b = edge(half, ux, uy, m.shape);
      if (a + b < len) {
        ctx.save();
        if (m.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = m.connectorWidth * 2 * cs; }
        ctx.beginPath();
        ctx.setLineDash(dash(m.connectorStyle, m.connectorWidth));
        ctx.moveTo(m.src.x + ux * a, m.src.y + uy * a);
        ctx.lineTo(m.dst.x - ux * b, m.dst.y - uy * b);
        ctx.lineWidth = m.connectorWidth;
        ctx.strokeStyle = m.connectorColor;
        ctx.stroke();
        ctx.restore();
      }
    }
    if (m.showSourceIndicator) {
      ctx.beginPath();
      if (m.shape === 'circle') ctx.arc(m.src.x, m.src.y, ih, 0, Math.PI * 2);
      else roundRect(ctx, m.src.x - ih, m.src.y - ih, ih * 2, ih * 2, Math.min(m.radius / m.mag, ih));
      ctx.lineWidth = Math.max(m.connectorWidth * 0.75, 0.5);
      ctx.strokeStyle = m.connectorColor;
      ctx.stroke();
    }
    drawLens(m, m.src, m.dst.x, m.dst.y, m.size, m.mag);
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = data.background || '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(cs, 0, 0, cs, -A.x * cs, -A.y * cs);
    if (base.complete && base.naturalWidth) ctx.drawImage(base, 0, 0, data.image.width, data.image.height);
    if (overlay.complete && overlay.naturalWidth) ctx.drawImage(overlay, A.x, A.y, A.width, A.height);
    if (state.showMags) mags.forEach(drawMagnifier);
    if (state.loupe && state.loupePt) {
      var size = Math.max(A.width, A.height) * 0.22;
      drawLens({ shape: 'circle', radius: 0, shadow: true, outsideColor: '#e4e4e7', borderColor: '#ffffff', borderWidth: size * 0.02 },
        state.loupePt, state.loupePt.x, state.loupePt.y, size, state.loupeMag);
    }
  }

  function toImage(evt) {
    var r = canvas.getBoundingClientRect();
    return { x: A.x + (evt.clientX - r.left) / r.width * A.width, y: A.y + (evt.clientY - r.top) / r.height * A.height };
  }

  function hitLens(p) {
    for (var i = mags.length - 1; i >= 0; i--) {
      var m = mags[i];
      var half = m.size / 2;
      var dx = p.x - m.dst.x, dy = p.y - m.dst.y;
      var inside = m.shape === 'circle' ? dx * dx + dy * dy <= half * half : Math.abs(dx) <= half && Math.abs(dy) <= half;
      if (inside) return m;
    }
    return null;
  }

  var drag = null;
  canvas.addEventListener('pointerdown', function (e) {
    if (!state.showMags || state.loupe) return;
    var p = toImage(e);
    var m = hitLens(p);
    if (m && m.movable) {
      drag = { m: m, ox: p.x - m.dst.x, oy: p.y - m.dst.y };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      e.preventDefault();
    }
  });
  canvas.addEventListener('pointermove', function (e) {
    var p = toImage(e);
    if (drag) {
      drag.m.dst.x = p.x - drag.ox;
      drag.m.dst.y = p.y - drag.oy;
      draw();
      return;
    }
    if (state.loupe) {
      state.loupePt = p;
      draw();
      return;
    }
    var m = state.showMags ? hitLens(p) : null;
    canvas.style.cursor = m && m.movable ? 'grab' : 'default';
  });
  function endDrag() { if (drag) { drag = null; canvas.style.cursor = 'default'; } }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', function () { if (state.loupe) { state.loupePt = null; draw(); } });

  function pct(v, o, s) { return ((v - o) / s * 100) + '%'; }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  var hotEls = {};
  var listEls = {};

  function select(h, fromList) {
    state.active = h ? h.id : null;
    Object.keys(hotEls).forEach(function (id) {
      hotEls[id].forEach(function (n) { n.classList.toggle('is-active', id === state.active); });
    });
    Object.keys(listEls).forEach(function (id) { listEls[id].classList.toggle('is-active', id === state.active); });
    detail.replaceChildren();
    if (!h) { detail.hidden = true; return; }
    detail.hidden = false;
    var head = el('div', 'detail-head');
    if (h.number) head.appendChild(el('span', 'badge', h.number));
    head.appendChild(el('h2', 'detail-title', h.title || (h.kind === 'marker' ? 'Marker ' + h.number : 'Untitled')));
    var close = el('button', 'detail-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', function () { select(null); });
    head.appendChild(close);
    detail.appendChild(head);
    detail.appendChild(el('p', 'detail-desc', h.description || 'No description.'));
    if (fromList && hotEls[h.id] && hotEls[h.id][0]) hotEls[h.id][0].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  data.hotspots.forEach(function (h) {
    var nodes = [];
    var label = (h.number ? h.number + '. ' : '') + (h.title || 'Annotation');
    if (h.kind === 'label') {
      var box = el('button', 'hot hot-box');
      box.type = 'button';
      box.setAttribute('aria-label', label);
      box.style.left = pct(h.box.x, A.x, A.width);
      box.style.top = pct(h.box.y, A.y, A.height);
      box.style.width = (h.box.width / A.width * 100) + '%';
      box.style.height = (h.box.height / A.height * 100) + '%';
      nodes.push(box);
    }
    var pt = el('button', 'hot hot-point' + (h.kind === 'marker' ? ' hot-marker' : ''));
    pt.type = 'button';
    pt.setAttribute('aria-label', label);
    var s = h.kind === 'marker' ? h.size : Math.max(h.radius * 2, 14);
    pt.style.left = pct(h.point.x, A.x, A.width);
    pt.style.top = pct(h.point.y, A.y, A.height);
    pt.style.width = (s / A.width * 100) + '%';
    pt.style.setProperty('--r', h.kind === 'marker' && h.shape === 'square' ? '18%' : '50%');
    nodes.push(pt);
    nodes.forEach(function (n) {
      n.addEventListener('click', function (e) { e.stopPropagation(); select(h); });
      hotLayer.appendChild(n);
    });
    hotEls[h.id] = nodes;

    var li = el('li');
    var b = el('button', 'list-item');
    b.type = 'button';
    if (h.number) b.appendChild(el('span', 'badge badge-sm', h.number));
    var txt = el('span', 'list-text');
    txt.appendChild(el('span', 'list-title', h.title || (h.kind === 'marker' ? 'Marker ' + h.number : 'Untitled')));
    if (h.description) txt.appendChild(el('span', 'list-desc', h.description));
    b.appendChild(txt);
    b.addEventListener('click', function () { select(h, true); });
    li.appendChild(b);
    listEl.appendChild(li);
    listEls[h.id] = b;
  });
  if (!data.hotspots.length) listEl.appendChild(el('li', 'list-empty', 'This image has no labelled points.'));

  stageEl.addEventListener('click', function (e) { if (e.target === canvas && !drag) select(null); });

  function bindToggle(id, key, after) {
    var b = document.getElementById(id);
    if (!b) return;
    b.setAttribute('aria-pressed', String(state[key]));
    b.addEventListener('click', function () {
      state[key] = !state[key];
      b.setAttribute('aria-pressed', String(state[key]));
      if (after) after();
      draw();
    });
  }
  bindToggle('t-mags', 'showMags');
  bindToggle('t-hot', 'showHotspots', function () { hotLayer.hidden = !state.showHotspots; });
  bindToggle('t-loupe', 'loupe', function () { state.loupePt = null; canvas.style.cursor = state.loupe ? 'zoom-in' : 'default'; });
  var magSel = document.getElementById('loupe-mag');
  if (magSel) magSel.addEventListener('change', function () { state.loupeMag = parseFloat(magSel.value) || 3; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') select(null); });
  if (!mags.length) { var tm = document.getElementById('t-mags'); if (tm) tm.hidden = true; }

  // Fit the figure inside the viewport while keeping the aspect ratio.
  function fit() {
    var v = stageEl.parentElement;
    var ratio = A.width / A.height;
    if (window.innerWidth <= 860) { stageEl.style.width = '100%'; return; }
    var w = v.clientWidth - 48, h = v.clientHeight - 48;
    if (w <= 0 || h <= 0) return;
    stageEl.style.width = (w / h > ratio ? h * ratio : w) + 'px';
  }
  window.addEventListener('resize', fit);
  fit();
  draw();
})();
`;
