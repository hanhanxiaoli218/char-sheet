/* 性格栏拼装器 v5 — 逻辑层（新资料库） */
(function () {
  'use strict';

  var ORDER = window.SHEET_ORDER || [];
  var DATA = window.SHEET_DATA || {};
  var GROUPS = window.SHEET_GROUPS || [];
  var AXES = window.SHEET_AXES || [];
  var CONTRASTS = window.SHEET_CONTRASTS || [];
  var TRIGGERS = window.SHEET_TRIGGERS || [];
  var TYPES = window.SHEET_TYPES || [];
  var PRESETS = window.SHEET_PRESETS || [];
  var BOARD = window.SHEET_BOARD || [];
  var META = window.SHEET_META || {};
  var DIM = ORDER.filter(function (d) { return (DATA[d] || []).length > 0; });
  var CUSTOM = '自订';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  };
  var KEY = 'cs_v5_state';

  var S = {
    name: '', core: '', type: '', gender: '', setting: 'all',
    mature: true, dark: true, onlyPicked: false, mode: 'ai', theme: 'dark',
    axes: {}, overrides: [], picked: {}, customItems: [], cuSeq: 1,
    boardGroup: (BOARD[0] && BOARD[0].id) || '', contrastPreset: '', q: {}
  };
  DIM.forEach(function (d) { S.picked[d] = []; S.q[d] = ''; });
  AXES.forEach(function (a) { S.axes[a.id] = ''; });

  function cv(s) { return String(s); }
  function normOut(s) {
    return String(s).replace(/\{角色\}/g, '你').replace(/\{用户\}/g, '对方');
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        v: 5, name: S.name, core: S.core, type: S.type, theme: S.theme,
        gender: S.gender, setting: S.setting, mature: S.mature, dark: S.dark,
        onlyPicked: S.onlyPicked, mode: S.mode, axes: S.axes, overrides: S.overrides,
        picked: S.picked, customItems: S.customItems, cuSeq: S.cuSeq,
        boardGroup: S.boardGroup, contrastPreset: S.contrastPreset
      }));
    } catch (e) {}
  }

  function load() {
    var raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { return; }
    if (!raw) return;
    var o;
    try { o = JSON.parse(raw); } catch (e) { return; }
    if (!o || o.v !== 5) return;
    S.name = o.name || ''; S.core = o.core || ''; S.type = o.type || '';
    S.gender = ['', 'f', 'm', 'n'].indexOf(o.gender) >= 0 ? o.gender : '';
    S.setting = ['all', 'universal', 'modern', 'ancient', 'xianxia', 'western', 'scifi'].indexOf(o.setting) >= 0 ? o.setting : 'all';
    S.mature = o.mature !== false; S.dark = o.dark !== false;
    S.theme = o.theme === 'light' ? 'light' : 'dark';
    S.onlyPicked = !!o.onlyPicked;
    S.mode = o.mode === 'tag' ? 'tag' : 'ai';
    S.contrastPreset = o.contrastPreset || '';
    S.cuSeq = o.cuSeq || 1;
    AXES.forEach(function (a) { S.axes[a.id] = (o.axes && typeof o.axes[a.id] === 'string') ? o.axes[a.id] : ''; });
    if (Array.isArray(o.overrides)) {
      S.overrides = o.overrides.filter(function (x) {
        return x && axisById(x.axis) && poleOf(x.axis, x.surface) && poleOf(x.axis, x.core) && x.when;
      }).map(function (x) {
        return { axis: x.axis, surface: x.surface, when: x.when, core: x.core, note: x.note || '' };
      });
    } else S.overrides = [];
    DIM.forEach(function (d) {
      S.picked[d] = Array.isArray(o.picked && o.picked[d]) ? o.picked[d].filter(function (id) { return idxOf(d, id) >= 0; }) : [];
    });
    S.customItems = Array.isArray(o.customItems) ? o.customItems.filter(function (it) {
      return it && it.id && it.text;
    }).map(function (it) {
      return {
        id: String(it.id), text: String(it.text), g: 'n', kind: it.kind || 'trait',
        actor: it.actor || 'char', context: it.context || 'general',
        matureLevel: it.matureLevel || 'none', setting: ['universal'],
        custom: true, canonical: String(it.id)
      };
    }) : [];
    syncCuSeq();
    if (BOARD.some(function (g) { return g.id === S.boardGroup; }) === false) S.boardGroup = (BOARD[0] && BOARD[0].id) || '';
  }

  function idxOf(d, id) {
    if (d === CUSTOM) {
      for (var j = 0; j < S.customItems.length; j++) if (S.customItems[j].id === id) return j;
      return -1;
    }
    var a = DATA[d] || [];
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return i;
    return -1;
  }
  function itemOf(d, id) {
    if (d === CUSTOM) { var j = idxOf(CUSTOM, id); return j < 0 ? null : S.customItems[j]; }
    var i = idxOf(d, id); return i < 0 ? null : DATA[d][i];
  }
  function itemsOf(d) {
    if (d === CUSTOM) return S.customItems;
    return DATA[d] || [];
  }
  function isPicked(d, id) {
    if (d === CUSTOM) return idxOf(CUSTOM, id) >= 0;
    return (S.picked[d] || []).indexOf(id) >= 0;
  }
  function allPicked() {
    var out = [];
    DIM.forEach(function (d) {
      (S.picked[d] || []).forEach(function (id) {
        var it = itemOf(d, id); if (it) out.push({ dim: d, it: it, id: id });
      });
    });
    S.customItems.forEach(function (it) { out.push({ dim: CUSTOM, it: it, id: it.id }); });
    return out;
  }
  function pickedCount() { return allPicked().length; }
  function syncCuSeq() {
    var next = 1;
    S.customItems.forEach(function (it) {
      var m = /^cu(\d+)$/.exec(it.id);
      if (m) next = Math.max(next, parseInt(m[1], 10) + 1);
    });
    if (S.cuSeq < next) S.cuSeq = next;
  }

  function axisById(id) {
    for (var i = 0; i < AXES.length; i++) if (AXES[i].id === id) return AXES[i];
    return null;
  }
  function poleOf(axisId, key) {
    var a = axisById(axisId); if (!a) return null;
    if (a.left.key === key) return a.left;
    if (a.right.key === key) return a.right;
    return null;
  }
  function triggerName(key) {
    for (var i = 0; i < TRIGGERS.length; i++) if (TRIGGERS[i].key === key) return TRIGGERS[i].name;
    return key || '';
  }
  function selectedAxes() {
    var out = [];
    AXES.forEach(function (a) {
      var p = S.axes[a.id] ? poleOf(a.id, S.axes[a.id]) : null;
      if (p) out.push({ a: a, p: p });
    });
    return out;
  }
  function axisLines() {
    return selectedAxes().map(function (x) {
      return cv(x.a.name + '：' + x.p.name) + '（' + cv(x.p.desc) + '）';
    });
  }
  function triggerTurn(key) {
    var n = triggerName(key);
    return n + (n.slice(-1) === '时' ? '转' : '时转');
  }
  function formatOverride(o) {
    var a = axisById(o.axis), s = poleOf(o.axis, o.surface), c = poleOf(o.axis, o.core);
    if (!a || !s || !c) return '';
    var out = a.name + '：默认' + s.name + '；' + triggerTurn(o.when) + c.name;
    if (o.note) out += '（' + o.note + '）';
    return out;
  }
  function contrastLines() {
    return S.overrides.map(function (o) { return cv(formatOverride(o)); }).filter(Boolean);
  }

  /* ---------- 编译 ---------- */
  function isDarkItem(it) {
    var lv = it.matureLevel || 'none';
    return lv === 'dark' || lv === 'selfharm' || lv === 'violence';
  }
  function itemKey(it) { return it.canonical || it.text; }

  function autoCore(items) {
    var core = S.core.trim();
    if (core) return core;
    var ax = selectedAxes();
    var parts = ax.map(function (x) { return x.p.name; });
    if (S.overrides.length) {
      var o = S.overrides[0];
      var s = poleOf(o.axis, o.surface), c = poleOf(o.axis, o.core);
      var out = '默认' + (s ? s.name : '') + '，' + triggerTurn(o.when) + (c ? c.name : '');
      if (o.note) out += '（' + o.note + '）';
      if (parts.length > 1) out += '；整体：' + parts.join('、');
      return out;
    }
    if (parts.length) return '整体：' + parts.join('、');
    var tr = items.filter(function (it) { return it.kind === 'trait'; }).slice(0, 2).map(function (it) { return it.text; });
    if (tr.length) return '以' + tr.join('、') + '为主';
    return '按所选标签演';
  }

  function compileAI() {
    var pk = allPicked();
    var items = pk.map(function (p) { return p.it; });
    var L = [], used = {};

    function take(label, pred) {
      var arr = [];
      items.forEach(function (it) {
        var k = itemKey(it);
        if (used[k]) return;
        if (isDarkItem(it)) return;
        if (pred && !pred(it)) return;
        used[k] = 1;
        arr.push(normOut(cv(it.text)));
      });
      if (arr.length) L.push(cv(label) + arr.join(cv('；')));
    }

    if (S.name.trim()) L.push(cv('【角色】') + S.name.trim());
    L.push(cv('【核心】') + cv(autoCore(items)));

    var ax = axisLines();
    if (ax.length) L.push(cv('【轴】') + ax.join(cv('；')));
    var cl = contrastLines();
    if (cl.length) L.push(cv('【反差】') + cl.join(cv('；')));

    take('【性格】', function (it) { return it.kind === 'trait'; });
    take('【欲望】', function (it) { return it.kind === 'desire'; });
    take('【说话】', function (it) { return it.kind === 'voice'; });
    take('【称呼】', function (it) { return it.kind === 'address'; });
    take('【对别人】', function (it) { return it.context === 'public' && it.kind !== 'trigger'; });
    take('【对亲近的人】', function (it) { return it.context === 'private' && it.kind !== 'trigger'; });
    take('【对对方】', function (it) { return it.context === 'user' && it.kind !== 'trigger'; });
    take('【对敌人】', function (it) { return it.context === 'enemy' && it.kind !== 'trigger'; });
    take('【冲突/被拒绝】', function (it) {
      return (it.context === 'conflict' || it.context === 'rejection') && it.kind !== 'trigger';
    });
    take('【亲密角色】', function (it) { return it.kind === 'role'; });
    take('【你的动作】', function (it) { return it.kind === 'act' && it.actor !== 'user'; });
    take('【你的偏好（对方主导）】', function (it) { return it.kind === 'preference' && it.actor === 'user'; });
    take('【你的偏好（你主动）】', function (it) { return it.kind === 'preference' && it.actor === 'char'; });
    take('【你的偏好（双方）】', function (it) { return it.kind === 'preference' && it.actor === 'both'; });
    take('【对方反应（只写反射）】', function (it) { return it.kind === 'reaction' && it.actor === 'user'; });
    take('【亲密行为】', function (it) { return it.context === 'intimacy' && it.kind === 'behavior'; });
    take('【节奏】', function (it) { return it.kind === 'pace'; });
    take('【事后】', function (it) { return it.kind === 'aftercare'; });
    take('【边界】', function (it) { return it.kind === 'limit'; });
    take('【剧情钩子】', function (it) { return it.kind === 'plot'; });
    take('【触发】', function (it) { return it.kind === 'trigger'; });
    take('【行为】', function (it) { return it.kind === 'behavior'; });
    take('【反应】', function (it) { return it.kind === 'reaction'; });

    var dark = [];
    items.forEach(function (it) {
      var k = itemKey(it);
      if (used[k] || !isDarkItem(it)) return;
      used[k] = 1; dark.push(normOut(cv(it.text)));
    });
    if (dark.length) L.push(cv('【黑暗/自伤（慎用）】') + dark.join(cv('；')));

    var rest = [];
    items.forEach(function (it) {
      var k = itemKey(it);
      if (used[k]) return;
      used[k] = 1; rest.push(normOut(cv(it.text)));
    });
    if (rest.length) L.push(cv('【其他】') + rest.join(cv('；')));

    return L.join('\n');
  }

  function tagText() {
    var L = [];
    if (S.type) L.push(cv('类型：') + cv(S.type));
    if (S.name.trim()) L.push(cv('角色：') + S.name.trim());
    if (S.core.trim()) L.push(cv('最核心的一点：') + cv(S.core.trim()));
    var ax = axisLines();
    if (ax.length) L.push(cv('轴：') + ax.join(cv('；')));
    var cl = contrastLines();
    if (cl.length) L.push(cv('反差：') + cl.join(cv('；')));
    DIM.forEach(function (d) {
      var ids = S.picked[d]; if (!ids.length) return;
      var ts = [];
      ids.forEach(function (id) { var it = itemOf(d, id); if (it) ts.push(normOut(cv(it.text))); });
      if (ts.length) L.push(cv(d) + '：' + ts.join(cv('；')));
    });
    if (S.customItems.length) L.push(cv('自订：') + S.customItems.map(function (it) { return normOut(cv(it.text)); }).join(cv('；')));
    return L.join('\n');
  }
  function currentText() { return S.mode === 'ai' ? compileAI() : tagText(); }

  /* ---------- 冲突 / 警告 ---------- */
  function findConflicts() {
    var pk = allPicked(), by = {}, out = [];
    var skip = { '称呼与叫法': 1, '对自己人': 1, '软肋': 1 };
    pk.forEach(function (p) {
      if (p.dim === CUSTOM) return;
      var it = p.it;
      if (it.x && !skip[p.dim]) {
        var k = p.dim + '|' + it.x;
        (by[k] = by[k] || []).push(it.text);
      }
    });
    Object.keys(by).forEach(function (k) { if (by[k].length > 1) out.push({ type: 'x', text: by[k].join(' / ') }); });
    var can = {};
    pk.forEach(function (p) { if (p.it.canonical) can[p.it.canonical] = 1; });
    var opp = { pace_slow: 'pace_fast', pace_fast: 'pace_slow', lights_on: 'lights_off', lights_off: 'lights_on' };
    Object.keys(opp).forEach(function (k) {
      if (can[k] && can[opp[k]] && k < opp[k]) out.push({ type: 'canon', text: k + ' / ' + opp[k] });
    });
    return out;
  }

  function warnings(txt) {
    var w = [], items = allPicked();
    if (!S.core.trim()) w.push('核心句未填：AI 版会用轴/标签自动生成。');
    var cf = findConflicts();
    if (cf.length) w.push('发现 ' + cf.length + ' 组同组/相反示例，可能是有意反差，也可能是冲突。');
    var adult = items.filter(function (p) { var lv = p.it.matureLevel; return lv === 'explicit' || lv === 'kink'; }).length;
    if (!S.mature && adult) w.push('已选 ' + adult + ' 条 18+，目前列表隐藏但输出仍包含。');
    var dark = items.filter(function (p) { return isDarkItem(p.it); }).length;
    if (!S.dark && dark) w.push('已选 ' + dark + ' 条黑暗/自伤，目前列表隐藏但输出仍包含。');
    if (!items.length && !selectedAxes().length && !S.overrides.length) w.push('尚未选择。');
    if (txt.length > 1400) w.push('输出较长（' + txt.length + ' 字），建议删到 8–12 条精选。');
    return w;
  }

  /* ---------- toast / copy ---------- */
  var tt;
  function toast(msg) {
    var t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('show'); }, 1600);
  }
  function copyText(text, ok) {
    if (!text) { toast(cv('还没选任何项目')); return; }
    var done = function () { toast(ok || cv('已复制')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { legacyCopy(text, done); });
    } else legacyCopy(text, done);
  }
  function legacyCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast(cv('复制失败')); }
    document.body.removeChild(ta);
  }

  /* ---------- 轴 / 反差 ---------- */
  function renderAxisPanelHTML() {
    return AXES.map(function (a) {
      var l = a.left, r = a.right;
      var off = S.axes[a.id] || '';
      return '<div class="axis-row">' +
        '<span class="an">' + esc(cv(a.name)) + '</span>' +
        '<button type="button" data-axis="' + esc(a.id) + '" data-key="' + esc(l.key) + '" class="' + (off === l.key ? 'on' : '') + '">' + esc(cv(l.name)) + '</button>' +
        '<button type="button" data-axis="' + esc(a.id) + '" data-key="' + esc(r.key) + '" class="' + (off === r.key ? 'on' : '') + '">' + esc(cv(r.name)) + '</button>' +
        '<div class="ad">' + esc(cv(l.desc + ' / ' + r.desc)) + '</div>' +
        '</div>';
    }).join('');
  }
  function refreshAxisButtons() {
    $$('#axisPanel [data-axis]').forEach(function (b) {
      b.classList.toggle('on', S.axes[b.dataset.axis] === b.dataset.key);
    });
  }
  function toggleAxis(id, key) {
    S.axes[id] = S.axes[id] === key ? '' : key;
    S.contrastPreset = '';
    var p = $('#ovPreset'); if (p) p.value = '';
    refreshAxisButtons();
    renderFooter(); save();
  }

  function presetOptionsHTML() {
    return '<option value="">' + esc(cv('自定义')) + '</option>' + CONTRASTS.map(function (c) {
      return '<option value="' + esc(c.name) + '">' + esc(cv(c.name)) + '</option>';
    }).join('');
  }
  function optionListHTML(items) {
    return items.map(function (o) { return '<option value="' + esc(o.value) + '">' + esc(cv(o.text)) + '</option>'; }).join('');
  }
  function renderOverrideFormHTML() {
    return '<div class="ov-form">' +
      '<div><label>' + esc(cv('轴')) + '</label><select id="ovAxis">' +
      AXES.map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(cv(a.name)) + '</option>'; }).join('') +
      '</select></div>' +
      '<div><label>' + esc(cv('触发')) + '</label><select id="ovTrigger">' +
      TRIGGERS.map(function (t) { return '<option value="' + esc(t.key) + '">' + esc(cv(t.name)) + '</option>'; }).join('') +
      '</select></div>' +
      '<div><label>' + esc(cv('默认')) + '</label><select id="ovSurface"></select></div>' +
      '<div><label>' + esc(cv('触发后')) + '</label><select id="ovCore"></select></div>' +
      '<div class="full"><label>' + esc(cv('表现（可选）')) + '</label><input type="text" id="ovNote" placeholder="' + esc(cv('例：只对你会话多、会主动靠近')) + '"></div>' +
      '<div class="full"><button type="button" data-ov-add="1">' + esc(cv('添加反差')) + '</button> ' +
      '<button type="button" data-ov-clear="1">' + esc(cv('清空反差')) + '</button></div>' +
      '</div>';
  }
  function syncOverrideForm() {
    var axisSel = $('#ovAxis'); if (!axisSel) return;
    var a = axisById(axisSel.value) || AXES[0]; if (!a) return;
    var surf = $('#ovSurface'), core = $('#ovCore'); if (!surf || !core) return;
    var html = '<option value="' + esc(a.left.key) + '">' + esc(cv(a.left.name)) + '</option>' +
      '<option value="' + esc(a.right.key) + '">' + esc(cv(a.right.name)) + '</option>';
    surf.innerHTML = html; core.innerHTML = html;
    var def = S.axes[a.id] || a.left.key;
    surf.value = def;
    core.value = (def === a.left.key) ? a.right.key : a.left.key;
  }
  function renderOverridesList() {
    var box = $('#ovList'); if (!box) return;
    if (!S.overrides.length) {
      box.innerHTML = '<div class="empty">' + esc(cv('还没有反差。')) + '</div>';
    } else {
      box.innerHTML = S.overrides.map(function (o, i) {
        var txt = formatOverride(o);
        return '<div class="ov-row"><span class="txt">' + esc(cv(txt)) + '</span>' +
          '<button type="button" data-ov-del="' + i + '">×</button></div>';
      }).join('');
    }
  }
  function applyContrastPreset(name) {
    var c = null;
    CONTRASTS.forEach(function (x) { if (x.name === name) c = x; });
    if (!c) return;
    var has = selectedAxes().length || S.overrides.length;
    if (has && !confirm(cv('套用反差预设会覆盖当前轴与反差，继续？'))) {
      var p0 = $('#ovPreset'); if (p0) p0.value = S.contrastPreset || '';
      return;
    }
    AXES.forEach(function (a) { S.axes[a.id] = ''; });
    Object.keys(c.axes || {}).forEach(function (k) { if (S.axes.hasOwnProperty(k)) S.axes[k] = c.axes[k]; });
    S.overrides = (c.overrides || []).map(function (o) {
      var a = axisById(o.axis);
      var surf = (c.axes && c.axes[o.axis]) || (a ? (a.left.key === o.pole ? a.right.key : a.left.key) : '');
      if (surf === o.pole && a) surf = (a.left.key === o.pole ? a.right.key : a.left.key);
      return { axis: o.axis, surface: surf, when: o.when, core: o.pole, note: o.note || '' };
    });
    S.contrastPreset = c.name;
    renderBlocks();
    paintStatic();
    renderFooter(); save();
  }
  function addOverride() {
    var axisSel = $('#ovAxis'), tSel = $('#ovTrigger'), sSel = $('#ovSurface'), cSel = $('#ovCore'), noteEl = $('#ovNote');
    if (!axisSel || !tSel || !sSel || !cSel) return;
    var axis = axisSel.value, when = tSel.value, surface = sSel.value, core = cSel.value;
    var note = noteEl ? noteEl.value.trim() : '';
    if (!axis || !when || !surface || !core || surface === core) { toast(cv('请选一条轴的两极')); return; }
    if (!S.axes[axis]) S.axes[axis] = surface;
    surface = S.axes[axis];
    if (surface === core) { toast(cv('默认和触发后不能一样')); return; }
    S.overrides.push({ axis: axis, surface: surface, when: when, core: core, note: note });
    S.contrastPreset = '';
    if (noteEl) noteEl.value = '';
    var p = $('#ovPreset'); if (p) p.value = '';
    refreshAxisButtons();
    renderOverridesList();
    renderFooter(); save();
  }
  function removeOverride(i) {
    if (i < 0 || i >= S.overrides.length) return;
    S.overrides.splice(i, 1);
    S.contrastPreset = '';
    var p = $('#ovPreset'); if (p) p.value = '';
    renderOverridesList();
    renderFooter(); save();
  }
  function clearOverrides() {
    if (!S.overrides.length) return;
    if (!confirm(cv('清空所有反差？'))) return;
    S.overrides = []; S.contrastPreset = '';
    var p = $('#ovPreset'); if (p) p.value = '';
    renderOverridesList();
    renderFooter(); save();
  }

  /* ---------- 渲染 ---------- */
  function badgeHTML(it) {
    var p = [];
    if (it.board) p.push('精');
    var lv = it.matureLevel || 'none';
    if (lv === 'explicit' || lv === 'kink') p.push('18+');
    if (lv === 'dark' || lv === 'selfharm' || lv === 'violence') p.push('黑暗');
    if (it.kind === 'plot') p.push('剧情');
    if (it.kind === 'aftercare') p.push('事后');
    if (it.kind === 'role') p.push('角色');
    if (it.kind === 'preference') p.push('偏好');
    if (it.actor === 'user') p.push('对方');
    else if (it.actor === 'both') p.push('双方');
    if (it.kind === 'limit') p.push('边界');
    if (it.kind === 'pace') p.push('节奏');
    if (it.kind === 'trigger') p.push('触发');
    if (p.length > 4) p = p.slice(0, 4);
    return p.map(function (x) { return '<span class="badge">' + esc(cv(x)) + '</span>'; }).join('');
  }
  function optButton(dim, it) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'opt' + (isPicked(dim, it.id) ? ' on' : '');
    b.dataset.id = it.id; b.dataset.dim = dim;
    b.title = (it.kind || '') + ' / ' + (it.actor || '') + ' / ' + (it.context || '') + ' / ' + (it.matureLevel || 'none') + ' / ' + ((it.setting || ['universal']).join(','));
    b.textContent = cv(it.text);
    b.insertAdjacentHTML('beforeend', badgeHTML(it));
    return b;
  }

  function renderSection(d) {
    var dt = document.createElement('details');
    dt.className = 'sec sub'; dt.dataset.dim = d;
    var n = (S.picked[d] || []).length;
    dt.innerHTML = '<summary><span class="nm">' + esc(cv(d)) + '</span><span class="cnt' + (n ? '' : ' zero') + '">' + n + '</span></summary>' +
      '<div class="sec-tools"><input type="text" class="q" placeholder="' + esc(cv('搜寻此类…')) + '"></div>' +
      '<div class="opts"></div>';
    var q = $('.q', dt); q.value = S.q[d] || '';
    q.addEventListener('input', function () { S.q[d] = q.value; refreshOpts(d); });
    dt._opts = $('.opts', dt);
    return dt;
  }
  function visible(d, it, noQ) {
    var lv = it.matureLevel || 'none';
    if (!S.mature && (lv === 'explicit' || lv === 'kink')) return false;
    if (!S.dark && (lv === 'dark' || lv === 'selfharm' || lv === 'violence')) return false;
    if (S.gender && it.g && it.g !== 'n' && it.g !== S.gender) return false;
    if (S.setting !== 'all') {
      var st = it.setting || ['universal'];
      if (st.indexOf(S.setting) < 0 && st.indexOf('universal') < 0) return false;
    }
    if (S.onlyPicked && !isPicked(d, it.id)) return false;
    if (!noQ) {
      var q = (S.q[d] || '').trim();
      if (q) {
        var hay = it.text + '|' + (it.tags ? it.tags.join(',') : '');
        if (hay.indexOf(q) < 0) return false;
      }
    }
    return true;
  }
  function refreshOpts(d) {
    var dt = $('details.sec.sub[data-dim="' + cssEsc(d) + '"]');
    if (!dt || !dt._opts) return;
    var box = dt._opts, frag = document.createDocumentFragment(), shown = 0;
    itemsOf(d).forEach(function (it) {
      if (d !== CUSTOM && !visible(d, it)) return;
      shown++;
      frag.appendChild(optButton(d, it));
    });
    if (!shown) {
      var e = document.createElement('div'); e.className = 'empty';
      e.textContent = cv('此类没有符合的选项'); frag.appendChild(e);
    }
    box.innerHTML = ''; box.appendChild(frag);
  }

  function renderLibrary() {
    var wrap = document.createElement('div');
    GROUPS.forEach(function (g) {
      var gd = document.createElement('details');
      gd.className = 'sec'; gd.dataset.group = g.id;
      var n = 0; g.dims.forEach(function (d) { n += (S.picked[d] || []).length; });
      gd.innerHTML = '<summary><span class="nm">' + esc(cv('例子 · ' + g.name)) + '</span><span class="cnt' + (n ? '' : ' zero') + '">' + n + '</span></summary>';
      var gb = document.createElement('div'); gb.className = 'gbody';
      g.dims.forEach(function (d) { if ((DATA[d] || []).length) gb.appendChild(renderSection(d)); });
      gd.appendChild(gb); wrap.appendChild(gd);
    });
    return wrap;
  }

  function boardGroup() {
    for (var i = 0; i < BOARD.length; i++) if (BOARD[i].id === S.boardGroup) return BOARD[i];
    return BOARD[0] || null;
  }
  function renderBoard() {
    var g = boardGroup();
    var tabs = $('#boardTabs'), list = $('#boardList'), desc = $('#boardDesc');
    if (!g || !tabs || !list) return;
    tabs.innerHTML = BOARD.map(function (x) {
      var count = 0;
      (DATA[x.dim] || []).forEach(function (it) {
        if (it.board === x.id && isPicked(x.dim, it.id)) count++;
      });
      return '<button type="button" class="tab' + (x.id === g.id ? ' on' : '') + '" data-board-tab="' + esc(x.id) + '">' +
        esc(cv(x.name)) + (count ? ' (' + count + ')' : '') + '</button>';
    }).join('');
    if (desc) desc.textContent = cv(g.desc);
    list.innerHTML = '';
    var items = (DATA[g.dim] || []).filter(function (it) { return it.board === g.id; });
    var shown = 0;
    items.forEach(function (it) {
      if (!visible(g.dim, it, true)) return;
      shown++;
      list.appendChild(optButton(g.dim, it));
    });
    if (!shown) {
      var e = document.createElement('div'); e.className = 'empty';
      e.textContent = cv('此组没有符合的选项'); list.appendChild(e);
    }
  }

  function renderCustomFormHTML() {
    var kinds = [
      ['trait', '性格'], ['desire', '欲望'], ['voice', '说话'], ['address', '称呼'], ['behavior', '行为'],
      ['reaction', '反应'], ['trigger', '触发'], ['preference', '偏好'], ['role', '亲密角色'],
      ['act', '性癖动作'], ['pace', '节奏'], ['aftercare', '事后'], ['limit', '边界'], ['plot', '剧情钩子']
    ];
    var actors = [['char', '角色'], ['user', '对方'], ['both', '双方']];
    var contexts = [
      ['general', '通用'], ['public', '公开'], ['private', '私下'], ['user', '对对方'],
      ['enemy', '对敌人'], ['conflict', '冲突'], ['rejection', '被拒绝'], ['intimacy', '亲密'], ['aftercare', '事后']
    ];
    var matures = [['none', '日常'], ['vanilla', '亲密'], ['explicit', '18+'], ['kink', '性癖'], ['dark', '黑暗']];
    function opts(arr) {
      return arr.map(function (x) { return '<option value="' + esc(x[0]) + '">' + esc(cv(x[1])) + '</option>'; }).join('');
    }
    return '<div class="custom-form">' +
      '<div class="full"><label>' + esc(cv('文本')) + '</label><input type="text" id="cuText" placeholder="' + esc(cv('例：只在被叫先生时失控')) + '"></div>' +
      '<div><label>' + esc(cv('类型')) + '</label><select id="cuKind">' + opts(kinds) + '</select></div>' +
      '<div><label>' + esc(cv('谁做')) + '</label><select id="cuActor">' + opts(actors) + '</select></div>' +
      '<div><label>' + esc(cv('什么时候')) + '</label><select id="cuContext">' + opts(contexts) + '</select></div>' +
      '<div><label>' + esc(cv('分级')) + '</label><select id="cuMature">' + opts(matures) + '</select></div>' +
      '<div class="full"><button type="button" data-custom-add="1">' + esc(cv('添加自订')) + '</button></div>' +
      '</div>';
  }
  function renderCustomList() {
    var box = $('#cuList'); if (!box) return;
    if (!S.customItems.length) {
      box.innerHTML = '<div class="empty">' + esc(cv('还没有自订。任何轴和精选都没有的，写在这里。')) + '</div>';
    } else {
      box.innerHTML = S.customItems.map(function (it) {
        return '<div class="custom-row"><span class="txt">' + esc(cv(it.text)) + '</span>' +
          '<button type="button" data-custom-del="' + esc(it.id) + '">×</button></div>';
      }).join('');
    }
  }
  function addCustom() {
    var textEl = $('#cuText'); if (!textEl) return;
    var text = textEl.value.trim();
    if (!text) { toast(cv('先写点什么')); return; }
    if (text.length > 200) { toast(cv('200 字以内')); return; }
    var it = {
      id: 'cu' + (S.cuSeq++), text: text, g: 'n',
      kind: ($('#cuKind') && $('#cuKind').value) || 'trait',
      actor: ($('#cuActor') && $('#cuActor').value) || 'char',
      context: ($('#cuContext') && $('#cuContext').value) || 'general',
      matureLevel: ($('#cuMature') && $('#cuMature').value) || 'none',
      setting: ['universal'], custom: true, canonical: 'cu' + S.cuSeq
    };
    it.canonical = it.id;
    S.customItems.push(it);
    textEl.value = '';
    renderCustomList(); renderFooter(); save();
    toast(cv('已加入自订'));
  }
  function removeCustom(id) {
    S.customItems = S.customItems.filter(function (it) { return it.id !== id; });
    renderCustomList(); renderFooter(); save();
  }

  function renderBlocks() {
    var openId = null;
    $$('#blocks > details').forEach(function (d) { if (d.open) openId = d.id; });
    var box = $('#blocks'); box.innerHTML = '';
    var n = pickedCount();

    // 1 axes
    var d1 = document.createElement('details');
    d1.id = 'axisSection'; d1.className = 'sec'; d1.open = openId ? openId === 'axisSection' : true;
    var axn = selectedAxes().length;
    d1.innerHTML = '<summary><span class="nm">' + esc(cv('① 轴（预设）')) + '</span><span class="cnt' + (axn ? '' : ' zero') + '" id="axisCnt">' + axn + '</span></summary>' +
      '<div class="hint">' + esc(cv('先定预设；例外写到下面的反差。')) + '</div>' +
      '<div class="axis-panel" id="axisPanel">' + renderAxisPanelHTML() + '</div>';
    box.appendChild(d1);

    // 2 contrast
    var d2 = document.createElement('details');
    d2.id = 'contrastSection'; d2.className = 'sec'; d2.open = openId === 'contrastSection';
    var ovn = S.overrides.length;
    d2.innerHTML = '<summary><span class="nm">' + esc(cv('② 反差 / 例外')) + '</span><span class="cnt' + (ovn ? '' : ' zero') + '" id="contrastCnt">' + ovn + '</span></summary>' +
      '<div class="contrast-panel">' +
      '<div class="cnote">' + esc(cv('反差预设')) + '</div>' +
      '<select id="ovPreset">' + presetOptionsHTML() + '</select>' +
      renderOverrideFormHTML() +
      '<div class="ov-list" id="ovList"></div>' +
      '</div>';
    box.appendChild(d2);

    // 3 board
    var d3 = document.createElement('details');
    d3.id = 'boardSection'; d3.className = 'sec'; d3.open = openId === 'boardSection';
    var bn = allPicked().filter(function (p) { return p.it.board; }).length;
    d3.innerHTML = '<summary><span class="nm">' + esc(cv('③ 精选（推荐先从这里选）')) + '</span><span class="cnt' + (bn ? '' : ' zero') + '" id="boardCnt">' + bn + '</span></summary>' +
      '<div class="board-tabs" id="boardTabs"></div><div class="board-desc" id="boardDesc"></div><div class="board-list" id="boardList"></div>';
    box.appendChild(d3);

    // 4 library
    var d4 = document.createElement('details');
    d4.id = 'librarySection'; d4.className = 'sec'; d4.open = openId === 'librarySection';
    var ln = allPicked().filter(function (p) { return !p.it.custom; }).length;
    var total = DIM.reduce(function (s, d) { return s + (DATA[d] || []).length; }, 0);
    d4.innerHTML = '<summary><span class="nm">' + esc(cv('④ 全库（进阶，' + total + ' 条）')) + '</span><span class="cnt' + (ln ? '' : ' zero') + '" id="libraryCnt">' + ln + '</span></summary>';
    d4.appendChild(renderLibrary());
    box.appendChild(d4);

    // 5 custom
    var d5 = document.createElement('details');
    d5.id = 'customSection'; d5.className = 'sec'; d5.open = openId === 'customSection';
    var cn = S.customItems.length;
    d5.innerHTML = '<summary><span class="nm">' + esc(cv('⑤ 自订')) + '</span><span class="cnt' + (cn ? '' : ' zero') + '" id="customCnt">' + cn + '</span></summary>' +
      renderCustomFormHTML() + '<div class="custom-list" id="cuList"></div>';
    box.appendChild(d5);

    // fill dynamic bits
    var p = $('#ovPreset'); if (p) p.value = S.contrastPreset || '';
    syncOverrideForm();
    renderOverridesList();
    renderBoard();
    renderCustomList();
    DIM.forEach(refreshOpts);
    renderFooter();
  }

  /* ---------- footer ---------- */
  function setCnt(id, n) {
    var e = $('#' + id); if (!e) return;
    e.textContent = n; e.className = 'cnt' + (n ? '' : ' zero');
  }
  function renderFooter() {
    var txt = currentText();
    var items = allPicked();
    var n = items.length, axn = selectedAxes().length, ovn = S.overrides.length;
    var l = (n || axn || ovn)
      ? (cv('已选 ') + n + cv(' 条 · ') + axn + cv(' 轴 · ') + ovn + cv(' 反差'))
      : cv('尚未选择');
    $('#statL').textContent = l;
    var r = txt.length ? (txt.length + cv(' 字')) : '';
    var rs = $('#statR'); rs.textContent = r; rs.className = txt.length > 1400 ? 'warn' : '';

    var w = warnings(txt);
    var we = $('#warn'); if (we) { we.textContent = cv(w.join('；')); we.className = (!S.core.trim() && w.length === 1) ? 'warn info' : 'warn'; }

    var chips = $('#chips'); chips.innerHTML = '';
    if (!n) chips.style.display = 'none';
    else {
      chips.style.display = 'flex';
      items.forEach(function (p) {
        var c = document.createElement('button');
        c.type = 'button'; c.className = 'chip';
        c.textContent = cv(p.it.text);
        var b = document.createElement('b'); b.textContent = '×'; c.appendChild(b);
        c.addEventListener('click', function () { toggle(p.dim, p.id); });
        chips.appendChild(c);
      });
    }
    var out = $('#out'); out.value = txt;
    var mb = $('#modeBtn'); if (mb) { mb.textContent = cv(S.mode === 'ai' ? 'AI 版' : '标签版'); mb.classList.toggle('on', S.mode === 'ai'); }
    var ob = $('#onlyBtn'); if (ob) ob.classList.toggle('on', S.onlyPicked);

    setCnt('axisCnt', axn);
    setCnt('contrastCnt', ovn);
    setCnt('boardCnt', items.filter(function (p) { return p.it.board; }).length);
    setCnt('libraryCnt', items.filter(function (p) { return !p.it.custom; }).length);
    setCnt('customCnt', S.customItems.length);

    $$('#librarySection details.sec[data-group]').forEach(function (gd) {
      var sum = 0;
      $$('details.sec.sub', gd).forEach(function (dt) {
        var c = $('summary .cnt', dt); if (c) sum += parseInt(c.textContent, 10) || 0;
      });
      var c2 = $('summary .cnt', gd); if (c2) { c2.textContent = sum; c2.className = 'cnt' + (sum ? '' : ' zero'); }
    });
  }

  function syncOpts(d) {
    $$('.opt[data-dim="' + cssEsc(d) + '"]').forEach(function (b) {
      var on = isPicked(d, b.dataset.id);
      if (on !== b.classList.contains('on')) b.classList.toggle('on', on);
    });
    var dt = $('details.sec.sub[data-dim="' + cssEsc(d) + '"]');
    if (dt) {
      var c = $('summary .cnt', dt);
      if (c) { var n = (S.picked[d] || []).length; c.textContent = n; c.className = 'cnt' + (n ? '' : ' zero'); }
    }
  }
  function cssEsc(s) { return String(s).replace(/["\\]/g, '\\$&'); }

  function afterChange(d) {
    syncOpts(d);
    if (BOARD.some(function (g) { return g.dim === d; })) renderBoard();
    renderFooter(); save();
  }
  function toggle(d, id) {
    if (d === CUSTOM) { removeCustom(id); return; }
    var a = S.picked[d] || (S.picked[d] = []);
    var i = a.indexOf(id);
    if (i >= 0) a.splice(i, 1); else a.push(id);
    afterChange(d);
  }
  function refreshAllOpts() {
    DIM.forEach(refreshOpts);
    renderBoard();
    renderFooter();
  }

  /* ---------- 静态文字 ---------- */
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', S.theme === 'light' ? 'light' : 'dark');
    document.documentElement.style.colorScheme = S.theme === 'light' ? 'light' : 'dark';
  }
  function paintStatic() {
    applyTheme();
    $('#ver').textContent = 'v' + (META.version || '5');
    $('#matureBtn').textContent = cv('18+：') + cv(S.mature ? '开' : '关');
    $('#matureBtn').classList.toggle('on', S.mature);
    $('#darkBtn').textContent = cv('黑暗：') + cv(S.dark ? '开' : '关');
    $('#darkBtn').classList.toggle('on', S.dark);
    $('#onlyBtn').textContent = cv('只看已选：') + cv(S.onlyPicked ? '开' : '关');
    $('#modeBtn').textContent = cv(S.mode === 'ai' ? 'AI 版' : '标签版');
    $('#modeBtn').classList.toggle('on', S.mode === 'ai');
    var tb = $('#themeBtn');
    if (tb) { tb.textContent = cv(S.theme === 'dark' ? '开灯' : '关灯'); tb.classList.toggle('on', S.theme === 'dark'); }
    $('#presetBtn').textContent = cv('原型');
    $('#copy').textContent = cv('复制');
    $('#toggle').textContent = cv('预览');
    $('#clear').textContent = cv('清空');
    $('#name').placeholder = cv('例：白晏');
    $('#core').placeholder = cv('例：对外是惹事精，在他面前是只敢装凶的纸老虎');
    $('#out').placeholder = cv('选了就会出现在这里');
    var g = $('#gender');
    if (g) {
      var gl = [['', '不限'], ['f', '女'], ['m', '男'], ['n', '中性']];
      g.innerHTML = gl.map(function (x) { return '<option value="' + x[0] + '">' + esc(cv(x[1])) + '</option>'; }).join('');
      g.value = S.gender || '';
    }
    var st = $('#setting');
    if (st) {
      var sl = [['all', '全部'], ['universal', '通用'], ['modern', '现代'], ['ancient', '古代'], ['xianxia', '仙侠'], ['western', '西幻'], ['scifi', '科幻']];
      st.innerHTML = sl.map(function (x) { return '<option value="' + x[0] + '">' + esc(cv(x[1])) + '</option>'; }).join('');
      st.value = S.setting || 'all';
    }
  }

  /* ---------- modals / more ---------- */
  function openModal(id) {
    ['preset', 'morebox'].forEach(function (x) { if (x !== id) $('#' + x).classList.remove('show'); });
    $('#' + id).classList.add('show');
    document.body.classList.add('modal-open');
  }
  function closeModal(id) {
    $('#' + id).classList.remove('show');
    if (!$$('.modal.show').length) document.body.classList.remove('modal-open');
  }
  function wireModal(id) {
    var m = $('#' + id);
    m.addEventListener('click', function (e) { if (e.target === m) closeModal(id); });
  }

  function renderPresets() {
    var box = $('#presetList'); if (!box) return;
    box.innerHTML = '';
    PRESETS.forEach(function (p) {
      var b = document.createElement('button'); b.type = 'button';
      b.innerHTML = '<b>' + esc(cv(p.name)) + '</b><i>' + esc(cv(p.desc || '')) + '</i>';
      b.addEventListener('click', function () {
        if ((pickedCount() || selectedAxes().length || S.overrides.length) && !confirm(cv('套用原型会清掉目前的选取、轴与反差，继续？'))) return;
        DIM.forEach(function (d) { S.picked[d] = []; });
        AXES.forEach(function (a) { S.axes[a.id] = ''; });
        S.overrides = []; S.contrastPreset = '';
        S.customItems = [];
        S.type = p.type || '';
        S.core = p.core || '';
        Object.keys(p.axes || {}).forEach(function (k) { if (S.axes.hasOwnProperty(k)) S.axes[k] = p.axes[k]; });
        (p.overrides || []).forEach(function (o) {
          var a = axisById(o.axis);
          var surf = (p.axes && p.axes[o.axis]) || (a ? (a.left.key === o.pole ? a.right.key : a.left.key) : '');
          if (surf === o.pole && a) surf = (a.left.key === o.pole ? a.right.key : a.left.key);
          S.overrides.push({ axis: o.axis, surface: surf, when: o.when, core: o.pole, note: o.note || '' });
        });
        Object.keys(p.items || {}).forEach(function (d) {
          if (!DATA[d]) return;
          p.items[d].forEach(function (id) { if (idxOf(d, id) >= 0) S.picked[d].push(id); });
        });
        closeModal('preset');
        var ce = $('#core'); if (ce) ce.value = S.core;
        renderBlocks(); paintStatic(); renderFooter(); save();
        toast(cv('已载入：') + cv(p.name));
      });
      box.appendChild(b);
    });
  }

  function filterPresets() {
    var ps = $('#presetSearch');
    var q = (ps && ps.value || '').trim().toLowerCase();
    var shown = 0;
    $$('#presetList button').forEach(function (b) {
      var ok = !q || (b.textContent || '').toLowerCase().indexOf(q) >= 0;
      b.style.display = ok ? '' : 'none';
      if (ok) shown++;
    });
    var e = $('#presetEmpty'); if (e) e.style.display = shown ? 'none' : '';
  }

  function renderMore() {
    var list = $('#moreList'); if (!list) return;
    list.innerHTML = '';
    var acts = [
      ['ids', '贴上卡片码'], ['copyids', '复制卡片码'], ['link', '复制分享连结'],
      ['export', '汇出 JSON'], ['import', '汇入 JSON'], ['share', '分享'],
      ['expand', '全部展开'], ['collapse', '全部收起']
    ];
    acts.forEach(function (a) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = cv(a[1]);
      b.addEventListener('click', function () { doMore(a[0]); });
      list.appendChild(b);
    });
  }

  function allIds() {
    var out = [];
    DIM.forEach(function (d) {
      (S.picked[d] || []).forEach(function (id) { if (id.indexOf('cu') !== 0) out.push(id); });
    });
    return out;
  }
  function cardCode() {
    var L = [];
    if (S.name.trim()) L.push('名：' + S.name.trim());
    if (S.core.trim()) L.push('句：' + S.core.trim());
    if (S.type) L.push('型：' + S.type);
    var ax = Object.keys(S.axes).filter(function (k) { return S.axes[k]; }).map(function (k) { return k + '=' + S.axes[k]; });
    if (ax.length) L.push('轴：' + ax.join(';'));
    S.overrides.forEach(function (o) {
      L.push('反：' + o.axis + ':' + o.surface + '>' + o.core + '@' + o.when + (o.note ? '|' + o.note : ''));
    });
    if (S.customItems.length) L.push('自订：' + encodeURIComponent(JSON.stringify(S.customItems)));
    var ids = allIds(); if (ids.length) L.push('id：' + ids.join(','));
    return L.join('\n');
  }
  function parseBlock(raw) {
    var name = null, core = null, type = null, axes = {}, overrides = [], custom = null, parts = [];
    String(raw).split(/\n+/).forEach(function (line) {
      var l = line.trim(); if (!l) return;
      var m = l.match(/^(?:名|名字|角色|name)\s*[:：=]\s*(.+)$/i); if (m) { name = m[1].trim(); return; }
      m = l.match(/^(?:句|句子|核心|一句|core)\s*[:：=]\s*(.+)$/i); if (m) { core = m[1].trim(); return; }
      m = l.match(/^(?:型|类型|类型|type)\s*[:：=]\s*(.+)$/i); if (m) { type = m[1].trim(); return; }
      m = l.match(/^(?:轴|轴|axes?)\s*[:：=]\s*(.+)$/i);
      if (m) { m[1].split(/[;；,，]/).forEach(function (s) { var p = s.split(/[=:]/); if (p.length === 2) axes[p[0].trim()] = p[1].trim(); }); return; }
      m = l.match(/^(?:反|反差|contrast)\s*[:：=]\s*(.+)$/i);
      if (m) {
        m[1].split(/[;；]/).forEach(function (s) {
          var p = s.match(/^([a-z]+):([a-z]+)>([a-z]+)@([a-z_]+)(?:\|(.*))?$/i);
          if (p) overrides.push({ axis: p[1], surface: p[2], core: p[3], when: p[4], note: p[5] || '' });
        });
        return;
      }
      m = l.match(/^(?:自订|自定义|custom)\s*[:：=]\s*(.+)$/i);
      if (m) { try { custom = JSON.parse(decodeURIComponent(m[1])); } catch (e) {} return; }
      m = l.match(/^(?:id|ids|tag|tags)\s*[:：=]\s*(.+)$/i); if (m) { parts.push(m[1]); return; }
      parts.push(l);
    });
    return { name: name, core: core, type: type, axes: axes, overrides: overrides, custom: custom, ids: parts.join(' ') };
  }
  function applyPickedIds(raw) {
    var map = {};
    DIM.forEach(function (d) { (DATA[d] || []).forEach(function (it) { map[it.id] = d; }); });
    DIM.forEach(function (d) { S.picked[d] = []; });
    var ok = 0, bad = 0;
    String(raw).split(/[\s,，、;；\n]+/).filter(Boolean).forEach(function (t) {
      var m = t.match(/^[a-z]+-[a-z0-9\-]+/i);
      if (!m || !map[m[0]]) { bad++; return; }
      var d = map[m[0]];
      if (S.picked[d].indexOf(m[0]) < 0) S.picked[d].push(m[0]);
      ok++;
    });
    return { ok: ok, bad: bad };
  }
  function applyBlock(raw) {
    var blk = parseBlock(raw);
    if (blk.name !== null) { S.name = blk.name; var ne = $('#name'); if (ne) ne.value = S.name; }
    if (blk.core !== null) { S.core = blk.core; var ce = $('#core'); if (ce) ce.value = S.core; }
    if (blk.type !== null) S.type = blk.type;
    AXES.forEach(function (a) { S.axes[a.id] = ''; });
    Object.keys(blk.axes).forEach(function (k) { if (S.axes.hasOwnProperty(k)) S.axes[k] = blk.axes[k]; });
    S.overrides = blk.overrides.filter(function (o) { return axisById(o.axis) && poleOf(o.axis, o.surface) && poleOf(o.axis, o.core); });
    S.contrastPreset = '';
    S.customItems = [];
    if (Array.isArray(blk.custom)) {
      S.customItems = blk.custom.filter(function (it) { return it && it.id && it.text; }).map(function (it) {
        return { id: String(it.id), text: String(it.text), g: 'n', kind: it.kind || 'trait', actor: it.actor || 'char', context: it.context || 'general', matureLevel: it.matureLevel || 'none', setting: ['universal'], custom: true, canonical: String(it.id) };
      });
    }
    syncCuSeq();
    var r = applyPickedIds(blk.ids);
    renderBlocks(); paintStatic(); renderFooter(); save();
    toast(cv('套用 ') + r.ok + cv(' 条') + (r.bad ? cv('，忽略 ') + r.bad + cv(' 条') : ''));
  }

  function doMore(k) {
    if (k === 'ids') {
      closeModal('morebox');
      var raw = prompt(cv('贴上卡片码：名／句／轴／反／id'));
      if (raw) applyBlock(raw);
    } else if (k === 'copyids') {
      var ids = allIds();
      if (!ids.length && !selectedAxes().length && !S.overrides.length && !S.customItems.length) { toast(cv('还没选任何项目')); return; }
      copyText(cardCode(), cv('已复制卡片码')); closeModal('morebox');
    } else if (k === 'link') {
      var ids2 = allIds();
      if (!ids2.length && !selectedAxes().length && !S.overrides.length && !S.customItems.length) { toast(cv('还没选任何项目')); return; }
      var h = 'i=' + ids2.join(',');
      if (S.name.trim()) h += '&n=' + encodeURIComponent(S.name.trim());
      if (S.core.trim()) h += '&c=' + encodeURIComponent(S.core.trim());
      if (S.type) h += '&t=' + encodeURIComponent(S.type);
      if (selectedAxes().length) h += '&ax=' + encodeURIComponent(JSON.stringify(S.axes));
      if (S.overrides.length) h += '&ov=' + encodeURIComponent(JSON.stringify(S.overrides));
      if (S.customItems.length) h += '&oc=' + encodeURIComponent(JSON.stringify(S.customItems));
      if (S.gender) h += '&g=' + encodeURIComponent(S.gender);
      if (S.setting && S.setting !== 'all') h += '&s=' + encodeURIComponent(S.setting);
      copyText(location.href.split('#')[0] + '#' + h, cv('已复制分享连结')); closeModal('morebox');
    } else if (k === 'export') {
      var o = {
        v: 5, name: S.name, core: S.core, type: S.type, theme: S.theme, gender: S.gender, setting: S.setting,
        mature: S.mature, dark: S.dark, onlyPicked: S.onlyPicked, mode: S.mode,
        axes: S.axes, overrides: S.overrides, picked: S.picked, customItems: S.customItems, cuSeq: S.cuSeq
      };
      copyText(JSON.stringify(o), cv('已复制 JSON')); closeModal('morebox');
    } else if (k === 'import') {
      closeModal('morebox');
      var raw2 = prompt(cv('贴上之前汇出的 JSON')); if (!raw2) return;
      var x; try { x = JSON.parse(raw2); } catch (e) { toast(cv('JSON 格式不对')); return; }
      if (x.name != null) S.name = String(x.name);
      if (x.core != null) S.core = String(x.core);
      if (x.type != null) S.type = String(x.type);
      if (x.gender != null) S.gender = String(x.gender);
      if (x.setting != null) S.setting = String(x.setting);
      if (x.mature != null) S.mature = !!x.mature;
      if (x.dark != null) S.dark = !!x.dark;
      if (x.theme === 'light' || x.theme === 'dark') S.theme = x.theme;
      if (x.onlyPicked != null) S.onlyPicked = !!x.onlyPicked;
      if (x.mode === 'tag' || x.mode === 'ai') S.mode = x.mode;
      if (x.axes) AXES.forEach(function (a) { S.axes[a.id] = typeof x.axes[a.id] === 'string' ? x.axes[a.id] : ''; });
      if (Array.isArray(x.overrides)) S.overrides = x.overrides.filter(function (o) { return o && axisById(o.axis); }).map(function (o) { return { axis: o.axis, surface: o.surface, when: o.when, core: o.core, note: o.note || '' }; });
      if (x.picked) DIM.forEach(function (d) { S.picked[d] = Array.isArray(x.picked[d]) ? x.picked[d].filter(function (id) { return idxOf(d, id) >= 0; }) : []; });
      if (Array.isArray(x.customItems)) S.customItems = x.customItems.filter(function (it) { return it && it.id && it.text; }).map(function (it) { return { id: String(it.id), text: String(it.text), g: 'n', kind: it.kind || 'trait', actor: it.actor || 'char', context: it.context || 'general', matureLevel: it.matureLevel || 'none', setting: ['universal'], custom: true, canonical: String(it.id) }; });
      syncCuSeq();
      if (x.cuSeq) S.cuSeq = x.cuSeq;
      var ne2 = $('#name'), ce2 = $('#core'); if (ne2) ne2.value = S.name; if (ce2) ce2.value = S.core;
      renderBlocks(); paintStatic(); renderFooter(); save(); toast(cv('已汇入'));
    } else if (k === 'share') {
      var txt = currentText();
      if (navigator.share) navigator.share({ text: txt }).then(function () { closeModal('morebox'); }, function () {});
      else { copyText(txt); closeModal('morebox'); }
    } else if (k === 'expand') {
      $$('details.sec').forEach(function (d) { d.open = true; });
      closeModal('morebox');
    } else if (k === 'collapse') {
      $$('details.sec').forEach(function (d) { d.open = false; });
      closeModal('morebox');
    }
  }

  function parseStateFromHash() {
    var h = (location.hash || '').replace(/^#/, '');
    if (!h) return false;
    var q = null;
    try { q = new URLSearchParams(h); } catch (e) { return false; }
    if (!q) return false;
    var any = false;
    if (q.get('n')) { S.name = q.get('n'); any = true; }
    if (q.get('c')) { S.core = q.get('c'); any = true; }
    if (q.get('t')) { S.type = q.get('t'); any = true; }
    if (q.get('g')) { S.gender = q.get('g'); any = true; }
    if (q.get('s')) { S.setting = q.get('s'); any = true; }
    if (q.get('ax')) { try { var ax = JSON.parse(q.get('ax')); AXES.forEach(function (a) { S.axes[a.id] = typeof ax[a.id] === 'string' ? ax[a.id] : ''; }); any = true; } catch (e) {} }
    if (q.get('ov')) { try { var ov = JSON.parse(q.get('ov')); if (Array.isArray(ov)) { S.overrides = ov.filter(function (o) { return o && axisById(o.axis); }).map(function (o) { return { axis: o.axis, surface: o.surface, when: o.when, core: o.core, note: o.note || '' }; }); any = true; } } catch (e) {} }
    if (q.get('oc')) { try { var oc = JSON.parse(q.get('oc')); if (Array.isArray(oc)) { S.customItems = oc.filter(function (it) { return it && it.id && it.text; }).map(function (it) { return { id: String(it.id), text: String(it.text), g: 'n', kind: it.kind || 'trait', actor: it.actor || 'char', context: it.context || 'general', matureLevel: it.matureLevel || 'none', setting: ['universal'], custom: true, canonical: String(it.id) }; }); syncCuSeq(); any = true; } } catch (e) {} }
    if (q.get('i')) { if (!q.get('oc')) S.customItems = []; applyPickedIds(q.get('i')); any = true; }
    if (any) { var ne = $('#name'), ce = $('#core'); if (ne) ne.value = S.name; if (ce) ce.value = S.core; renderBlocks(); paintStatic(); renderFooter(); save(); }
    return any;
  }

  function accordionOpen(d) {
    if (!d || d.tagName !== 'DETAILS' || !d.open) return;
    if (d.parentElement && d.parentElement.id === 'blocks') {
      $$('#blocks > details').forEach(function (x) { if (x !== d) x.open = false; });
    } else if (d.closest('#librarySection')) {
      if (d.classList.contains('sub')) {
        var group = d.closest('details[data-group]');
        if (group) group.querySelectorAll('details.sub').forEach(function (x) { if (x !== d) x.open = false; });
      } else if (d.dataset && d.dataset.group) {
        var wrap = d.parentElement;
        if (wrap) Array.prototype.forEach.call(wrap.children, function (x) { if (x !== d && x.tagName === 'DETAILS') x.open = false; });
      }
    }
    setTimeout(function () {
      try { d.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      catch (e) { try { d.scrollIntoView(); } catch (e2) {} }
    }, 30);
  }

  /* ---------- init ---------- */
  function init() {
    load();
    var ne = $('#name'), ce = $('#core');
    if (ne) ne.value = S.name; if (ce) ce.value = S.core;
    paintStatic();
    renderBlocks();
    renderPresets();
    renderMore();
    renderFooter();
    ['preset', 'morebox'].forEach(wireModal);

    $('#matureBtn').addEventListener('click', function () {
      S.mature = !S.mature; paintStatic(); refreshAllOpts(); save();
    });
    $('#darkBtn').addEventListener('click', function () {
      S.dark = !S.dark; paintStatic(); refreshAllOpts(); save();
    });
    $('#themeBtn').addEventListener('click', function () {
      S.theme = S.theme === 'dark' ? 'light' : 'dark'; paintStatic(); save();
    });
    $('#onlyBtn').addEventListener('click', function () {
      S.onlyPicked = !S.onlyPicked; paintStatic(); refreshAllOpts(); save();
    });
    $('#modeBtn').addEventListener('click', function () {
      S.mode = S.mode === 'ai' ? 'tag' : 'ai'; renderFooter(); save();
    });
    $('#name').addEventListener('input', function () { S.name = this.value; renderFooter(); save(); });
    $('#core').addEventListener('input', function () { S.core = this.value; renderFooter(); save(); });
    $('#gender').addEventListener('change', function () { S.gender = this.value; refreshAllOpts(); save(); });
    $('#setting').addEventListener('change', function () { S.setting = this.value; refreshAllOpts(); save(); });
    $('#copy').addEventListener('click', function () { copyText(currentText()); });
    $('#toggle').addEventListener('click', function () {
      var out = $('#out'); out.classList.toggle('show');
      this.textContent = out.classList.contains('show') ? cv('收起') : cv('预览');
    });
    $('#clear').addEventListener('click', function () {
      if (!pickedCount() && !S.name && !S.core && !selectedAxes().length && !S.overrides.length && !S.customItems.length) { toast(cv('已经是空的')); return; }
      if (!confirm(cv('清空所有选项？（名字与核心句保留）'))) return;
      DIM.forEach(function (d) { S.picked[d] = []; });
      S.customItems = []; AXES.forEach(function (a) { S.axes[a.id] = ''; });
      S.overrides = []; S.contrastPreset = ''; S.type = '';
      renderBlocks(); paintStatic(); renderFooter(); save(); toast(cv('已清空'));
    });
    $('#presetBtn').addEventListener('click', function () {
      var ps = $('#presetSearch'); if (ps) { ps.value = ''; filterPresets(); }
      openModal('preset');
    });
    var ps = $('#presetSearch'); if (ps) ps.addEventListener('input', filterPresets);
    $('#presetClose').addEventListener('click', function () { closeModal('preset'); });
    $('#more').addEventListener('click', function () { openModal('morebox'); });
    $('#moreClose').addEventListener('click', function () { closeModal('morebox'); });

    $('#blocks').addEventListener('click', function (e) {
      var t = e.target;
      var sum = t.closest && t.closest('summary');
      if (sum) {
        var det = sum.parentElement;
        if (det && det.tagName === 'DETAILS') setTimeout(function () { accordionOpen(det); }, 0);
        return;
      }
      var tab = t.closest && t.closest('[data-board-tab]');
      if (tab) { S.boardGroup = tab.dataset.boardTab; renderBoard(); save(); return; }
      var axis = t.closest && t.closest('[data-axis]');
      if (axis) { toggleAxis(axis.dataset.axis, axis.dataset.key); return; }
      var ovd = t.closest && t.closest('[data-ov-del]');
      if (ovd) { removeOverride(+ovd.dataset.ovDel); return; }
      var ova = t.closest && t.closest('[data-ov-add]');
      if (ova) { addOverride(); return; }
      var ovc = t.closest && t.closest('[data-ov-clear]');
      if (ovc) { clearOverrides(); return; }
      var cud = t.closest && t.closest('[data-custom-del]');
      if (cud) { removeCustom(cud.dataset.customDel); return; }
      var cua = t.closest && t.closest('[data-custom-add]');
      if (cua) { addCustom(); return; }
      var opt = t.closest && t.closest('.opt');
      if (opt) { toggle(opt.dataset.dim, opt.dataset.id); return; }
    });
    $('#blocks').addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'ovAxis') { syncOverrideForm(); return; }
      if (t.id === 'ovPreset') {
        if (t.value) applyContrastPreset(t.value);
        else { S.contrastPreset = ''; save(); }
        return;
      }
    });

    $('#blocks').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.id === 'cuText') { e.preventDefault(); addCustom(); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeModal('preset'); closeModal('morebox'); }
    });
    parseStateFromHash();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
