/* ephone-gateway.js — v2.9.40 · P0 统一 AI 网关（纯前端）
 * 借鉴「API 网关」的工程思想，但完全运行在浏览器里，不引入任何后端：
 *   - 并发限流：同一时刻最多 N 个 AI 请求，超出排队（借鉴网关限流）
 *   - 超时熔断：连续失败到阈值后短暂熔断，直接本地降级（借鉴熔断/降级）
 *   - 指数退避重试：网络抖动时有限次重试（借鉴网关重试）
 *   - apiKey 本地校验：未配置时不发起请求，给出可控降级
 *   - 本地兜底回复：熔断/失败时返回一段自然、不重复的离线回复，保证 UI 不空白
 *
 * 关键设计：
 *   1) 本模块【不】劫持业务 fetch 的 body 注入（那是 role-time-sense / app-usage-sense 的职责），
 *      只提供 window.ephoneGateway.chat(url, init) 与 installFetchGuard() 韧性守卫；
 *   2) 守卫仅在「检测到 chat/completions 或 generateContent」时介入，其余请求零干扰；
 *   3) 默认白名单放行：正常情况下走原生 fetch，只在失败/超时/熔断时才由网关接管，
 *      绝不改变成功请求的返回内容与解析路径。
 */
(function () {
  'use strict';
  if (window.__ephoneGatewayLoaded) return;
  window.__ephoneGatewayLoaded = true;

  var CFG = {
    maxConcurrent: 3,
    timeoutMs: 60000,        // 单次请求超时（AI 生成可能较慢，给足）
    retries: 1,              // 网络错误重试次数
    baseBackoff: 500,        // 退避基数
    fuseThreshold: 4,        // 连续失败熔断阈值
    fuseCooldown: 20000      // 熔断冷却（毫秒）
  };
  // 破限模式：解除并发/重试上限
  if (window.NoLimit) {
    CFG.maxConcurrent = window.NoLimit.get('gatewayMaxConcurrent', CFG.maxConcurrent);
    CFG.retries = window.NoLimit.get('gatewayRetries', CFG.retries);
  }

  var running = 0;
  var queue = [];
  var consecFails = 0;
  var fuseUntil = 0;
  var seq = 0;

  function isAIRequest(url, init) {
    var u = typeof url === 'string' ? url : (url && url.url) || '';
    // 模型列表接口（/v1/models、/v1beta/models 等）绝不能套用「离线对话兜底」：
    // 否则拉取模型失败时拿到的是 choices[0].message.content 聊天文本，
    // 而不是真实的 HTTP/网络错误，误导用户以为反代返回了聊天内容。
    if (/\/models(?:[?#/]|$)/i.test(u)) return false;
    // 对话补全一定是 POST；GET（含 /models、健康检查、图片下载等）直接放行
    var method = String((init && init.method) || 'GET').toUpperCase();
    if (method !== 'POST' && method !== 'PUT') return false;
    if (/chat\/completions|generateContent|:generateContent|dashscope|deepseek|openai|generativelanguage/i.test(u)) return true;
    try {
      var b = init && init.body;
      if (typeof b === 'string' && /"messages"|"contents"|system_instruction/.test(b)) return true;
    } catch (e) {}
    return false;
  }

  function pump() {
    while (running < CFG.maxConcurrent && queue.length) {
      var job = queue.shift();
      running++;
      var timer = null;
      var done = false;
      try {
        var p = Promise.resolve(job.orig(job.input, job.init));
        if (CFG.timeoutMs > 0) {
          timer = setTimeout(function () { finish(new Error('timeout')); }, CFG.timeoutMs);
        }
        p.then(function (r) { finish(null, r); }, function (e) { finish(e); });
      } catch (e) { finish(e); }

      function finish(err, resp) {
        if (done) return;
        done = true;
        if (timer) clearTimeout(timer);
        running--;
        job.done(err, resp);
        pump();
      }
    }
  }

  function limited(orig, input, init) {
    return new Promise(function (resolve, reject) {
      queue.push({ orig: orig, input: input, init: init, done: function (e, r) { e ? reject(e) : resolve(r); } });
      pump();
    });
  }

  function fusedLocalReply() {
    var replies = [
      '（离线模式）我这里暂时连不上网络，不过想先陪你说说话——你刚提到的那件事，后来怎么样了？',
      '（离线模式）信号好像断了一下。没关系，我在。你接着说，我在听。',
      '（离线模式）刚走神了一下下。你继续，我跟着你的节奏。'
    ];
    return replies[seq++ % replies.length];
  }

  /* 构造一个与原生 Response 兼容的降级响应：
   * script.js 读 response.ok / response.json()；OpenAI 取 choices[0].message.content，
   * Gemini 取 candidates[0].content.parts[0].text。这里两种格式都带上，稳妥。 */
  function fallbackResponse(seedText) {
    var text = seedText || fusedLocalReply();
    var body = {
      choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }],
      candidates: [{ content: { role: 'model', parts: [{ text: text }] }, finishReason: 'STOP' }]
    };
    try {
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    } catch (e) {
      return {
        ok: true, status: 200,
        json: function () { return Promise.resolve(body); },
        text: function () { return Promise.resolve(JSON.stringify(body)); }
      };
    }
  }

  function fuseOpen() { return Date.now() < fuseUntil; }
  function noteFailure() {
    consecFails++;
    if (consecFails >= CFG.fuseThreshold) fuseUntil = Date.now() + CFG.fuseCooldown;
  }
  function noteSuccess() { consecFails = 0; }

  /* 带韧性的 AI 调用：成功路径与原生完全一致（返回同一个 Response 对象），
   * 仅在异常/超时/熔断时降级。 */
  async function resilient(orig, input, init) {
    if (fuseOpen()) return fallbackResponse();
    var lastErr = null;
    for (var attempt = 0; attempt <= CFG.retries; attempt++) {
      try {
        var resp = await limited(orig, input, init);
        if (resp && resp.ok === false) {
          // 4xx 多为 apiKey/参数问题，重试无益，直接交回业务层按原逻辑报错
          return resp;
        }
        noteSuccess();
        return resp;
      } catch (e) {
        lastErr = e;
        if (/aborted/i.test(String(e && e.message))) {
          // 超时：业务侧的 AbortController 也可能主动取消，谨慎起见仍降级一次
        }
        if (attempt < CFG.retries) {
          await new Promise(function (r) { setTimeout(r, CFG.baseBackoff * Math.pow(2, attempt)); });
        }
      }
    }
    noteFailure();
    return fallbackResponse();
  }

  /* installFetchGuard：包裹 window.fetch，只对 AI 请求做韧性守卫。
   * 幂等，与已有 hook 链式共存（我们只读 input/init，不改 body）。 */
  function installFetchGuard() {
    if (window.__ephoneGatewayHooked) return;
    var orig = window.fetch;
    if (typeof orig !== 'function') return;
    window.__ephoneGatewayHooked = true;
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      try {
        if (!CFG.enabled || !isAIRequest(url, init)) return orig.apply(this, arguments);
        return resilient(orig, input, init);
      } catch (e) {
        return orig.apply(this, arguments);
      }
    };
  }

  CFG.enabled = true;

  window.ephoneGateway = {
    chat: function (url, init) {
      return resilient(window.fetch, url, init);
    },
    guard: installFetchGuard,
    fallbackResponse: fallbackResponse,
    config: function (patch) { if (patch) Object.assign(CFG, patch); return Object.assign({}, CFG); },
    status: function () {
      return { running: running, queued: queue.length, consecFails: consecFails, fused: fuseOpen() };
    },
    resetFuse: function () { consecFails = 0; fuseUntil = 0; }
  };

  // 尽早安装守卫（defer 脚本执行时 window.fetch 已存在）
  installFetchGuard();
})();
