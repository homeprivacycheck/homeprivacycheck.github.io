/* Smart home privacy check
 * Static, no backend, no tracking. Everything the visitor answers lives in
 * this tab and in localStorage on their own device, and nowhere else.
 * Content comes from content/*.json, which mirrors the Device Matrix.
 */
(function () {
  'use strict';

  var STORE = 'shpc:v1';
  var app = document.getElementById('app');
  var bar = document.getElementById('bar');

  var UI = null;          // content/ui.json
  var DEVICES = [];       // content/devices.json
  var CONTENT = {};       // content/<id>.json for ready devices
  var S = load();         // visitor state
  var resumePos = S.pos;  // where they were last time
  S.pos = 0;

  /* ---------------- State ---------------- */

  function fresh() {
    return { lang: 'en', large: false, before: null, after: null, selected: [], answers: {}, done: {}, pos: 0, reached: false };
  }
  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORE));
      if (raw && typeof raw === 'object') {
        var s = fresh();
        for (var k in s) if (k in raw) s[k] = raw[k];
        return s;
      }
    } catch (e) { /* private mode or blocked storage: run without saving */ }
    return fresh();
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* ignore */ }
  }
  function clearAll() {
    try { localStorage.removeItem(STORE); } catch (e) { /* ignore */ }
    var keep = { lang: S.lang, large: S.large };
    S = fresh(); S.lang = keep.lang; S.large = keep.large;
    resumePos = 0;
  }

  /* ---------------- Text helpers ---------------- */

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function t(key, vars) {
    var table = UI.strings[S.lang] || {};
    var s = key in table ? table[key] : UI.strings.en[key];
    if (s == null) return key;
    if (vars && typeof s === 'string') {
      s = s.replace(/\{(\w+)\}/g, function (m, k) { return k in vars ? vars[k] : m; });
    }
    return s;
  }
  function L(obj) {
    if (obj == null) return '';
    if (typeof obj === 'string') return obj;
    return obj[S.lang] || obj.en || '';
  }
  function fmtDate(iso) {
    var p = iso.split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    try {
      return d.toLocaleDateString(S.lang, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    } catch (e) { return iso; }
  }
  function device(id) {
    for (var i = 0; i < DEVICES.length; i++) if (DEVICES[i].id === id) return DEVICES[i];
    return null;
  }

  /* ---------------- Logic ---------------- */

  function matches(cond, answers) {
    if (!cond) return true;
    for (var k in cond) {
      if (cond[k].indexOf(answers[k]) === -1) return false;
    }
    return true;
  }
  function answersFor(id) { return S.answers[id] || (S.answers[id] = {}); }
  function stepsFor(id) {
    var c = CONTENT[id], a = answersFor(id);
    return c.steps.filter(function (s) { return matches(s.showIf, a); });
  }
  function notesFor(id) {
    var c = CONTENT[id], a = answersFor(id);
    return (c.notes || []).filter(function (n) { return matches(n.showIf, a); });
  }
  function isDone(id, stepId) { return !!(S.done[id] && S.done[id][stepId]); }
  function readySelected() {
    return S.selected.filter(function (id) { return CONTENT[id]; });
  }
  function counts() {
    var n = 0, done = 0;
    readySelected().forEach(function (id) {
      stepsFor(id).forEach(function (s) { n++; if (isDone(id, s.id)) done++; });
    });
    return { n: n, done: done };
  }
  function deviceHasOpenSteps(id) {
    if (!CONTENT[id]) return false;
    return stepsFor(id).some(function (s) { return !isDone(id, s.id); });
  }

  function screens() {
    var list = [{ type: 'welcome' }, { type: 'before' }, { type: 'devices' }];
    readySelected().forEach(function (id) {
      CONTENT[id].questions.forEach(function (q, i) {
        list.push({ type: 'question', device: id, index: i });
      });
      list.push({ type: 'learn', device: id });
    });
    list.push({ type: 'checklist' });
    return list;
  }

  /* ---------------- Navigation ---------------- */

  function go(pos, opts) {
    opts = opts || {};
    var list = screens();
    S.pos = Math.max(0, Math.min(pos, list.length - 1));
    if (list[S.pos].type === 'checklist') S.reached = true;
    save();
    if (!opts.fromHistory) {
      try { history.pushState({ pos: S.pos }, ''); } catch (e) { /* file:// */ }
    }
    render(true);
  }
  window.addEventListener('popstate', function (e) {
    if (!UI) return;
    var pos = e.state && typeof e.state.pos === 'number' ? e.state.pos : 0;
    go(pos, { fromHistory: true });
  });

  /* ---------------- Icons and floor plan ---------------- */

  var GLYPHS = {
    speaker: '<ellipse cx="0" cy="-4.2" rx="5" ry="1.9"/><path d="M-5 -4.2v8.2c0 1.05 2.24 1.9 5 1.9s5-.85 5-1.9v-8.2"/><path d="M-2.6 2.2c.8.3 1.7.45 2.6.45s1.8-.15 2.6-.45"/>',
    doorbell: '<rect x="-3.6" y="-6.4" width="7.2" height="12.8" rx="2.2"/><circle cx="0" cy="2" r="1.7"/><path d="M-1.4 -3.4h2.8"/>',
    vacuum: '<circle cx="0" cy="0" r="5.8"/><path d="M-3.6 1.6h7.2"/><circle cx="0" cy="-2.2" r="1.2"/>',
    fridge: '<rect x="-4.2" y="-6.4" width="8.4" height="12.8" rx="1.3"/><path d="M-4.2 -1.4h8.4M-2.2 -4.6v1.6M-2.2 .6v2.2"/>'
  };
  function glyphIcon(name) {
    return '<svg viewBox="-9 -9 18 18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">' + GLYPHS[name] + '</svg>';
  }
  var HOUSE = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 11 12 4.5 20 11v9H4z"/><circle cx="12" cy="14.5" r="2.1" fill="#C8401E" stroke="none"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var CHECK_SMALL = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  /* Corners of the Roomba's route, rounded so it turns the way a robot vacuum does. */
  function roundedRoute(pts, r) {
    function f(n) { return Math.round(n * 100) / 100; }
    var d = 'M' + pts[0][0] + ' ' + pts[0][1];
    for (var i = 1; i < pts.length - 1; i++) {
      var a = pts[i - 1], b = pts[i], c = pts[i + 1];
      var l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      var k = Math.min(r, l1 / 2, l2 / 2);
      d += ' L' + f(b[0] + (a[0] - b[0]) * k / l1) + ' ' + f(b[1] + (a[1] - b[1]) * k / l1) +
        ' Q' + b[0] + ' ' + b[1] + ' ' + f(b[0] + (c[0] - b[0]) * k / l2) + ' ' + f(b[1] + (c[1] - b[1]) * k / l2);
    }
    var z = pts[pts.length - 1];
    return d + ' L' + z[0] + ' ' + z[1];
  }
  var ROOMBA_ROUTE = roundedRoute([
    [256, 212], [256, 146], [304, 146], [304, 34], [146, 34], [146, 108], [40, 108], [40, 40],
    [112, 40], [112, 88], [318, 88], [318, 158], [248, 158], [248, 212], [256, 212]
  ], 8);
  var roombaFrame = null;

  function playRoomba() {
    var plan = document.getElementById('plan');
    if (!plan || roombaFrame) return;
    var route = plan.querySelector('#roomba-route');
    var trail = plan.querySelector('#roomba-trail');
    var bot = plan.querySelector('.marker.roams');
    if (!route || !trail || !bot) return;
    var glyph = bot.querySelector('.glyph');
    var len = route.getTotalLength();
    trail.style.transition = 'none';
    trail.style.opacity = '1';

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      trail.style.strokeDashoffset = '0';
      setTimeout(function () { trail.style.transition = 'opacity 1.2s'; trail.style.opacity = '0'; }, 2500);
      return;
    }

    var duration = 10000, start = null;
    function frame(now) {
      if (!document.body.contains(bot)) { roombaFrame = null; return; } // plan was redrawn
      if (start === null) start = now;
      var p = Math.min(1, (now - start) / duration);
      var d = p * len;
      var pt = route.getPointAtLength(d);
      var ahead = route.getPointAtLength(Math.min(len, d + 1.5));
      bot.setAttribute('transform', 'translate(' + pt.x.toFixed(2) + ' ' + pt.y.toFixed(2) + ')');
      if (ahead.x !== pt.x || ahead.y !== pt.y) {
        var angle = Math.atan2(ahead.y - pt.y, ahead.x - pt.x) * 180 / Math.PI + 90; // glyph's front faces up
        glyph.setAttribute('transform', 'rotate(' + angle.toFixed(1) + ')');
      }
      trail.style.strokeDashoffset = String(1 - p);
      if (p < 1) {
        roombaFrame = requestAnimationFrame(frame);
      } else {
        roombaFrame = null;
        glyph.removeAttribute('transform');
        trail.style.transition = 'opacity 1.4s';
        trail.style.opacity = '0';
      }
    }
    roombaFrame = requestAnimationFrame(frame);
  }

  /* An architectural plan drawn to one scale (1 unit is about 3 cm): solid
     walls, window symbols set into the walls, door leaves with their swings,
     tile in the wet rooms, and furniture sized like the real thing. Drawn in
     layers so nothing crosses a room label: floors, furniture, doors, walls,
     windows, the Roomba route, labels with a paper halo, then the markers. */
  function floorPlan(mode) {
    var ink = '#1D1B17', mute = '#A39B8B', paper = '#FBF8F1', stamp = '#C8401E', tint = '#F1EBDF';
    var s = '';
    s += '<svg viewBox="0 0 340 240" role="img" aria-hidden="true">';

    // floors: tile in the kitchen, entry, and bath; faint boards in the living room and bedroom
    s += '<defs>';
    s += '<pattern id="fp-tile" width="11" height="11" patternUnits="userSpaceOnUse"><path d="M11 0V11H0" fill="none" stroke="#EDE7DA" stroke-width=".55"/></pattern>';
    s += '<pattern id="fp-tile-s" width="6.5" height="6.5" patternUnits="userSpaceOnUse"><path d="M6.5 0V6.5H0" fill="none" stroke="#EDE7DA" stroke-width=".45"/></pattern>';
    s += '<pattern id="fp-wood" width="48" height="7" patternUnits="userSpaceOnUse"><path d="M0 7H48M18 0V3.5M42 3.5V7" fill="none" stroke="#EFE9DD" stroke-width=".6"/></pattern>';
    s += '</defs>';
    s += '<rect x="10" y="10" width="118" height="120" fill="url(#fp-tile)"/>';
    s += '<rect x="10" y="130" width="96" height="100" fill="url(#fp-tile)"/>';
    s += '<rect x="106" y="130" width="68" height="100" fill="url(#fp-tile-s)"/>';
    s += '<rect x="128" y="10" width="202" height="120" fill="url(#fp-wood)"/>';
    s += '<rect x="174" y="130" width="156" height="100" fill="url(#fp-wood)"/>';

    // furniture
    s += '<g stroke="' + mute + '" stroke-width="1" stroke-linejoin="round" stroke-linecap="round">';
    // kitchen: L-shaped counter with a double sink under the window, a four-burner range, the fridge, a table for four
    s += '<path fill="' + tint + '" d="M10 10H116V26H26V92H10Z"/>';
    s += '<rect fill="' + paper + '" x="46.5" y="13" width="12.5" height="10" rx="2"/><rect fill="' + paper + '" x="61" y="13" width="12.5" height="10" rx="2"/>';
    s += '<rect fill="' + paper + '" x="11.5" y="38" width="13" height="27" rx="1"/>';
    s += '<g fill="none"><circle cx="15" cy="44.5" r="2.4"/><circle cx="21" cy="44.5" r="2.4"/><circle cx="15" cy="58.5" r="2.4"/><circle cx="21" cy="58.5" r="2.4"/></g>';
    s += '<rect fill="' + tint + '" x="10" y="94" width="20" height="22" rx="1"/><path fill="none" d="M27 94V116"/>';
    s += '<g fill="' + paper + '"><rect x="64" y="46.5" width="10" height="6" rx="1.5"/><rect x="78" y="46.5" width="10" height="6" rx="1.5"/><rect x="64" y="75.5" width="10" height="6" rx="1.5"/><rect x="78" y="75.5" width="10" height="6" rx="1.5"/>';
    s += '<rect x="60" y="53" width="32" height="21" rx="2"/></g>';
    // living room: rug, coffee table, three-seat sofa, armchair, TV on a low console
    s += '<rect fill="none" stroke-width=".8" x="196" y="40" width="100" height="54" rx="1"/><rect fill="none" stroke-width=".5" x="199.5" y="43.5" width="93" height="47"/>';
    s += '<rect fill="' + paper + '" x="224" y="50" width="44" height="22" rx="3"/>';
    s += '<rect fill="' + paper + '" x="196" y="100" width="90" height="26" rx="3.5"/><path fill="none" d="M204 100V119H278V100M228 100V119M253 100V119"/>';
    s += '<rect fill="' + paper + '" x="152" y="50" width="23" height="24" rx="3.5"/><path fill="none" d="M159 50V74M159 55.5H175M159 68.5H175"/>';
    s += '<rect fill="' + tint + '" x="214" y="10" width="64" height="8"/><rect fill="' + mute + '" stroke="none" x="224" y="18.6" width="44" height="2" rx=".6"/>';
    s += '<circle fill="' + paper + '" cx="292.5" cy="112" r="5.5"/><path fill="none" stroke-width=".8" d="M292.5 112l-3-3.6M292.5 112l3.4-2.8M292.5 112l.4 4.2M292.5 112l-4 1.6"/>'; // potted plant
    // entry: bench and a closet with sliding doors
    s += '<rect fill="' + paper + '" x="90" y="142" width="14" height="34" rx="1.5"/>';
    s += '<rect fill="' + tint + '" x="54" y="207" width="50" height="23"/><path fill="none" d="M56 208.5H80M78 211H102"/><path fill="none" stroke-dasharray="1.2 2.2" d="M56 220H102"/>';
    // bath: tub, vanity with basin, toilet
    s += '<rect fill="' + paper + '" x="106" y="130" width="68" height="30"/><rect fill="none" x="110.5" y="134" width="59" height="22" rx="9"/><circle fill="none" cx="162" cy="145" r="1.4"/>';
    s += '<rect fill="' + tint + '" x="106" y="166" width="17" height="26"/><ellipse fill="' + paper + '" cx="114.5" cy="179" rx="5" ry="7.5"/>';
    s += '<rect fill="' + tint + '" x="106" y="199" width="9" height="18" rx="1"/><ellipse fill="' + paper + '" cx="123.5" cy="208" rx="8.5" ry="6.5"/><ellipse fill="none" cx="124.5" cy="208" rx="5.5" ry="4.2"/>';
    // bedroom: queen bed with pillows and a turned-back duvet, dresser, Roomba dock
    s += '<rect fill="' + paper + '" x="268" y="170" width="62" height="54" rx="2"/><rect fill="' + tint + '" x="325" y="170" width="5" height="54"/>';
    s += '<rect fill="' + paper + '" x="309" y="174.5" width="13" height="21" rx="3.5"/><rect fill="' + paper + '" x="309" y="198.5" width="13" height="21" rx="3.5"/>';
    s += '<path fill="none" d="M300 170V224M294 170V224"/>';
    s += '<rect fill="' + tint + '" x="176" y="142" width="15" height="40"/><path fill="none" d="M176 155.3H191M176 168.6H191"/>';
    s += '<rect fill="' + tint + '" x="249" y="225" width="14" height="5" rx="1"/>';
    s += '</g>';

    // doors: the leaf drawn open at 90 degrees and the arc it sweeps
    s += '<g fill="none" stroke="' + ink + '" stroke-linecap="round">';
    s += '<path stroke-width=".7" stroke-opacity=".45" d="M10 176A34 34 0 0 1 44 210M296 131.75A30 30 0 0 0 326 161.75M172.25 192A28 28 0 0 0 144.25 220"/>';
    s += '<path stroke-width="1.6" d="M10 210H44M326 131.75V161.75M172.25 220H144.25"/>';
    s += '</g>';

    // walls: 6-unit exterior, 3.5-unit interior, openings left where doors and passages are
    s += '<g fill="none" stroke="' + ink + '" stroke-linejoin="miter">';
    s += '<path stroke-width="6" d="M7 176V7H333V233H7V210"/>';
    s += '<path stroke-width="3.5" d="M10 130H42M94 130H296M326 130H330M106 130V230M174 130V192M174 220V230M128 10V56"/>';
    s += '</g>';

    // windows: frame lines at both faces of the wall, glass line through the middle
    function winH(x1, x2, y) {
      return '<rect x="' + x1 + '" y="' + y + '" width="' + (x2 - x1) + '" height="6" fill="' + paper + '"/>' +
        '<path d="M' + x1 + ' ' + (y + .4) + 'H' + x2 + 'M' + x1 + ' ' + (y + 3) + 'H' + x2 + 'M' + x1 + ' ' + (y + 5.6) + 'H' + x2 + '"/>';
    }
    function winV(y1, y2, x) {
      return '<rect x="' + x + '" y="' + y1 + '" width="6" height="' + (y2 - y1) + '" fill="' + paper + '"/>' +
        '<path d="M' + (x + .4) + ' ' + y1 + 'V' + y2 + 'M' + (x + 3) + ' ' + y1 + 'V' + y2 + 'M' + (x + 5.6) + ' ' + y1 + 'V' + y2 + '"/>';
    }
    s += '<g stroke="' + ink + '" stroke-width=".7">';
    s += winH(36, 84, 4) + winH(144, 196, 4) + winV(30, 100, 330) + winH(186, 236, 230) + winH(128, 152, 230);
    s += '</g>';

    // The Roomba's cleaning route: out of the bedroom, around the living room, a loop of the kitchen
    // table, back across the rug, and home to the dock. It keeps to open floor and away from the labels.
    if (device('roomba')) {
      s += '<path id="roomba-route" d="' + ROOMBA_ROUTE + '" fill="none" stroke="' + mute + '" stroke-width="1.1" stroke-dasharray="1.4 3.4" stroke-linecap="round" opacity=".8"/>';
      s += '<path id="roomba-trail" d="' + ROOMBA_ROUTE + '" pathLength="1" fill="none" stroke="#7A7262" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1" stroke-dashoffset="1" opacity="0"/>';
    }

    // labels sit on open floor, each with a paper halo
    s += '<text class="room-label" text-anchor="middle" x="76" y="123">' + esc(t('room_kitchen')) + '</text>';
    s += '<text class="room-label" text-anchor="middle" x="178" y="25">' + esc(t('room_living')) + '</text>';
    s += '<text class="room-label" text-anchor="middle" x="64" y="192">' + esc(t('room_entry')) + '</text>';
    s += '<text class="room-label" text-anchor="middle" x="141" y="183">' + esc(t('room_bath')) + '</text>';
    s += '<text class="room-label" text-anchor="middle" x="210" y="215">' + esc(t('room_bedroom')) + '</text>';

    // markers
    DEVICES.forEach(function (d) {
      var x = d.marker[0], y = d.marker[1];
      var ready = !!CONTENT[d.id];
      var sel = S.selected.indexOf(d.id) !== -1;
      var roams = d.id === 'roomba';
      var g = '<g class="marker' + (ready ? ' ready' : '') + (roams ? ' roams' : '') + '" data-dev="' + d.id + '" transform="translate(' + x + ' ' + y + ')">';
      var ring, fill, glyph;
      if (mode === 'pick') {
        fill = sel ? ink : paper;
        glyph = sel ? paper : (ready ? ink : mute);
        ring = '<circle r="13" fill="' + fill + '" stroke="' + (ready ? ink : mute) + '" stroke-width="1.6"' + (ready ? '' : ' stroke-dasharray="2.5 2.5"') + '/>';
        g += ring;
        if (ready || roams) g += '<circle r="20" fill="transparent"/>'; // larger hit area
      } else {
        var active = sel && ready;
        var open = active && deviceHasOpenSteps(d.id);
        if (open) g += '<circle class="halo" r="21" fill="' + stamp + '"/>';
        g += '<circle r="13" fill="' + paper + '" stroke="' + (open ? stamp : (active ? ink : mute)) + '" stroke-width="' + (open ? 2 : 1.6) + '"' + (active ? '' : ' stroke-dasharray="2.5 2.5"') + '/>';
        glyph = active ? ink : mute;
        if (roams) g += '<circle r="20" fill="transparent"/>';
      }
      g += '<g class="glyph" fill="none" stroke="' + glyph + '" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' + GLYPHS[d.glyph] + '</g>';
      g += '</g>';
      s += g;
    });
    s += '</svg>';
    return s;
  }

  function planCaption() {
    return '<figcaption class="plan-caption">' + esc(t('plan_caption')) + ' ' + esc(t('plan_roomba')) + '</figcaption>';
  }

  /* ---------------- Header ---------------- */

  // Stack the name on two lines like a masthead: "Smart home / privacy check"
  function markText(title) {
    var words = title.split(' ');
    // Pick the break that keeps the longer line as short as possible (works for any language).
    var cut = 1, best = Infinity;
    for (var i = 1; i < words.length; i++) {
      var longest = Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length);
      if (longest < best) { best = longest; cut = i; }
    }
    return '<span>' + esc(words.slice(0, cut).join(' ')) + '</span><span>' + esc(words.slice(cut).join(' ')) + '</span>';
  }

  function renderBar() {
    var opts = UI.languages.map(function (l) {
      return '<option value="' + l.code + '"' + (l.code === S.lang ? ' selected' : '') + (l.ready ? '' : ' disabled title="' + esc(t('coming_soon_lang')) + '"') + '>' + esc(l.label) + '</option>';
    }).join('');
    bar.innerHTML =
      '<a class="mark" href="./" data-act="home">' + HOUSE + '<span class="mark-text">' + markText(t('title')) + '</span></a>' +
      '<div class="tools">' +
        '<label class="sr-only" for="lang">' + esc(t('language')) + '</label>' +
        '<select class="pill" id="lang">' + opts + '</select>' +
        '<button type="button" class="pill" id="aa" aria-pressed="' + S.large + '" title="' + esc(t('large_text')) + '"><span aria-hidden="true">Aa</span><span class="sr-only">' + esc(t('large_text')) + '</span></button>' +
      '</div>';
  }

  /* ---------------- Screens ---------------- */

  function navFoot(nextLabel, opts) {
    opts = opts || {};
    return '<nav class="foot">' +
      '<button type="button" class="btn btn-ghost" data-act="back">' + esc(t('back')) + '</button>' +
      '<button type="button" class="btn btn-primary" data-act="next">' + esc(nextLabel || t('next')) + ' <span class="arrow" aria-hidden="true">&rarr;</span></button>' +
    '</nav>';
  }

  function radioList(name, options, current) {
    return '<div class="answers" role="radiogroup" aria-labelledby="h">' + options.map(function (o) {
      var on = String(current) === String(o.value);
      return '<label class="answer' + (on ? ' is-on' : '') + '">' +
        '<input type="radio" name="' + name + '" value="' + esc(o.value) + '"' + (on ? ' checked' : '') + '>' +
        '<span class="dot" aria-hidden="true"></span><span>' + esc(o.label) + '</span></label>';
    }).join('') + '</div>';
  }

  function scaleOptions() {
    return t('scale').map(function (label, i) { return { value: i + 1, label: label }; });
  }

  function screenWelcome() {
    var hasProgress = S.reached || resumePos > 0;
    return '<main class="screen welcome">' +
      '<h1 id="h" tabindex="-1">' + esc(t('welcome_title')) + '</h1>' +
      '<p class="lede">' + esc(t('welcome_body')) + '</p>' +
      '<ul class="promises">' +
        '<li>' + esc(t('promise_free')) + '</li>' +
        '<li>' + esc(t('promise_private')) + '</li>' +
        '<li>' + esc(t('promise_sources')) + '</li>' +
      '</ul>' +
      '<nav class="foot">' +
        (hasProgress
          ? '<button type="button" class="btn btn-primary btn-wide" data-act="resume">' + esc(t(S.reached ? 'resume' : 'resume_mid')) + ' <span class="arrow" aria-hidden="true">&rarr;</span></button>' +
            '<button type="button" class="btn btn-ghost" data-act="reset">' + esc(t('start_over')) + '</button>'
          : '<button type="button" class="btn btn-primary btn-wide" data-act="next">' + esc(t('start')) + ' <span class="arrow" aria-hidden="true">&rarr;</span></button>') +
      '</nav>' +
      siteFoot() +
    '</main>';
  }

  function screenBefore() {
    return '<main class="screen">' +
      '<p class="kicker">' + esc(t('before_kicker')) + '</p>' +
      '<h1 id="h" tabindex="-1">' + esc(t('before_title')) + '</h1>' +
      '<p class="context">' + esc(t('before_context')) + '</p>' +
      radioList('before', scaleOptions(), S.before) +
      '<p class="error" role="alert" hidden></p>' +
      navFoot() +
    '</main>';
  }

  function screenDevices() {
    var tiles = DEVICES.map(function (d) {
      var ready = !!CONTENT[d.id];
      if (!ready) {
        return '<div class="answer soon" data-soon="' + d.id + '">' +
          '<span class="box" aria-hidden="true"></span>' +
          '<span>' + esc(L(d.name)) + '<span class="sub">' + esc(L(d.examples)) + '</span>' +
          '<span class="soon-tag">' + esc(t('coming_soon')) + '</span></span></div>';
      }
      var on = S.selected.indexOf(d.id) !== -1;
      return '<label class="answer' + (on ? ' is-on' : '') + '">' +
        '<input type="checkbox" name="dev" value="' + d.id + '"' + (on ? ' checked' : '') + '>' +
        '<span class="box" aria-hidden="true">' + CHECK_SMALL + '</span>' +
        '<span>' + esc(L(d.name)) + '<span class="sub">' + esc(L(d.examples)) + '</span></span></label>';
    }).join('');
    return '<main class="screen">' +
      '<p class="kicker">' + esc(t('devices_kicker')) + '</p>' +
      '<h1 id="h" tabindex="-1">' + esc(t('devices_title')) + '</h1>' +
      '<figure class="plan pick"><div id="plan">' + floorPlan('pick') + '</div>' + planCaption() + '</figure>' +
      '<p class="context" style="border:0;padding-top:0;margin-top:1rem">' + esc(t('devices_context')) + '</p>' +
      '<div class="answers" style="margin-top:.8rem" role="group" aria-labelledby="h">' + tiles + '</div>' +
      '<p class="soon-note" id="soon-note" aria-live="polite" hidden></p>' +
      '<p class="error" role="alert" hidden></p>' +
      navFoot() +
    '</main>';
  }

  function meter(id, current) {
    var total = CONTENT[id].questions.length + 1;
    var s = '<div class="meter" aria-hidden="true">';
    for (var i = 0; i < total; i++) s += '<i' + (i <= current ? ' class="on"' : '') + '></i>';
    return s + '</div>';
  }

  function screenQuestion(sc) {
    var d = device(sc.device), c = CONTENT[sc.device], q = c.questions[sc.index];
    var a = answersFor(sc.device);
    var opts = q.options.map(function (o) { return { value: o.value, label: L(o.label) }; });
    return meter(sc.device, sc.index) +
      '<main class="screen">' +
      '<p class="kicker">' + glyphIcon(d.glyph) + esc(t('q_kicker', { device: L(d.short), n: sc.index + 1, total: c.questions.length })) + '</p>' +
      '<h1 id="h" tabindex="-1">' + esc(L(q.prompt)) + '</h1>' +
      (q.context ? '<p class="context">' + esc(L(q.context)) + '</p>' : '') +
      radioList('q', opts, a[q.id]) +
      '<p class="error" role="alert" hidden></p>' +
      navFoot() +
    '</main>';
  }

  function sourceLinks(ids, c) {
    return ids.map(function (id) {
      var src = c.sources[id];
      return '<a href="' + esc(src.url) + '" target="_blank" rel="noopener noreferrer">' + esc(src.label) + '</a>';
    }).join('; ');
  }

  function screenLearn(sc) {
    var d = device(sc.device), c = CONTENT[sc.device];
    var ids = readySelected();
    var last = ids.indexOf(sc.device) === ids.length - 1;
    var list = function (items) { return '<ul>' + items.map(function (x) { return '<li>' + esc(L(x)) + '</li>'; }).join('') + '</ul>'; };
    return meter(sc.device, c.questions.length) +
      '<main class="screen">' +
      '<p class="kicker">' + glyphIcon(d.glyph) + esc(L(d.name)) + '</p>' +
      '<h1 id="h" tabindex="-1">' + esc(t('learn_title', { device: L(d.short) })) + '</h1>' +
      '<section class="learn-block"><h2>' + esc(t('picks_up')) + '</h2>' + list(c.collects.picks_up) + '</section>' +
      '<section class="learn-block"><h2>' + esc(t('goes_to')) + '</h2>' + list(c.collects.goes_to) + '</section>' +
      '<p class="source-line">' + esc(t('sources')) + ': ' + sourceLinks(c.collects.sources, c) + '</p>' +
      navFoot(last ? t('see_checklist') : t('next_device')) +
    '</main>';
  }

  function stepHTML(id, step, c) {
    var key = 'c-' + id + '-' + step.id;
    var checked = isDone(id, step.id);
    var body = '';
    if (step.defaultOn) body += '<span class="stamp">' + esc(t('on_by_default')) + '</span>';
    if (step.habit) body += '<span class="tag-habit">' + esc(t('habit')) + '</span>';
    if (step.path) {
      body += '<p class="path">' + step.path.map(function (p, i) {
        return (i ? '<span class="sep" aria-hidden="true"></span><span class="sr-only">, </span>' : '') + '<b class="crumb">' + esc(typeof p === 'string' ? p : L(p)) + '</b>';
      }).join('') + '</p>';
    } else if (step.say) {
      body += '<p class="path"><span class="lbl">' + esc(t('say')) + '</span><b>"' + esc(L(step.say)) + '"</b></p>';
    } else if (step.where) {
      body += '<p class="path"><span class="lbl">' + esc(t('where')) + '</span><b>' + esc(L(step.where)) + '</b></p>';
    }
    if (step.action) body += '<p class="action">' + esc(L(step.action)) + '</p>';
    body += '<p class="why">' + esc(L(step.why)) + '</p>';
    if (step.unconfirmedLabel) body += '<p class="unconfirmed">' + esc(t('unconfirmed')) + '</p>';
    var src = c.sources[step.source];
    if (src) {
      body += '<p class="meta">' + esc(t('source')) + ': <a href="' + esc(src.url) + '" target="_blank" rel="noopener noreferrer">' + esc(src.label) + '</a></p>';
    }
    return '<li class="item">' +
      '<input type="checkbox" class="tick-input" id="' + key + '" data-dev="' + id + '" data-step="' + step.id + '"' + (checked ? ' checked' : '') + '>' +
      '<label class="tick" for="' + key + '"><span class="box" aria-hidden="true">' + CHECK + '</span><span class="item-title">' + esc(L(step.title)) + '</span></label>' +
      '<div class="item-body">' + body + '</div>' +
    '</li>';
  }

  function progressHTML() {
    var k = counts();
    if (k.n && k.done === k.n) return '<p class="all-done">' + esc(t('check_all_done', { n: k.n })) + '</p>';
    return '<p class="progress-line"><strong>' + esc(t('check_progress', { done: k.done, n: k.n })) + '</strong></p>';
  }

  function afterHTML() {
    var out = '<section class="after">' +
      '<p class="kicker">' + esc(t('after_kicker')) + '</p>' +
      '<h2 id="after-h">' + esc(t('after_title')) + '</h2>' +
      radioList('after', scaleOptions(), S.after).replace('aria-labelledby="h"', 'aria-labelledby="after-h"') +
      '<div id="after-result" aria-live="polite">' + afterResult() + '</div>' +
    '</section>';
    return out;
  }
  function afterResult() {
    if (!S.after || !S.before) return '';
    var sc = t('scale');
    return '<p class="after-result">' + esc(t('after_result', { before: sc[S.before - 1], after: sc[S.after - 1] })) +
      '<small>' + esc(t('after_private')) + '</small></p>';
  }

  function screenChecklist() {
    var ids = readySelected();
    var k = counts();
    var title = ids.length === 1
      ? t('check_title_one', { n: k.n, device: L(device(ids[0]).short) })
      : t('check_title_many', { n: k.n });
    var sections = ids.map(function (id) {
      var d = device(id), c = CONTENT[id];
      var notes = notesFor(id).map(function (n) {
        var src = c.sources[n.source];
        return '<div class="note"><p>' + esc(L(n.text)) + '</p>' +
          (src ? '<p class="meta">' + esc(t('source')) + ': <a href="' + esc(src.url) + '" target="_blank" rel="noopener noreferrer">' + esc(src.label) + '</a></p>' : '') +
        '</div>';
      }).join('');
      return '<section class="device-section">' +
        '<h2>' + glyphIcon(d.glyph) + esc(L(d.name)) + '</h2>' +
        '<p class="checked-line">' + esc(t('checked', { date: fmtDate(c.checked) })) + '</p>' + notes +
        '<ul class="items">' + stepsFor(id).map(function (s) { return stepHTML(id, s, c); }).join('') + '</ul>' +
      '</section>';
    }).join('');

    return '<main class="screen">' +
      '<p class="kicker">' + esc(t('check_kicker')) + '</p>' +
      '<h1 id="h" tabindex="-1">' + esc(title) + '</h1>' +
      '<div id="progress">' + progressHTML() + '</div>' +
      '<figure class="plan"><div id="plan">' + floorPlan('status') + '</div>' + planCaption() + '</figure>' +
      '<p class="legend" id="legend"' + (k.done === k.n ? ' hidden' : '') + '><i aria-hidden="true"></i>' + esc(t('legend')) + '</p>' +
      '<p class="help">' + esc(t('check_help')) + '</p>' +
      sections +
      afterHTML() +
      '<div class="actions">' +
        '<button type="button" class="btn btn-primary" data-act="print">' + esc(t('print')) + '</button>' +
        '<button type="button" class="btn btn-secondary" data-act="share">' + esc(t('share')) + '</button>' +
        '<button type="button" class="btn btn-ghost" data-act="reset">' + esc(t('start_over')) + '</button>' +
      '</div>' +
      siteFoot(true) +
    '</main>';
  }

  function siteFoot(withSaved) {
    return '<footer class="site-foot">' +
      '<p>' + esc(t('footer')) + '</p>' +
      (withSaved ? '<p class="saved-note">' + esc(t('saved_note')) + '</p>' : '') +
    '</footer>';
  }

  /* ---------------- Render ---------------- */

  function applyDocument() {
    var lang = null;
    UI.languages.forEach(function (l) { if (l.code === S.lang) lang = l; });
    document.documentElement.lang = S.lang;
    document.documentElement.dir = lang ? lang.dir : 'ltr';
    document.documentElement.classList.toggle('large', !!S.large);
    document.title = t('title');
    var draft = document.getElementById('draft');
    if (draft) {
      draft.hidden = !(lang && lang.draft);
      draft.textContent = lang && lang.draft ? t('draft_note') : '';
    }
  }

  function render(moveFocus) {
    applyDocument();
    renderBar();
    var sc = screens()[S.pos];
    var html;
    switch (sc.type) {
      case 'welcome': html = screenWelcome(); break;
      case 'before': html = screenBefore(); break;
      case 'devices': html = screenDevices(); break;
      case 'question': html = screenQuestion(sc); break;
      case 'learn': html = screenLearn(sc); break;
      default: html = screenChecklist();
    }
    app.innerHTML = html;
    if (moveFocus) {
      window.scrollTo(0, 0);
      var h = document.getElementById('h');
      if (h) h.focus({ preventScroll: true });
    }
  }

  function showError(msg) {
    var el = app.querySelector('.error');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
  }
  function hideError() {
    var el = app.querySelector('.error');
    if (el) el.hidden = true;
  }

  function validateAndNext() {
    var sc = screens()[S.pos];
    if (sc.type === 'before' && !S.before) return showError(t('error_pick'));
    if (sc.type === 'devices' && !readySelected().length) return showError(t('error_device'));
    if (sc.type === 'question') {
      var q = CONTENT[sc.device].questions[sc.index];
      if (!answersFor(sc.device)[q.id]) return showError(t('error_pick'));
    }
    go(S.pos + 1);
  }

  function refreshChecklistBits() {
    var k = counts();
    var p = document.getElementById('progress');
    if (p) p.innerHTML = progressHTML();
    var plan = document.getElementById('plan');
    if (plan) plan.innerHTML = floorPlan('status');
    var lg = document.getElementById('legend');
    if (lg) lg.hidden = k.done === k.n;
  }

  function toggleDevice(id) {
    var i = S.selected.indexOf(id);
    if (i === -1) S.selected.push(id); else S.selected.splice(i, 1);
    // keep selection in the order devices are listed
    S.selected.sort(function (a, b) { return DEVICES.indexOf(device(a)) - DEVICES.indexOf(device(b)); });
    save();
  }

  /* ---------------- Events ---------------- */

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (el) {
      var act = el.getAttribute('data-act');
      if (act === 'home') { e.preventDefault(); go(0); return; }
      if (act === 'next') { validateAndNext(); return; }
      if (act === 'back') { if (S.pos > 0) go(S.pos - 1); return; }
      if (act === 'resume') {
        var list = screens();
        go(S.reached ? list.length - 1 : Math.min(resumePos, list.length - 1));
        return;
      }
      if (act === 'reset') {
        if (window.confirm(t('reset_confirm'))) { clearAll(); save(); go(0); }
        return;
      }
      if (act === 'print') { window.print(); return; }
      if (act === 'share') {
        var url = location.origin + location.pathname;
        if (navigator.share) {
          navigator.share({ title: t('title'), url: url }).catch(function () {});
        } else if (navigator.clipboard) {
          navigator.clipboard.writeText(url).then(function () {
            el.textContent = t('share_copied');
            setTimeout(function () { el.textContent = t('share'); }, 2000);
          });
        }
        return;
      }
    }
    if (e.target.id === 'aa' || e.target.closest('#aa')) {
      S.large = !S.large; save();
      document.documentElement.classList.toggle('large', S.large);
      document.getElementById('aa').setAttribute('aria-pressed', String(S.large));
      return;
    }
    var bot = e.target.closest('.plan .marker.roams');
    if (bot && !(bot.classList.contains('ready') && bot.closest('.plan.pick'))) { playRoomba(); return; }
    var marker = e.target.closest('.plan.pick .marker.ready');
    if (marker) {
      var id = marker.getAttribute('data-dev');
      toggleDevice(id);
      var input = app.querySelector('input[name="dev"][value="' + id + '"]');
      if (input) { input.checked = S.selected.indexOf(id) !== -1; input.closest('.answer').classList.toggle('is-on', input.checked); }
      document.getElementById('plan').innerHTML = floorPlan('pick');
      hideError();
      if (marker.classList.contains('roams')) playRoomba(); // once Roomba has a checklist, a tap selects it and still drives
      return;
    }
    var soon = e.target.closest('[data-soon]');
    if (soon) {
      var note = document.getElementById('soon-note');
      var d = device(soon.getAttribute('data-soon'));
      note.textContent = L(d.name) + ': ' + t('coming_soon_note');
      note.hidden = false;
    }
  });

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id === 'lang') {
      S.lang = el.value; save(); render(false); return;
    }
    if (el.type === 'radio') {
      var group = app.querySelectorAll('input[name="' + el.name + '"]');
      Array.prototype.forEach.call(group, function (r) { r.closest('.answer').classList.toggle('is-on', r.checked); });
      hideError();
      var sc = screens()[S.pos];
      if (el.name === 'before') S.before = +el.value;
      else if (el.name === 'after') {
        S.after = +el.value;
        var res = document.getElementById('after-result');
        if (res) res.innerHTML = afterResult();
      } else if (el.name === 'q' && sc.type === 'question') {
        answersFor(sc.device)[CONTENT[sc.device].questions[sc.index].id] = el.value;
      }
      save();
      return;
    }
    if (el.name === 'dev') {
      toggleDevice(el.value);
      el.closest('.answer').classList.toggle('is-on', el.checked);
      document.getElementById('plan').innerHTML = floorPlan('pick');
      hideError();
      return;
    }
    if (el.classList.contains('tick-input')) {
      var dev = el.getAttribute('data-dev'), step = el.getAttribute('data-step');
      if (!S.done[dev]) S.done[dev] = {};
      S.done[dev][step] = el.checked;
      save();
      refreshChecklistBits();
    }
  });

  /* ---------------- Boot ---------------- */

  function getJSON(path) {
    return fetch(path, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(path + ' ' + r.status);
      return r.json();
    });
  }

  Promise.all([getJSON('content/ui.json'), getJSON('content/devices.json')])
    .then(function (res) {
      UI = res[0];
      DEVICES = res[1].devices;
      var ready = DEVICES.filter(function (d) { return d.status === 'ready'; });
      return Promise.all(ready.map(function (d) {
        return getJSON('content/' + d.id + '.json').then(function (c) { CONTENT[d.id] = c; });
      }));
    })
    .then(function () {
      S.selected = S.selected.filter(function (id) { return device(id); });
      try { history.replaceState({ pos: 0 }, ''); } catch (e) { /* ignore */ }
      render(false);
    })
    .catch(function (err) {
      app.innerHTML = '<p class="loading">The check could not load. Refresh the page to try again.</p>';
      if (window.console) console.error(err);
    });
})();
