const { JSDOM } = require('jsdom');
const http = require('http'), fs = require('fs'), path = require('path');
const DIR = path.resolve(__dirname, '../v5');
const MIME = { '.html': 'text/html', '.js': 'application/javascript' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  const f = path.join(DIR, u === '/' ? 'index.html' : u);
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'text/plain' });
    res.end(d);
  });
});
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const dom = await JSDOM.fromURL('http://127.0.0.1:' + port + '/', {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true
  });
  const w = dom.window, d = w.document;
  w.confirm = () => true;
  w.HTMLElement.prototype.scrollIntoView = function () {};
  await wait(900);
  const $ = s => d.querySelector(s), $$ = s => Array.from(d.querySelectorAll(s));
  const log = [];
  const ok = (n, c, e) => { log.push((c ? 'PASS  ' : 'FAIL  ') + n + (e ? '   [' + e + ']' : '')); if (!c) process.exitCode = 1; };
  const setVal = (sel, val) => { const el = $(sel); el.value = val; el.dispatchEvent(new w.Event('input', { bubbles: true })); };

  ok('版本 5.x', /^5\./.test(w.SHEET_META.version), w.SHEET_META.version);
  ok('5 个库分组', w.SHEET_GROUPS.length === 5, w.SHEET_GROUPS.length);
  ok('11 组精选（含节奏）', w.SHEET_BOARD.length === 11, w.SHEET_BOARD.length);
  ok('16 轴', w.SHEET_AXES.length === 16, w.SHEET_AXES.length);
  ok('原型 30 个', w.SHEET_PRESETS.length >= 30, w.SHEET_PRESETS.length);
  ok('原型含新增类型', ['外冷内热','白切黑','病娇','社恐','恋爱脑','冷血掌权者'].every(n => w.SHEET_PRESETS.some(p => p.name === n)), w.SHEET_PRESETS.map(p => p.name).join(' | '));
  const total = Object.values(w.SHEET_DATA).reduce((a, b) => a + b.length, 0);
  const allIds = Object.values(w.SHEET_DATA).flat().map(it => it.id);
  ok('所有 ID 唯一（含中文 ID）', new Set(allIds).size === allIds.length, new Set(allIds).size + '/' + allIds.length);
  ok('性癖节奏使用 k-节奏 前缀', allIds.some(id => id.startsWith('k-节奏-')) && allIds.some(id => id.startsWith('k-性癖-')), allIds.filter(id => id.startsWith('k-节奏-')).slice(0, 3).join(','));
  ok('新库总条目约 1300', total >= 1250 && total <= 1450, total);
  ok('抽象性格词 430+', w.SHEET_DATA['性格词'].length >= 430, w.SHEET_DATA['性格词'].length);
  ok('抽象欲望词 40+', w.SHEET_DATA['欲望词'].length >= 40, w.SHEET_DATA['欲望词'].length);
  const kinkTotal = ['亲密角色', '性癖', '性癖节奏', '事后', '边界'].reduce((a, k) => a + w.SHEET_DATA[k].length, 0);
  ok('性癖标签 230+', kinkTotal >= 230, kinkTotal);
  ok('口癖 145+ / 称呼 35+', w.SHEET_DATA['口癖'].length >= 145 && w.SHEET_DATA['称呼与叫法'].length >= 35, w.SHEET_DATA['口癖'].length + '/' + w.SHEET_DATA['称呼与叫法'].length);
  ok('第二轮抽象词：偏执/焦虑/恋爱脑/御姐/控制狂',
    ['偏执','焦虑','恋爱脑','御姐','控制狂'].every(x => w.SHEET_DATA['性格词'].some(it => it.text === x)),
    ['偏执','焦虑','恋爱脑','御姐','控制狂'].filter(x => !w.SHEET_DATA['性格词'].some(it => it.text === x)).join(','));
  const factDims = ['对家人','学校职场','金钱消费','学习工作','竞争合作','被对待','身体状态','生活习惯','亲密非性'];
  ok('第二轮场景事实组齐全', factDims.every(k => w.SHEET_DATA[k] && w.SHEET_DATA[k].length >= 10), factDims.map(k => k + ':' + (w.SHEET_DATA[k] ? w.SHEET_DATA[k].length : 0)).join(' '));
  ok('性癖细分类有 多人/宠物/年龄差/电话/玩具/身体部位',
    ['多人','宠物','年龄差','电话','玩具','胸'].every(x => w.SHEET_DATA['性癖'].some(it => it.text.includes(x))),
    ['多人','宠物','年龄差','电话','玩具','胸'].filter(x => !w.SHEET_DATA['性癖'].some(it => it.text.includes(x))).join(','));
  ok('文艺类抽象词覆盖', ['诗性','病弱','破碎感','多愁善感','书卷气'].every(x => w.SHEET_DATA['性格词'].some(it => it.text === x)),
    ['诗性','病弱','破碎感','多愁善感','书卷气'].filter(x => !w.SHEET_DATA['性格词'].some(it => it.text === x)).join(','));
  ok('文艺类口癖/爱好/剧情', w.SHEET_DATA['口癖'].some(it => it.text === '喜欢引用诗句') && w.SHEET_DATA['小癖好'].some(it => it.text === '{角色}会弹琴。') && w.SHEET_DATA['剧情钩子'].some(it => it.text === '{角色}在等一场雪。'));
  ok('肉文类细项覆盖', ['口交','内射','深喉','吞精','潮吹','说脏话'].every(x => w.SHEET_DATA['性癖'].some(it => it.text.includes(x))),
    ['口交','内射','深喉','吞精','潮吹','说脏话'].filter(x => !w.SHEET_DATA['性癖'].some(it => it.text.includes(x))).join(','));
  ok('节奏 30+ / 一夜十三郎', w.SHEET_DATA['性癖节奏'].length >= 30 && w.SHEET_DATA['性癖节奏'].some(it => it.text.includes('一夜十三郎')), w.SHEET_DATA['性癖节奏'].length);
  const allTexts = Object.values(w.SHEET_DATA).flat().map(it => it.text);
  const dupTexts = allTexts.filter((t, i) => allTexts.indexOf(t) !== i);
  ok('全库无重复文本', dupTexts.length === 0, dupTexts.slice(0, 5).join(' | '));
  const kTexts = w.SHEET_DATA['性癖'].map(it => it.text);
  ok('潮吹/失禁已合并为同一条', kTexts.some(t => t.includes('潮吹/失禁')) && !kTexts.includes('{角色}喜欢潮吹。') && !kTexts.includes('{角色}喜欢失禁（合意）。'), kTexts.filter(t => t.includes('潮吹') || t.includes('失禁')).join(' | '));
  ok('一夜十三郎已合并一夜很多次', w.SHEET_DATA['性癖节奏'].some(it => it.text.includes('一夜十三郎（一夜很多次）')) && !w.SHEET_DATA['性癖节奏'].some(it => it.text === '{角色}喜欢一夜很多次。'));
  ok('同义项已合并', kTexts.some(t => t.includes('禁忌/背德')) && kTexts.some(t => t.includes('权力差/身份差')) && kTexts.some(t => t.includes('玩具或器具')) && kTexts.some(t => t.includes('堵嘴或口塞')) && !kTexts.some(t => t === '{角色}喜欢背德。' || t === '{角色}喜欢身份差。' || t === '{角色}喜欢器具。' || t === '{角色}施受同体。'));
  ok('无繁简开关 / 只用简体 / 不再加载 t2s',
    !d.querySelector('#langBtn') && d.documentElement.lang === 'zh-CN' && !Array.from(d.scripts).some(sc => (sc.src || '').includes('t2s')),
    d.documentElement.lang + ' / langBtn=' + !!d.querySelector('#langBtn'));
  ok('默认夜间模式', d.documentElement.getAttribute('data-theme') === 'dark' && !!$('#themeBtn') && $('#themeBtn').textContent === '开灯', d.documentElement.getAttribute('data-theme') + ' / ' + ($('#themeBtn') && $('#themeBtn').textContent));
  $('#themeBtn').click(); await wait(80);
  ok('关灯键切到白天', d.documentElement.getAttribute('data-theme') === 'light' && $('#themeBtn').textContent === '关灯', d.documentElement.getAttribute('data-theme') + ' / ' + $('#themeBtn').textContent);
  $('#themeBtn').click(); await wait(80);
  ok('再点回夜间', d.documentElement.getAttribute('data-theme') === 'dark' && $('#themeBtn').textContent === '开灯', d.documentElement.getAttribute('data-theme') + ' / ' + $('#themeBtn').textContent);
  ok('只看已选按钮有状态', $('#onlyBtn').textContent === '只看已选：关', $('#onlyBtn').textContent);
  $('#onlyBtn').click(); await wait(60);
  ok('只看已选可切换', $('#onlyBtn').textContent === '只看已选：开' && $('#onlyBtn').classList.contains('on'), $('#onlyBtn').textContent);
  $('#onlyBtn').click(); await wait(60);
  // 手风琴：默认只开一个，打开新框关闭旧框
  const topDetails = $$('#blocks > details');
  ok('主区块默认只开一个', topDetails.filter(x => x.open).length === 1 && $('#axisSection').open, topDetails.map(x => x.id + ':' + x.open).join(' '));
  $('#contrastSection > summary').click(); await wait(80);
  ok('打开反差会关掉轴', $('#contrastSection').open && !$('#axisSection').open && !$('#boardSection').open, $$('#blocks > details').map(x => x.id + ':' + x.open).join(' '));
  $('#boardSection > summary').click(); await wait(80);
  ok('打开精选会关掉反差', $('#boardSection').open && !$('#contrastSection').open, $$('#blocks > details').map(x => x.id + ':' + x.open).join(' '));
  $('#librarySection > summary').click(); await wait(80);
  ok('打开全库会关掉精选', $('#librarySection').open && !$('#boardSection').open, $$('#blocks > details').map(x => x.id + ':' + x.open).join(' '));
  const libGroups = $$('#librarySection details.sec[data-group]');
  if (libGroups.length >= 2) {
    libGroups[0].querySelector('summary').click(); await wait(80);
    libGroups[1].querySelector('summary').click(); await wait(80);
    ok('全库分组也是手风琴', libGroups[1].open && !libGroups[0].open, libGroups.map(x => (x.dataset.group || '') + ':' + x.open).join(' '));
  }

  // 原型搜索
  $('#presetBtn').click(); await wait(80);
  const ps = $('#presetSearch');
  ok('原型搜索框存在', !!ps);
  if (ps) {
    ps.value = '病娇'; ps.dispatchEvent(new w.Event('input', { bubbles: true })); await wait(60);
    const vis = $$('#presetList button').filter(b => b.style.display !== 'none');
    ok('原型搜索可过滤', vis.length === 1 && vis[0].textContent.includes('病娇'), vis.map(b => b.textContent).join(' | '));
    ps.value = ''; ps.dispatchEvent(new w.Event('input', { bubbles: true })); await wait(60);
    ok('清空搜索恢复全部原型', $$('#presetList button').filter(b => b.style.display !== 'none').length === w.SHEET_PRESETS.length, $$('#presetList button').filter(b => b.style.display !== 'none').length);
  }
  $('#presetClose').click(); await wait(50);

  // 打开原型，加载“冷脸热心”
  setVal('#name', '温以沫');
  setVal('#core', '表面冷傲高不可攀，骨子里热心、搞笑、脑补过剩、力气大。');
  $('#presetBtn').click(); await wait(80);
  const btns = $$('#presetList button');
  const coldFace = btns.find(b => b.textContent.includes('冷脸热心'));
  ok('存在冷脸热心原型', !!coldFace, btns.map(b => b.querySelector('b') && b.querySelector('b').textContent).join(' | '));
  if (coldFace) coldFace.click();
  await wait(250);
  let out = $('#out').value;
  ok('AI 版有角色名', out.includes('【角色】温以沫'), out.split('\n')[0]);
  ok('AI 版有核心', out.includes('【核心】表面冷傲高不可攀'), out.split('\n').find(l => l.startsWith('【核心】')));
  const traits = ['冷傲', '高冷', '高不可攀', '热心肠', '搞笑女', '脑补过剩', '人缘好', '脑回路清奇', '正义感爆棚', '力气大'];
  ok('性格词覆盖冷傲/热心/搞笑/脑补/人缘/清奇/正义/力气',
    traits.every(t => out.includes(t)), out.split('\n').find(l => l.startsWith('【性格】')));
  ok('说话段有劝人讲道理/引用狗血剧/跑题/举倒霉例子/疼了先喊疼/同学/不是打断/你听我说',
    ['劝人时爱讲人生道理', '劝人时会引用狗血剧', '劝人时会突然跑题', '劝人时爱举自己更倒霉的例子', '疼了先喊疼再继续', '对陌生人叫「同学」', '喜欢说「不是」打断', '喜欢说「你听我说」'].every(t => out.includes(t)),
    out.split('\n').find(l => l.startsWith('【说话】')));
  ok('对别人段有高处边缘/拖走/拖倒/狗血剧/冷脸破功/正义/人缘',
    ['看到有人坐在高处边缘', '力气大得能一把把人拖走', '力气大得能把人拖倒', '不笑的时候看起来高不可攀', '看到别人受委屈时会出头', '和谁都能聊两句'].every(t => out.includes(t)) && out.includes('爱看狗血电视剧'),
    out.split('\n').filter(l => l.startsWith('【对别人】') || l.startsWith('【行为】')).join(' || '));
  ok('剧情钩子有拉回危险边缘', out.includes('刚把一个人从危险边缘拉回来'), out.split('\n').find(l => l.startsWith('【剧情钩子】')));
  ok('AI 版没有禁制段', !out.includes('【禁止】'));
  ok('AI 版没有未替换占位符', !/\{角色\}|\{用户\}/.test(out));
  const tradRe = new RegExp('[\\u5c0d\\u500b\\u9019\\u8aac\\u6642\\u9593\\u904e\\u9084\\u9ebc\\u70ba\\u8207\\u5c07\\u65bc\\u4e26\\u4f86\\u5f8c\\u5f9e\\u7121\\u958b\\u95dc\\u9580\\u55ce\\u9ad4]');
  ok('数据无常见繁体字', !tradRe.test(JSON.stringify(w.SHEET_DATA)));
  ok('AI 版把角色/用户映射成你/对方', out.includes('你') && !out.includes('{角色}'));

  // 加一条故事特有剧情钩子：学校/大二校花
  setVal('#cuText', '京都大学大二校花。');
  $('#cuKind').value = 'plot'; $('#cuActor').value = 'char'; $('#cuContext').value = 'general'; $('#cuMature').value = 'none';
  $('[data-custom-add]').click(); await wait(120);
  out = $('#out').value;
  ok('自定义剧情钩子进入输出', out.includes('京都大学大二校花。'), out.split('\n').find(l => l.startsWith('【剧情钩子】')));
  // 回车添加自订
  setVal('#cuText', '回车添加测试。');
  $('#cuKind').value = 'trait'; $('#cuActor').value = 'char'; $('#cuContext').value = 'general'; $('#cuMature').value = 'none';
  $('#cuText').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(120);
  out = $('#out').value;
  ok('自定义框回车可添加', out.includes('回车添加测试。'), out.split('\n').slice(-2).join(' | '));

  console.log(log.join('\n'));
  console.log('\n' + log.filter(x => x.startsWith('PASS')).length + '/' + log.length + ' 通过');
  console.log('\n--- 温以沫 AI 版输出 ---\n' + out);

  // 第二个自检：表里反差
  $('#presetBtn').click(); await wait(80);
  const btns2 = $$('#presetList button');
  const table = btns2.find(b => b.textContent.includes('表里反差'));
  ok('存在表里反差原型', !!table);
  if (table) table.click();
  await wait(250);
  const out2 = $('#out').value;
  ok('表里反差：核心替换', out2.includes('【核心】表面正直克制，私下施虐支配。'), out2.split('\n').find(l => l.startsWith('【核心】')));
  ok('表里反差：核心输入框同步', $('#core').value === '表面正直克制，私下施虐支配。', $('#core').value);
  ok('表里反差：性格有正直/克制/端庄',
    ['正直', '克制', '端庄'].every(t => out2.includes(t)), out2.split('\n').find(l => l.startsWith('【性格】')));
  ok('表里反差：亲密角色有施虐/支配', out2.includes('【亲密角色】') && out2.includes('偏施虐') && out2.includes('偏支配'),
    out2.split('\n').find(l => l.startsWith('【亲密角色】')));
  ok('表里反差：偏好有施虐/羞辱/轻痛/留痕/惩罚',
    ['喜欢对对方施虐', '喜欢语言羞辱对方', '喜欢对对方轻痛', '喜欢留痕在隐蔽处', '喜欢惩罚对方'].every(t => out2.includes(t)),
    out2.split('\n').find(l => l.startsWith('【你的偏好（你主动）】')));
  ok('表里反差：公开/私下事实', out2.includes('在公开场合维持克制，私下才放开'), out2.split('\n').find(l => l.startsWith('【对亲近的人】')));
  ok('表里反差：无禁制', !out2.includes('【禁止】'));
  ok('表里反差：无占位符', !/\{角色\}|\{用户\}|\{用户\}/.test(out2));

  // 所有原型都能加载并产出内容
  $('#presetBtn').click(); await wait(80);
  const allPresetBtns = $$('#presetList button');
  let presetOk = 0, presetErr = '';
  for (const b of allPresetBtns) {
    try {
      b.click(); await wait(25);
      if ($('#out').value.trim().length > 0) presetOk++; else presetErr += (b.textContent || '').slice(0, 12) + ':empty;';
    } catch (e) { presetErr += (b.textContent || '').slice(0, 12) + ':err;'; }
  }
  ok('所有原型都能加载出内容', presetOk === allPresetBtns.length && allPresetBtns.length >= 28, presetOk + '/' + allPresetBtns.length + ' ' + presetErr);

  // 用户提供的原始卡片码：中文 ID + k-节奏
  const cardCode = `名：庞付权
句：东南亚，二十六岁。明面上是富商，名字在暗处比钱好用。女人来得勤、换得快，从不留人过夜，也不谈情分。你父亲的债，把你抵到了他面前。
型：腹黑／心机型
轴：temp=cold;active=active;dom=dom;mind=rational;restraint=restraint;talk=quiet;soph=experienced;sane=sane;direct=direct;control=control;trust=suspicious;altruism=self
反：restraint:restraint>indulge@only_in_intimacy
id：d-009,d-013,d-032,p-010,t-001,t-025,t-083,t-135,t-348,t-362,t-258,t-140,v-074,v-022,v-096,v-080,a-006,a-014,a-035,f-对外-006,f-对外-009,f-对外-011,f-对外-010,f-对用-020,f-对敌-001,f-对敌-005,f-对敌-009,f-对敌-011,f-冲突-001,f-冲突-009,f-冲突-012,f-被拒-008,f-被拒-003,f-情绪-001,f-情绪-005,f-恐惧-009,f-失控-006,f-失控-003,f-肢体-001,f-肢体-007,f-肢体-012,f-独处-005,f-独处-007,f-金钱-004,f-生活-008,f-生活-009,k-亲密-001,k-亲密-008,k-亲密-010,k-亲密-004,k-性癖-047,k-性癖-045,k-性癖-007,k-性癖-011,k-性癖-015,k-性癖-143,k-性癖-061,k-节奏-018,k-节奏-005,k-节奏-024,k-事后-007,k-事后-005,k-边界-001,k-边界-004`;
  $('#more').click(); await wait(80);
  const pasteBtn = $$('#moreList button').find(b => b.textContent.includes('贴上卡片码'));
  ok('卡片码粘贴入口存在', !!pasteBtn);
  w.prompt = () => cardCode;
  if (pasteBtn) pasteBtn.click();
  await wait(350);
  ok('卡片码 64 条全部载入', $$('#chips .chip').length === 64 && $('#statL').textContent.includes('64'), $('#statL').textContent + ' / chips=' + $$('#chips .chip').length);
  ok('卡片码名字/核心/12 轴/1 反差', $('#name').value === '庞付权' && $('#core').value.includes('东南亚，二十六岁') && $('#statL').textContent.includes('12 轴') && $('#statL').textContent.includes('1 反差'), $('#statL').textContent);
  const out3 = $('#out').value;
  ok('卡片码中文 ID 的行为/性癖/节奏正确',
    ['喜欢拍打对方', '喜欢掐对方', '喜欢留痕在隐蔽处', '喜欢命令对方', '喜欢语言羞辱对方', '喜欢内射对方', '喜欢惩罚对方', '喜欢不给喘息', '喜欢连续多次', '喜欢抢节奏', '不接受公开', '不接受第三人'].every(x => out3.includes(x)),
    out3.split('\n').filter(l => /偏好|节奏|边界/.test(l)).join(' || '));
  console.log('\n--- 卡片码与表里反差自检 ---\n' + log.slice(-15).join('\n'));
  console.log('\n总计 ' + log.filter(x => x.startsWith('PASS')).length + '/' + log.length + ' 通过');
  if (process.exitCode) {
    console.log('\n--- 表里反差输出 ---\n' + out2);
  }
  dom.window.close(); server.close();
})().catch(e => { console.error('崩溃:', e); process.exit(1); });
