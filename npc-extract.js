/* npc-extract.js — v2.9.38
 * 在 QQ 创建/导入 char（聊天角色，群聊除外）时，自动从 TA 的人设里提取「认识的人」，
 * 弹窗让用户勾选，确认后批量添加为 NPC 并关联到该角色。纯本地文本提取，离线可用。
 * 不改动混淆的 script.js：hook db.chats.put 检测新建 char 且带人设时触发。
 */
(function () {
  'use strict';
  if (window.__npcExtractLoaded) return;
  window.__npcExtractLoaded = true;

  var seenIds = null;      // 已知角色 id 集合
  var busy = false;        // 防止并发弹窗
  var DONE_KEY = 'ephone-npc-extract-done'; // { [chatId]: 1 }

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function doneMap() {
    try { return JSON.parse(localStorage.getItem(DONE_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function markDone(id) {
    var m = doneMap(); m[String(id)] = 1;
    try { localStorage.setItem(DONE_KEY, JSON.stringify(m)); } catch (e) {}
  }
  function isDone(id) { return !!doneMap()[String(id)]; }
  function personaOf(chat) {
    var s = chat && chat.settings ? chat.settings : {};
    return String(s.aiPersona || chat.persona || '').trim();
  }

  /* ---------- 从人设文本提取"认识的人" ---------- */
  var REL_WORDS = '好朋友|闺蜜|发小|知己|死党|同事|同学|室友|搭档|合作伙伴|邻居|恋人|男朋友|女朋友|男友|女友|妻子|丈夫|老婆|老公|妈妈|父亲|母亲|爸爸|妹妹|姐姐|弟弟|哥哥|儿子|女儿|老师|导师|学生|上司|领导|下属|师傅|徒弟|朋友|熟人';
  function extractKnown(text) {
    text = String(text || '');
    if (!text) return [];
    var found = [];
    function add(name, rel) {
      name = String(name || '').trim();
      // 逐层剥掉前缀修饰：叫/是/和/跟/与/同/认识/我的/TA的 + "XX班的" 类修饰
      var changed = true;
      while (changed) {
        changed = false;
        var n2 = name.replace(/^(?:叫|是|和|跟|与|同|认识|我的|他的|她的|TA的|自己的|一位|一个|有个)[：: ]*/, '')
          .replace(/^[\u4e00-\u9fa5]{1,3}班的/, '');
        if (n2 !== name) { name = n2; changed = true; }
      }
      name = name.replace(/[，,。.；;、\s）.）】]$/g, '');
      if (!name || name.length > 12) return;
      if (/^(我|他|她|它|你|TA|ta|某人|大家|众人|自己|本人|用户|对方|这人|那人|我的|她的|他的)$/.test(name)) return;
      if (/^\d+$/.test(name)) return;
      if (!/[\u4e00-\u9fa5A-Za-z]/.test(name)) return;
      if (found.some(function (x) { return x.name === name; })) return;
      found.push({ name: name, rel: rel || '认识的人' });
    }
    var re, m;
    // 名字 + 是 + (我/TA)的 + 关系
    re = new RegExp('([\\u4e00-\\u9fa5]{2,6}|[A-Za-z][A-Za-z\\s]{1,12})[^\\u4e00-\\u9fa5A-Za-z0-9]{0,3}是(?:我|TA|她|他)的(' + REL_WORDS + ')', 'g');
    while ((m = re.exec(text)) !== null) add(m[1], m[2]);
    // (我/她/他)的 + 关系 + (叫/是/名叫) + 名字，或关系 + 名字
    re = new RegExp('(?:我|TA|她|他)的?(' + REL_WORDS + ')(?:叫|是|名叫|名字叫)?[^\\u4e00-\\u9fa5A-Za-z0-9]{0,3}([\\u4e00-\\u9fa5]{2,6}|[A-Za-z][A-Za-z\\s]{1,12})', 'g');
    while ((m = re.exec(text)) !== null) add(m[2], m[1]);
    // 关系 + 是/叫 + 名字（如"闺蜜是苏晓晓"）
    re = new RegExp('(' + REL_WORDS + ')(?:是|叫|名叫)[^\\u4e00-\\u9fa5A-Za-z0-9]{0,2}([\\u4e00-\\u9fa5]{2,6}|[A-Za-z][A-Za-z\\s]{1,12})', 'g');
    while ((m = re.exec(text)) !== null) add(m[2], m[1]);
    // 名字（关系）括号标注
    re = new RegExp('([\\u4e00-\\u9fa5]{2,6}|[A-Za-z][A-Za-z\\s]{1,12})[（(](' + REL_WORDS + ')[)）]', 'g');
    while ((m = re.exec(text)) !== null) add(m[1], m[2]);
    // 和/跟/与/认识 + 名字
    re = new RegExp('(?:认识|和|跟|与)[：: ]{0,2}([\\u4e00-\\u9fa5]{2,6}|[A-Za-z][A-Za-z\\s]{1,12})', 'g');
    while ((m = re.exec(text)) !== null) add(m[1], '认识的人');
    return found.slice(0, 12);
  }

  /* ---------- 弹窗勾选 ---------- */
  function showExtractDialog(charName, people, onDone) {
    var mask = document.createElement('div');
    mask.style.cssText = 'position:fixed;inset:0;z-index:2147481600;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:20px;';
    var rows = people.map(function (p, i) {
      return '<label style="display:flex;align-items:center;gap:10px;padding:9px 4px;border-bottom:1px dashed #eee;">' +
        '<input type="checkbox" class="npc-extract-chk" data-i="' + i + '" checked style="width:18px;height:18px;accent-color:#8f6472;">' +
        '<span style="flex:1;font-size:14px;">' + esc(p.name) + ' <span style="color:#999;font-size:12px;">（' + esc(p.rel) + '）</span></span>' +
        '</label>';
    }).join('');
    mask.innerHTML = '<div style="background:#fff;width:100%;max-width:400px;border-radius:16px;padding:18px;max-height:82vh;overflow:auto;">' +
      '<div style="font-size:16px;font-weight:700;margin-bottom:4px;">识别到 TA 认识的人</div>' +
      '<div style="font-size:12px;color:#888;line-height:1.6;margin-bottom:12px;">从「' + esc(charName) + '」的人设中提取到以下人物，勾选后添加为 NPC：</div>' +
      '<div style="max-height:48vh;overflow:auto;">' + rows + '</div>' +
      '<div style="display:flex;gap:10px;margin-top:14px;">' +
        '<button class="npc-extract-cancel" style="flex:1;padding:10px;border:0;border-radius:9px;background:#eef0f4;color:#555;">取消</button>' +
        '<button class="npc-extract-ok" style="flex:1;padding:10px;border:0;border-radius:8px;background:#8f6472;color:#fff;">添加为 NPC</button>' +
      '</div></div>';
    (document.getElementById('phone-screen') || document.body).appendChild(mask);
    mask.querySelector('.npc-extract-cancel').addEventListener('click', function () { mask.remove(); onDone([]); });
    mask.querySelector('.npc-extract-ok').addEventListener('click', function () {
      var picked = [];
      [].forEach.call(mask.querySelectorAll('.npc-extract-chk'), function (c) {
        if (c.checked) picked.push(people[Number(c.getAttribute('data-i'))]);
      });
      mask.remove();
      onDone(picked);
    });
  }

  /* ---------- 写入 NPC ---------- */
  async function addNpcs(people, char) {
    if (!people.length) return;
    var tbl = window.db && window.db.npcs;
    if (!tbl) { if (window.showToast) window.showToast('未找到 NPC 数据表'); return; }
    for (var i = 0; i < people.length; i++) {
      var p = people[i];
      try {
        await tbl.add({
          name: p.name,
          persona: p.name + '，是' + (char.name || '某角色') + '的' + (p.rel || '认识的人') + '。',
          avatar: '',
          associatedWith: [char.id],
          npcGroupId: '',
          relations: {}
        });
      } catch (e) {}
    }
    if (window.showToast) window.showToast('已添加 ' + people.length + ' 个 NPC');
    try { if (window.npcRelations && window.npcRelations.reload) window.npcRelations.reload(); } catch (e) {}
  }

  /* ---------- hook db.chats.put ---------- */
  function tryInit() {
    try {
      var tbl = window.db && window.db.chats;
      if (!tbl || typeof tbl.put !== 'function' || tbl.__npcExtractHooked) return !!tbl;
      tbl.toArray().then(function (rows) {
        seenIds = {};
        (rows || []).forEach(function (r) { if (r && r.id != null) seenIds[String(r.id)] = 1; });
      }).catch(function () { seenIds = {}; });
      var origPut = tbl.put;
      tbl.put = function (obj) {
        try {
          if (obj && !obj.isGroup && obj.id != null) {
            var key = String(obj.id);
            var persona = personaOf(obj);
            var isNew = seenIds && !seenIds[key];
            if (isNew && persona.length >= 12 && !isDone(key) && !busy) {
              var people = extractKnown(persona);
              markDone(key);
              if (seenIds) seenIds[key] = 1;
              if (people.length) {
                busy = true;
                setTimeout(function () {
                  showExtractDialog(obj.name || '这个角色', people, function (picked) {
                    addNpcs(picked, obj);
                    busy = false;
                  });
                }, 500);
              }
            } else if (seenIds) seenIds[key] = 1;
          }
        } catch (e) {}
        return origPut.apply(this, arguments);
      };
      tbl.__npcExtractHooked = true;
      return true;
    } catch (e) { return false; }
  }
  var tries = 0;
  (function wait() { if (!tryInit() && tries++ < 60) setTimeout(wait, 150); })();

  window.npcExtract = { extractKnown: extractKnown, addNpcs: addNpcs, _doneKey: DONE_KEY };
})();
