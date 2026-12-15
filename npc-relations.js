/* ============================================================
 * npc-relations.js —— NPC 管理「以角色为主」的人物关联视图 (v2.9.26)
 *
 * 不改动混淆的 script.js。只在「主页 → NPC 管理」面板里，把原本扁平的
 * NPC 列表替换成「角色为主」的关联呈现：
 *   ① 角色分组清单：以每个角色(chats 且 !isGroup)为中心，把关联到它的
 *      NPC 以头像+名字小胶囊紧凑排布（一行多个、不显示关系输入框）；
 *      点 NPC 打开原生编辑器，在「关联的角色」下方填写/修改关系
 *   ② 关系图：按单个角色分卡片，角色节点居中，关联 NPC 均匀分布在圆周上，
 *      连线从中心向四周辐射，线上标签显示填写的关系文字（径向星形图）；
 *      节点统一用主题蓝灰单色，不使用多色彩色圆点
 * 两种形态用一个分段切换，状态存 localStorage['ovoii_npc_rel_mode']。
 *
 * 数据来源：IndexedDB GeminiChatDB
 *   - chats  : 角色（name / settings.aiPersona / settings.avatar），isGroup 的群聊不算角色
 *   - npcs   : NPC（name / persona / avatar / associatedWith[角色id 或 'user'] / npcGroupId）
 *              relations: { [角色id]: '关系描述' } —— 本模块写入的关系字段
 *   - npcGroups : NPC 分组（作为无关联 NPC 的兜底归类）
 *
 * 关键点：
 *   - 关联方向是「NPC.associatedWith 里装着角色 id」，这里反转成 角色 -> [NPC...]
 *   - 角色 / NPC 的 id 可能是数字，放进 HTML data-* 后会变字符串；打开原生
 *     编辑器前必须还原成原始类型，否则 db.npcs.get('101') 取不到记录（表现为
 *     编辑框里人设为空）。
 *   - 原生 NPC 编辑弹窗里的「关联的角色」下方会追加关系填写框；原生保存只
 *     update 它自己的字段，不碰 relations，保存成功后本模块再把关系写回。
 *
 * 点击角色 → 打开该角色聊天；点击 NPC → 走原生 openNpcEditor 编辑。
 * ============================================================ */
(function () {
  'use strict';

  var MODE_KEY = 'ovoii_npc_rel_mode';   // 'list' | 'graph'
  var applying = false;
  var applyTimer = null;
  var mode = 'list';
  var data = null;                        // { roles:[], npcs:[], groups:{} }
  var view = null;                        // 注入的容器
  var panel = null;                       // #qq-home-npc-panel
  var editNpcKey = null;                  // 原生弹窗当前编辑的 NPC 原始 id（null=新增）
  var assocTimer = null;
  var saveWatch = null;
  var hooked = false;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function keyOf(v) { return v == null ? '' : String(v); }
  function trim(s) { return String(s == null ? '' : s).trim(); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function copyObj(o) {
    var out = {};
    if (o && typeof o === 'object' && !Array.isArray(o)) {
      Object.keys(o).forEach(function (k) { if (typeof o[k] === 'string' && o[k]) out[k] = o[k]; });
    }
    return out;
  }

  /* ---------------- 样式 ---------------- */
  function injectStyle() {
    if ($('#npc-rel-style')) return;
    var st = document.createElement('style');
    st.id = 'npc-rel-style';
    st.textContent = [
      '#qq-home-npc-panel{position:relative;}',
      /* 隐藏原生扁平列表，但保留在 DOM 里（script.js 继续往里写数据） */
      '#qq-home-npc-panel #npc-list{display:none !important;}',
      '#qq-home-npc-panel .nr-wrap{padding:2px 0 8px;}',
      /* 分段切换 */
      '#qq-home-npc-panel .nr-switch{display:flex;gap:4px;margin:2px 0 12px;padding:3px;border-radius:10px;background:rgba(120,130,150,.10);}',
      '#qq-home-npc-panel .nr-switch button{flex:1;border:0;border-radius:8px;padding:7px 4px;font-size:12px;font-weight:600;cursor:pointer;background:transparent;color:var(--text-secondary,#777);transition:background .15s,color .15s;}',
      '#qq-home-npc-panel .nr-switch button.active{background:var(--card-bg,#fff);color:var(--text-color,#222);box-shadow:0 1px 3px rgba(0,0,0,.08);}',
      /* 统计条 */
      '#qq-home-npc-panel .nr-stat{font-size:11px;color:var(--text-secondary,#999);margin:-4px 0 4px;line-height:1.5;}',
      '#qq-home-npc-panel .nr-tip{font-size:11px;color:var(--text-secondary,#999);margin:0 0 12px;line-height:1.5;}',
      /* 角色分组清单 */
      '#qq-home-npc-panel .nr-role{border:1px solid var(--border-color,#ececec);border-radius:12px;margin-bottom:12px;overflow:hidden;background:var(--card-bg,#fff);}',
      '#qq-home-npc-panel .nr-role-hd{display:flex;align-items:center;gap:10px;padding:11px 12px;cursor:pointer;}',
      '#qq-home-npc-panel .nr-role-hd:active{background:rgba(120,130,150,.08);}',
      '#qq-home-npc-panel .nr-avatar{width:38px;height:38px;border-radius:50%;object-fit:cover;background:#e8e8e8;flex:0 0 auto;}',
      '#qq-home-npc-panel .nr-role-meta{flex:1;min-width:0;}',
      '#qq-home-npc-panel .nr-role-name{font-size:14px;font-weight:700;color:var(--text-color,#222);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '#qq-home-npc-panel .nr-role-sub{font-size:11px;color:var(--text-secondary,#999);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '#qq-home-npc-panel .nr-count{font-size:11px;color:var(--text-secondary,#999);padding:3px 8px;border-radius:10px;background:rgba(120,130,150,.10);flex:0 0 auto;}',
      '#qq-home-npc-panel .nr-npcs{display:flex;flex-wrap:wrap;gap:8px;padding:0 12px 12px;}',
      '#qq-home-npc-panel .nr-npc{display:inline-flex;align-items:center;gap:6px;padding:5px 11px 5px 5px;border-radius:18px;background:rgba(120,130,150,.10);cursor:pointer;max-width:100%;flex:0 0 auto;}',
      '#qq-home-npc-panel .nr-npc:active{background:rgba(120,130,150,.2);}',
      '#qq-home-npc-panel .nr-npc img{width:24px;height:24px;border-radius:50%;object-fit:cover;background:#e8e8e8;flex:0 0 auto;}',
      '#qq-home-npc-panel .nr-npc span{font-size:12px;color:var(--text-color,#333);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:80px;}',
      '#qq-home-npc-panel .nr-empty{padding:0 12px 12px;font-size:12px;color:var(--text-secondary,#aaa);}',
      /* 关系图：按角色分卡片，径向星形（角色居中，NPC 环绕圆周） */
      '#qq-home-npc-panel .nr-gcard{border:1px solid var(--border-color,#ececec);border-radius:12px;margin-bottom:12px;overflow:hidden;background:var(--card-bg,#fff);}',
      '#qq-home-npc-panel .nr-ghead{display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;}',
      '#qq-home-npc-panel .nr-ghead:active{background:rgba(120,130,150,.08);}',
      '#qq-home-npc-panel .nr-gsvg-wrap{width:100%;padding:0 2px 4px;box-sizing:border-box;}',
      '#qq-home-npc-panel .nr-graph svg{display:block;width:100%;max-width:420px;height:auto;margin:0 auto;}',
      '#qq-home-npc-panel .nr-graph svg .nr-edge{stroke:rgba(140,150,170,.42);stroke-width:1.4;fill:none;}',
      '#qq-home-npc-panel .nr-graph svg .nr-ring{fill:none;stroke:rgba(91,124,250,.26);stroke-width:1;stroke-dasharray:3 4;}',
      '#qq-home-npc-panel .nr-graph svg .nr-elabel-bg{fill:var(--card-bg,#fff);stroke:rgba(150,160,180,.34);stroke-width:1;}',
      '#qq-home-npc-panel .nr-graph svg .nr-edge-label{font-size:10px;fill:#6b7fb8;}',
      '#qq-home-npc-panel .nr-graph svg .nr-rnode{cursor:pointer;}',
      '#qq-home-npc-panel .nr-graph svg .nr-rnode circle{fill:#5b7cfa;stroke:#fff;stroke-width:2;}',
      '#qq-home-npc-panel .nr-graph svg .nr-nnode{cursor:pointer;}',
      '#qq-home-npc-panel .nr-graph svg .nr-nnode circle{fill:#eef1f7;stroke:#c9d1df;stroke-width:1.6;}',
      '#qq-home-npc-panel .nr-graph svg text{font-family:inherit;}',
      '#qq-home-npc-panel .nr-graph svg text.nr-node-letter{fill:#5a6578;font-weight:700;font-size:12px;pointer-events:none;}',
      '#qq-home-npc-panel .nr-graph svg .nr-rnode text.nr-node-letter{fill:#fff;font-size:16px;}',
      '#qq-home-npc-panel .nr-graph svg text.nr-nname{font-size:11px;fill:var(--text-color,#333);paint-order:stroke;stroke:var(--card-bg,#fff);stroke-width:3px;stroke-linejoin:round;}',
      '#qq-home-npc-panel .nr-legend{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;font-size:11px;color:var(--text-secondary,#999);margin:0 0 10px;}',
      '#qq-home-npc-panel .nr-legend i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:-1px;}',
      /* 空态 */
      '#qq-home-npc-panel .nr-none{padding:40px 16px;text-align:center;font-size:13px;color:var(--text-secondary,#999);line-height:1.7;}',
      /* 原生 NPC 编辑弹窗：关联角色下方追加的关系填写框 */
      '#nr-assoc-relations{margin-top:8px;display:flex;flex-direction:column;gap:6px;}',
      '#nr-assoc-relations .nr-assoc-row{display:flex;align-items:center;gap:8px;}',
      '#nr-assoc-relations .nr-assoc-name{flex:0 0 auto;max-width:84px;font-size:12px;color:#555;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '#nr-assoc-relations .nr-rel-input{flex:1;min-width:0;height:30px;padding:0 10px;border-radius:8px;border:1px solid #e3e6ee;background:#fff;color:#222;font-size:12px;outline:none;-webkit-appearance:none;box-shadow:none;}',
      '#nr-assoc-relations .nr-rel-input:focus{border-color:#5b7cfa;box-shadow:0 0 0 2px rgba(91,124,250,.14);}',
      '#npc-association-list label{display:flex;align-items:center;gap:2px;padding:3px 0;}',
      /* 未启用内置美化时，style.css 的 .form-group input{width:100%} 会把复选框拉满整行 */
      'html:not([data-builtin-theme="auto"]):not([data-builtin-theme="mobile"]):not([data-builtin-theme="desktop"]) #npc-association-list input[type="checkbox"]{width:auto;height:auto;min-width:0;margin:0 6px 0 0;flex:0 0 auto;}',
      /* 暗色 */
      '#phone-screen.dark-mode #qq-home-npc-panel .nr-role,' +
      '#phone-screen.dark-mode #qq-home-npc-panel .nr-gcard{background:#242428;border-color:#3a3a3f;}',
      '#phone-screen.dark-mode #qq-home-npc-panel .nr-switch button.active{background:#333338;color:#f2f2f2;}',
      '#phone-screen.dark-mode #qq-home-npc-panel .nr-npc{background:#333338;}',
      '#phone-screen.dark-mode #qq-home-npc-panel .nr-graph svg text.nr-nname{fill:#e8e8e8;stroke:#242428;}',
      '#phone-screen.dark-mode #qq-home-npc-panel .nr-graph svg .nr-elabel-bg{fill:#242428;stroke:#44444a;}',
      '#phone-screen.dark-mode #qq-home-npc-panel .nr-graph svg .nr-edge-label{fill:#9db4ff;}',
      '#phone-screen.dark-mode #qq-home-npc-panel .nr-graph svg .nr-edge{stroke:rgba(170,180,200,.34);}',
      '#phone-screen.dark-mode #qq-home-npc-panel .nr-graph svg .nr-ring{stroke:rgba(140,160,255,.32);}',
      '#phone-screen.dark-mode #qq-home-npc-panel .nr-graph svg .nr-nnode circle{fill:#2f3037;stroke:#4a4d59;}',
      '#phone-screen.dark-mode #qq-home-npc-panel .nr-graph svg .nr-nnode text.nr-node-letter{fill:#d6dbe8;}',
      '#phone-screen.dark-mode #qq-home-npc-panel .nr-graph svg .nr-rnode circle{stroke:#242428;}',
      '#phone-screen.dark-mode #nr-assoc-relations .nr-assoc-name{color:#bbb;}',
      '#phone-screen.dark-mode #nr-assoc-relations .nr-rel-input{background:#2e2e33;border-color:#44444a;color:#eee;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------------- 数据读取 ---------------- */
  function readData(cb) {
    var out = { roles: [], npcs: [], groups: {} };
    try {
      if (!indexedDB.databases) { cb(out); return; }
      indexedDB.databases().then(function (dbs) {
        if (!dbs.some(function (d) { return d.name === 'GeminiChatDB'; })) { cb(out); return; }
        var req = indexedDB.open('GeminiChatDB');
        req.onsuccess = function () {
          var db = req.result;
          var names = db.objectStoreNames;
          if (!names.contains('chats')) { try { db.close(); } catch (e) {} cb(out); return; }
          var stores = ['chats'];
          if (names.contains('npcs')) stores.push('npcs');
          if (names.contains('npcGroups')) stores.push('npcGroups');
          var tx = db.transaction(stores, 'readonly');
          var allChats = tx.objectStore('chats').getAll();
          var allNpc = stores.indexOf('npcs') >= 0 ? tx.objectStore('npcs').getAll() : null;
          var allGrp = stores.indexOf('npcGroups') >= 0 ? tx.objectStore('npcGroups').getAll() : null;
          tx.oncomplete = function () {
            try { db.close(); } catch (e) {}
            (allChats.result || []).forEach(function (c) {
              if (!c) return;
              if (c.isGroup) return; // 群聊不算角色
              var st = c.settings || {};
              out.roles.push({
                id: c.id,
                name: c.name || c.originalName || '未命名',
                persona: st.aiPersona || c.persona || '',
                avatar: st.avatar || st.aiAvatar || (c.members && c.members[0] && c.members[0].avatar) || ''
              });
            });
            (allNpc && allNpc.result || []).forEach(function (n) {
              if (!n) return;
              out.npcs.push({
                id: n.id,
                name: n.name || '未命名',
                persona: n.persona || '',
                avatar: n.avatar || '',
                associatedWith: Array.isArray(n.associatedWith) ? n.associatedWith.slice() : [],
                groupId: n.npcGroupId || '',
                relations: copyObj(n.relations)
              });
            });
            (allGrp && allGrp.result || []).forEach(function (g) {
              if (g && g.id != null) out.groups[g.id] = g.name || '';
            });
            cb(out);
          };
          tx.onerror = tx.onabort = function () { try { db.close(); } catch (e) {} cb(out); };
        };
        req.onerror = function () { cb(out); };
      }).catch(function () { cb(out); });
    } catch (e) { cb(out); }
  }

  /* 把 NPC 按角色反转归类：roleKey -> [npc...]；未关联单独一组 */
  function invert(d) {
    // 一个角色可用「id」或「名字」被 NPC.associatedWith 引用（不同版本写入格式不同），
    // 两者都建索引，确保关联一条不漏；桶按角色 id 分开，同名角色也不会混。
    var byRef = {}, buckets = {}, orphans = [];
    d.roles.forEach(function (r) {
      var k = keyOf(r.id);
      buckets[k] = [];
      byRef[k] = k;
      if (r.name) byRef[r.name] = k;
    });
    d.npcs.forEach(function (n) {
      var linked = false, seen = {};
      n.associatedWith.forEach(function (ref) {
        var k = byRef[keyOf(ref)];
        if (k != null && !seen[k]) {
          buckets[k].push(n); seen[k] = true; linked = true;
        }
      });
      // associatedWith 里可能有 'user'（={{user}} 用户本人），角色 chats 里通常没有
      if (!linked) orphans.push(n);
    });
    return { buckets: buckets, orphans: orphans };
  }

  function roleKey(r) { return keyOf(r.id); }

  function relText(n, r) {
    var rel = n.relations || {};
    var k = roleKey(r);
    return rel[k] || (r.name && rel[r.name]) || '';
  }

  function findNpcByKey(k) {
    if (!data) return null;
    for (var i = 0; i < data.npcs.length; i++) if (keyOf(data.npcs[i].id) === keyOf(k)) return data.npcs[i];
    return null;
  }
  function findRoleByKey(k) {
    if (!data) return null;
    for (var i = 0; i < data.roles.length; i++) if (keyOf(data.roles[i].id) === keyOf(k)) return data.roles[i];
    return null;
  }

  /* ---------------- 关系写库 ---------------- */
  function openDb(onOk, onFail) {
    try {
      var req = indexedDB.open('GeminiChatDB');
      req.onsuccess = function () { onOk(req.result); };
      req.onerror = function () { if (onFail) onFail(); };
    } catch (e) { if (onFail) onFail(); }
  }

  /* 把某个 NPC 对某个角色 ref 的关系文本写入 IndexedDB（空文本 = 删除该条关系） */
  function writeRelation(npc, ref, text, altRef, cb) {
    if (!npc) { if (cb) cb(false); return; }
    var val = trim(text);
    var k = keyOf(ref);
    openDb(function (db) {
      try {
        var tx = db.transaction('npcs', 'readwrite');
        var store = tx.objectStore('npcs');
        var g = store.get(npc.id);
        var ok = false;
        g.onsuccess = function () {
          var rec = g.result;
          if (!rec) return;
          var rel = copyObj(rec.relations);
          var cur = copyObj(npc.relations);
          if (val) {
            rel[k] = val; cur[k] = val;
            if (altRef && altRef !== k) { delete rel[altRef]; delete cur[altRef]; }
          } else {
            delete rel[k]; delete cur[k];
            if (altRef) { delete rel[altRef]; delete cur[altRef]; }
          }
          rec.relations = rel;
          store.put(rec);
          npc.relations = cur;
          ok = true;
        };
        tx.oncomplete = function () { try { db.close(); } catch (e) {} if (cb) cb(ok); };
        tx.onerror = tx.onabort = function () { try { db.close(); } catch (e) {} if (cb) cb(false); };
      } catch (e) { try { db.close(); } catch (e2) {} if (cb) cb(false); }
    }, function () { if (cb) cb(false); });
  }

  function avatarHtml(src, name, cls) {
    var letter = (name || '?').charAt(0);
    if (src && /^(data:|blob:|assets\/|https?:\/\/|\.\/)/.test(src)) {
      return '<img class="' + cls + '" src="' + esc(src) + '" alt="">';
    }
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">' +
      '<rect width="100" height="100" fill="#eceff5"/>' +
      '<text x="50" y="50" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="46" font-weight="600" fill="#556">' +
      esc(letter) + '</text></svg>';
    return '<img class="' + cls + '" src="data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '" alt="">';
  }

  /* ---------------- 渲染：角色分组清单 ---------------- */
  function npcChip(n) {
    return '<div class="nr-npc" data-npc-open="' + esc(n.id) + '">' +
      avatarHtml(n.avatar, n.name, '') + '<span>' + esc(n.name) + '</span></div>';
  }

  function renderList(d, inv) {
    var h = [];
    var totalLinks = 0;
    d.roles.forEach(function (r) { totalLinks += (inv.buckets[roleKey(r)] || []).length; });
    h.push('<div class="nr-stat">共 ' + d.roles.length + ' 个角色 · ' + d.npcs.length + ' 个 NPC · ' + totalLinks + ' 条关联</div>');
    h.push('<div class="nr-tip">点 NPC 可编辑人设与关系；点角色进入聊天。</div>');
    if (!d.roles.length) {
      h.push('<div class="nr-none">还没有角色。<br>去「消息」里和某个角色聊一句，这里就会出现它的关系网。</div>');
      return h.join('');
    }
    d.roles.forEach(function (r) {
      var npcs = inv.buckets[roleKey(r)] || [];
      h.push('<div class="nr-role">');
      h.push('<div class="nr-role-hd" data-role-open="' + esc(r.id) + '">');
      h.push(avatarHtml(r.avatar, r.name, 'nr-avatar'));
      h.push('<div class="nr-role-meta"><div class="nr-role-name">' + esc(r.name) + '</div>');
      h.push('<div class="nr-role-sub">' + esc((r.persona || '未设置人设').slice(0, 40)) + '</div></div>');
      h.push('<span class="nr-count">' + npcs.length + ' NPC</span>');
      h.push('</div>');
      if (npcs.length) {
        h.push('<div class="nr-npcs">');
        npcs.forEach(function (n) { h.push(npcChip(n)); });
        h.push('</div>');
      } else {
        h.push('<div class="nr-empty">暂无关联 NPC（点 NPC 编辑，在「关联的角色」里勾选）</div>');
      }
      h.push('</div>');
    });
    if (inv.orphans.length) {
      h.push('<div class="nr-stat" style="margin-top:14px">未关联任何角色的 NPC（' + inv.orphans.length + '）</div>');
      h.push('<div class="nr-npcs" style="padding:4px 0 8px">');
      inv.orphans.forEach(function (n) { h.push(npcChip(n)); });
      h.push('</div>');
    }
    return h.join('');
  }

  /* ---------------- 渲染：关系图（按单个角色分卡片） ---------------- */
  function firstChar(s) {
    s = trim(s);
    if (!s) return '?';
    return Array.prototype.slice.call(s)[0];
  }

  /* 按字符截断（CJK 与 emoji 都按单个字符），总长不超过 n */
  function shortLabel(s, n) {
    s = trim(s);
    var arr = Array.prototype.slice.call(s);
    if (arr.length <= n) return s;
    return arr.slice(0, Math.max(1, n - 1)).join('') + '…';
  }

  /* 径向星形关系图：角色节点居中，关联 NPC 均匀分布在圆周上，连线从中心向四周辐射 */
  function roleGraphSvg(r, npcs) {
    var n = npcs.length;
    var W = 360, H = 300;
    var cx = W / 2, cy = 150;
    var R = n <= 1 ? 76 : (n === 2 ? 84 : 94);
    var nr = 18, rr = 26;
    var h = [];
    h.push('<div class="nr-graph"><div class="nr-gsvg-wrap">');
    h.push('<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(r.name) + ' 的关系图">');
    h.push('<circle class="nr-ring" cx="' + cx + '" cy="' + cy + '" r="' + (rr + 9) + '"/>');
    var pos = npcs.map(function (npc, i) {
      var a = (-90 + i * 360 / n) * Math.PI / 180;
      return { a: a, x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) };
    });
    // 连线：从中心射向每个 NPC（先画线，节点覆盖端点）
    pos.forEach(function (p) {
      h.push('<line class="nr-edge" x1="' + cx + '" y1="' + cy + '" x2="' + p.x.toFixed(1) + '" y2="' + p.y.toFixed(1) + '"/>');
    });
    // 关系标签：贴在连线中段（圆角小药丸）
    var labMax = n >= 7 ? 3 : 4;
    var labT = n >= 7 ? 0.66 : 0.56;
    pos.forEach(function (p, i) {
      var lab = trim(relText(npcs[i], r));
      if (!lab) return;
      var txt = shortLabel(lab, labMax);
      var lx = cx + (p.x - cx) * labT;
      var ly = cy + (p.y - cy) * labT;
      var w = Math.max(26, Array.prototype.slice.call(txt).length * 10 + 6);
      h.push('<rect class="nr-elabel-bg" x="' + (lx - w / 2).toFixed(1) + '" y="' + (ly - 8).toFixed(1) + '" width="' + w + '" height="16" rx="8"/>');
      h.push('<text class="nr-edge-label" x="' + lx.toFixed(1) + '" y="' + (ly + 3.5).toFixed(1) + '" text-anchor="middle">' + esc(txt) + '</text>');
    });
    // 角色中心节点
    h.push('<g class="nr-rnode" data-role-open="' + esc(r.id) + '">');
    h.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + rr + '"/>');
    h.push('<text class="nr-node-letter" x="' + cx + '" y="' + (cy + 5.5) + '" text-anchor="middle">' + esc(firstChar(r.name)) + '</text>');
    h.push('</g>');
    // NPC 节点：环绕圆周，名字沿半径向外
    pos.forEach(function (p, i) {
      var npc = npcs[i];
      var ux = Math.cos(p.a), uy = Math.sin(p.a);
      var lx = p.x + ux * 30;
      var ly = p.y + uy * 30 + 4;
      var anchor = ux > 0.35 ? 'start' : (ux < -0.35 ? 'end' : 'middle');
      h.push('<g class="nr-nnode" data-npc-open="' + esc(npc.id) + '">');
      h.push('<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + nr + '"/>');
      h.push('<text class="nr-node-letter" x="' + p.x.toFixed(1) + '" y="' + (p.y + 4).toFixed(1) + '" text-anchor="middle">' + esc(firstChar(npc.name)) + '</text>');
      h.push('<text class="nr-nname" x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="' + anchor + '">' + esc(shortLabel(npc.name, 4)) + '</text>');
      h.push('</g>');
    });
    h.push('</svg></div></div>');
    return h.join('');
  }

  function renderGraph(d, inv) {
    if (!d.roles.length && !d.npcs.length) {
      return '<div class="nr-none">还没有角色或 NPC，暂时画不出关系图。</div>';
    }
    var h = [];
    var totalLinks = 0;
    d.roles.forEach(function (r) { totalLinks += (inv.buckets[roleKey(r)] || []).length; });
    h.push('<div class="nr-stat">共 ' + d.roles.length + ' 个角色 · ' + d.npcs.length + ' 个 NPC · ' + totalLinks + ' 条关联</div>');
    h.push('<div class="nr-legend"><span><i style="background:#5b7cfa"></i>中心角色</span><span><i style="background:#8b5cf6"></i>关联 NPC</span><span>连线标签 = 填写的关系</span></div>');
    if (!d.roles.length) {
      h.push('<div class="nr-none">还没有角色。<br>去「消息」里和某个角色聊一句，这里就会出现它的关系图。</div>');
    }
    d.roles.forEach(function (r) {
      var npcs = inv.buckets[roleKey(r)] || [];
      h.push('<div class="nr-gcard">');
      h.push('<div class="nr-ghead" data-role-open="' + esc(r.id) + '">');
      h.push(avatarHtml(r.avatar, r.name, 'nr-avatar'));
      h.push('<div class="nr-role-meta"><div class="nr-role-name">' + esc(r.name) + '</div>');
      h.push('<div class="nr-role-sub">' + esc((r.persona || '未设置人设').slice(0, 34)) + '</div></div>');
      h.push('<span class="nr-count">' + npcs.length + ' NPC</span>');
      h.push('</div>');
      if (npcs.length) {
        h.push(roleGraphSvg(r, npcs));
      } else {
        h.push('<div class="nr-empty">暂无关联 NPC（在 NPC 编辑里勾选「关联的角色」）</div>');
      }
      h.push('</div>');
    });
    if (inv.orphans.length) {
      h.push('<div class="nr-gcard">');
      h.push('<div class="nr-ghead" style="cursor:default"><div class="nr-role-meta"><div class="nr-role-name">未关联任何角色的 NPC</div><div class="nr-role-sub">在 NPC 编辑里勾选「关联的角色」后，会出现在对应角色的关系图里</div></div><span class="nr-count">' + inv.orphans.length + ' NPC</span></div>');
      h.push('<div class="nr-npcs">');
      inv.orphans.forEach(function (n) {
        h.push('<div class="nr-npc" data-npc-open="' + esc(n.id) + '">');
        h.push(avatarHtml(n.avatar, n.name, ''));
        h.push('<span>' + esc(n.name) + '</span></div>');
      });
      h.push('</div></div>');
    }
    return h.join('');
  }

  /* ---------------- 挂载 / 渲染 ---------------- */
  function initGraphScroll() {
    // 径向关系图按卡片宽度自适应缩放，不再需要横向滚动
  }

  function paint() {
    if (!view || !data) return;
    var inv = invert(data);
    var body = mode === 'graph' ? renderGraph(data, inv) : renderList(data, inv);
    view.innerHTML =
      '<div class="nr-wrap">' +
        '<div class="nr-switch">' +
          '<button type="button" data-nr-mode="list" class="' + (mode === 'list' ? 'active' : '') + '">角色分组</button>' +
          '<button type="button" data-nr-mode="graph" class="' + (mode === 'graph' ? 'active' : '') + '">关系图</button>' +
        '</div>' +
        body +
      '</div>';
    initGraphScroll();
  }

  function reload(cb) {
    readData(function (d) { data = d; paint(); if (cb) cb(); });
  }

  function ensureView() {
    panel = $('#qq-home-npc-panel');
    if (!panel) return false;
    if (view && view.parentNode === panel) return true;
    view = document.createElement('div');
    view.id = 'npc-relations-view';
    panel.appendChild(view);
    return true;
  }

  /* ---------------- 点击委托 ---------------- */
  function openRoleChat(roleKeyStr) {
    var r = findRoleByKey(roleKeyStr);
    var rid = r ? r.id : roleKeyStr;
    if (typeof window.openCharacterChatById === 'function') { window.openCharacterChatById(rid); return; }
    if (typeof window.openChatById === 'function') { window.openChatById(rid); return; }
    // 退回：切到消息界面并点击对应会话
    try {
      if (typeof window.showScreen === 'function') window.showScreen('chat-list-screen');
      var item = document.querySelector('#chat-list .chat-list-item[data-chat-id="' + String(rid).replace(/"/g, '\\"') + '"]');
      if (item) { item.click(); return; }
    } catch (err) {}
  }

  function onClick(e) {
    var sw = e.target.closest('[data-nr-mode]');
    if (sw) {
      mode = sw.getAttribute('data-nr-mode');
      try { localStorage.setItem(MODE_KEY, mode); } catch (err) {}
      paint();
      return;
    }
    var roleEl = e.target.closest('[data-role-open]');
    if (roleEl) { openRoleChat(roleEl.getAttribute('data-role-open')); return; }
    var npcEl = e.target.closest('[data-npc-open]');
    if (npcEl) {
      // data-* 属性会把数字 id 变成字符串，必须还原成原始类型再交给原生编辑器
      var npc = findNpcByKey(npcEl.getAttribute('data-npc-open'));
      var nid = npc ? npc.id : npcEl.getAttribute('data-npc-open');
      if (typeof window.openNpcEditor === 'function') window.openNpcEditor(nid);
    }
  }

  function onChange(e) {
    var t = e.target;
    if (!t || !t.matches) return;
    if (t.matches('#npc-relations-view .nr-rel-input[data-rel-npc]')) {
      var npc = findNpcByKey(t.getAttribute('data-rel-npc'));
      var ref = t.getAttribute('data-rel-ref');
      var roleName = t.getAttribute('data-rel-role');
      if (!npc) return;
      var text = trim(t.value);
      t.value = text;
      t.classList.remove('nr-saved', 'nr-fail');
      writeRelation(npc, ref, text, roleName, function (ok) {
        if (document.body.contains(t)) {
          if (ok) { t.classList.add('nr-saved'); setTimeout(function () { t.classList.remove('nr-saved'); }, 1400); }
          else t.classList.add('nr-fail');
        }
        if (mode === 'graph' && ok) paint();
      });
    }
  }

  function onKeyDown(e) {
    var t = e.target;
    if (e.key === 'Enter' && t && t.matches && t.matches('#npc-relations-view .nr-rel-input')) {
      e.preventDefault();
      t.blur();
    }
  }

  /* ---------------- 原生 NPC 编辑弹窗：关系填写框 ---------------- */
  function assocRefName(cb) {
    var label = cb.closest('label');
    if (!label) return '角色';
    var txt = trim(label.textContent || '');
    txt = txt.replace(/\s*[（(][^（()）]*[）)]\s*$/, '');
    return txt || '角色';
  }

  function enhanceAssocModal() {
    var list = $('#npc-association-list');
    if (!list || !document.body.contains(list)) return;
    var old = $('#nr-assoc-relations');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var cbs = $$('input[type="checkbox"]', list).filter(function (cb) { return keyOf(cb.value) !== 'user'; });
    if (!cbs.length) return;
    var wrap = document.createElement('div');
    wrap.id = 'nr-assoc-relations';
    cbs.forEach(function (cb) {
      var ref = keyOf(cb.value);
      var nm = assocRefName(cb);
      var row = document.createElement('div');
      row.className = 'nr-assoc-row';
      row.setAttribute('data-assoc-row', ref);
      row.innerHTML = '<span class="nr-assoc-name">' + esc(nm) + '</span>' +
        '<input type="text" class="nr-rel-input" data-rel-ref="' + esc(ref) + '" placeholder="与「' + esc(nm) + '」的关系（可选）" maxlength="60" autocomplete="off">';
      wrap.appendChild(row);
      cb.addEventListener('change', syncAssocRows);
    });
    list.parentNode.insertBefore(wrap, list.nextSibling);
    syncAssocRows();
    // 回填已有关系
    if (editNpcKey != null) {
      loadNpcRelations(editNpcKey, function (rel) {
        if (!$('#nr-assoc-relations')) return;
        var roleNameByRef = {};
        if (data) data.roles.forEach(function (r) { roleNameByRef[keyOf(r.id)] = r.name; });
        $$('#nr-assoc-relations [data-rel-ref]').forEach(function (inp) {
          var ref = inp.getAttribute('data-rel-ref');
          var v = rel[ref];
          if (v == null) {
            var rn = roleNameByRef[ref];
            if (rn && rel[rn] != null) v = rel[rn];
          }
          if (v != null) inp.value = v;
        });
      });
    }
  }

  function syncAssocRows() {
    var list = $('#npc-association-list');
    var wrap = $('#nr-assoc-relations');
    if (!list || !wrap) return;
    $$('.nr-assoc-row', wrap).forEach(function (row) {
      var ref = row.getAttribute('data-assoc-row');
      var cb = null;
      $$('input[type="checkbox"]', list).forEach(function (c) { if (keyOf(c.value) === ref) cb = c; });
      var on = !!(cb && cb.checked);
      row.style.display = on ? 'flex' : 'none';
    });
    // 所有都未勾选时隐藏容器
    var any = $$('.nr-assoc-row', wrap).some(function (row) { return row.style.display !== 'none'; });
    wrap.style.display = any ? 'flex' : 'none';
  }

  function loadNpcRelations(id, cb) {
    openDb(function (db) {
      try {
        var tx = db.transaction('npcs', 'readonly');
        var g = tx.objectStore('npcs').get(id);
        var done = false;
        g.onsuccess = function () {
          var rec = g.result;
          if (!rec) return;
          done = true;
          cb(copyObj(rec.relations));
        };
        tx.oncomplete = tx.onerror = tx.onabort = function () {
          try { db.close(); } catch (e) {}
          if (!done) cb({});
        };
      } catch (e) { try { db.close(); } catch (e2) {} cb({}); }
    }, function () { cb({}); });
  }

  function onNativeSaveClick() {
    var wrap = $('#nr-assoc-relations');
    if (!wrap) return;
    var relInputs = {};
    $$('[data-rel-ref]', wrap).forEach(function (inp) { relInputs[inp.getAttribute('data-rel-ref')] = trim(inp.value); });
    var checked = {};
    $$('#npc-association-list input[type="checkbox"]:checked').forEach(function (cb) {
      var v = keyOf(cb.value);
      if (v !== 'user') checked[v] = true;
    });
    var editKey = editNpcKey;
    var name = trim(($('#npc-name-input') || {}).value || '');
    var beforeIds = {};
    if (data) data.npcs.forEach(function (n) { beforeIds[keyOf(n.id)] = true; });
    clearInterval(saveWatch);
    var tries = 0;
    saveWatch = setInterval(function () {
      tries++;
      var modal = $('#npc-editor-modal');
      var visible = !!(modal && modal.classList.contains('visible'));
      if (visible && tries < 80) return; // 等原生保存完成并关闭弹窗（校验失败会一直开着）
      clearInterval(saveWatch);
      if (visible) return;
      applyNativeRelations(editKey, relInputs, checked, name, beforeIds);
    }, 80);
  }

  function applyNativeRelations(editKey, relInputs, checked, name, beforeIds) {
    openDb(function (db) {
      try {
        var tx = db.transaction('npcs', 'readwrite');
        var store = tx.objectStore('npcs');
        var g = store.getAll();
        g.onsuccess = function () {
          var recs = g.result || [];
          var target = null;
          if (editKey != null) {
            for (var i = 0; i < recs.length; i++) if (keyOf(recs[i].id) === keyOf(editKey)) { target = recs[i]; break; }
          } else {
            // 新增：取本次保存新出现的记录，优先名字匹配
            var fresh = recs.filter(function (r) { return !beforeIds[keyOf(r.id)]; });
            for (var j = 0; j < fresh.length; j++) if (fresh[j].name === name) { target = fresh[j]; break; }
            if (!target) target = fresh[fresh.length - 1] || null;
          }
          if (!target) return;
          var rel = copyObj(target.relations);
          Object.keys(relInputs).forEach(function (ref) {
            if (!checked[ref]) return; // 只处理当前仍勾选的角色
            var v = relInputs[ref];
            if (v) rel[ref] = v; else delete rel[ref];
          });
          target.relations = rel;
          store.put(target);
        };
        tx.oncomplete = function () { try { db.close(); } catch (e) {} editingAfterNativeSave(); };
        tx.onerror = tx.onabort = function () { try { db.close(); } catch (e) {} };
      } catch (e) { try { db.close(); } catch (e2) {} }
    });
  }

  var afterSaveTimer = null;
  function editingAfterNativeSave() {
    clearTimeout(afterSaveTimer);
    afterSaveTimer = setTimeout(function () { reload(); }, 120);
  }

  function hookNativeEditor() {
    if (hooked) return;
    if (typeof window.openNpcEditor !== 'function') return;
    hooked = true;
    var orig = window.openNpcEditor;
    window.openNpcEditor = function (id) {
      editNpcKey = (id === undefined || id === null || id === '') ? null : id;
      return orig.apply(this, arguments);
    };
    var addBtn = $('#add-npc-btn');
    if (addBtn) addBtn.addEventListener('click', function () { editNpcKey = null; }, true);
    var list = $('#npc-association-list');
    if (list) {
      new MutationObserver(function () {
        clearTimeout(assocTimer);
        assocTimer = setTimeout(enhanceAssocModal, 30);
      }).observe(list, { childList: true });
    }
    var saveBtn = $('#save-npc-btn');
    if (saveBtn) saveBtn.addEventListener('click', onNativeSaveClick);
  }

  function init() {
    try { mode = localStorage.getItem(MODE_KEY) === 'graph' ? 'graph' : 'list'; } catch (e) { mode = 'list'; }
    injectStyle();
    if (!ensureView()) { setTimeout(init, 400); return; }

    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', onKeyDown);

    // 原生列表被 script.js 重绘时，重新读数据刷新本视图（applying 标志防自触发）
    var list = $('#npc-list');
    if (list) {
      var mo = new MutationObserver(function () {
        if (applying) return;
        clearTimeout(applyTimer);
        applyTimer = setTimeout(reload, 180);
      });
      mo.observe(list, { childList: true, subtree: false });
    }
    // 进入「NPC 管理」页签时刷新（原生 renderNpcList 会在 tab 切换时触发）
    var tab = $('[data-qq-home-tab="npc"]');
    if (tab) tab.addEventListener('click', function () { setTimeout(reload, 220); });
    // 编辑保存后弹窗关闭也可能只改 IndexedDB 不重绘列表，兜底监听保存按钮
    var save = $('#save-npc-btn');
    if (save) save.addEventListener('click', function () { setTimeout(reload, 500); });

    hookNativeEditor();
    reload();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 260); });
  } else {
    setTimeout(init, 260);
  }

  window.npcRelations = {
    reload: reload,
    setMode: function (m) { if (m === 'list' || m === 'graph') { mode = m; paint(); } }
  };
})();
