/**
 * Demo 版 AI 逻辑（本地预览用）
 * 说明：此文件用于本地预览 AI 交互效果，用 mock 数据模拟后端返回。
 * 正式部署时，请使用 js/ai.js（真实调用 EdgeOne Functions）。
 */
(function () {
  'use strict';

  let resumeContext = null;
  let chatHistory = [];

  function readInlineResumeData() {
    const el = document.getElementById('resume-data');
    if (!el) return null;
    try {
      const d = JSON.parse(el.textContent);
      return d && (d.projects || d.contact) ? d : null;
    } catch (e) {
      return null;
    }
  }

  function applyResumeContext(data) {
    if (!data) return;
    const blMap = {};
    (data.businessLines || []).forEach((b) => {
      if (b && b.id) blMap[b.id] = b.name;
    });
    resumeContext = {
      profile: data.profile || {},
      businessLines: data.businessLines || [],
      businessLineNames: blMap,
      projects: (data.projects || []).filter((p) => p.public !== false && p.status !== 'archived'),
      contact: data.contact || {},
    };
  }

  async function loadResumeContext() {
    // 先读内联兜底数据，避免国内访问 GitHub Pages 慢/失败时 AI 推荐与联系 API 失效
    const inline = readInlineResumeData();
    if (inline) applyResumeContext(inline);
    try {
      const res = await fetch('data/projects.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const data = await res.json();
      applyResumeContext(data);
    } catch (e) {
      if (!resumeContext) resumeContext = { profile: {}, businessLines: [], businessLineNames: {}, projects: [], contact: {} };
    }
  }

  // ============ Mock 后端（基于真实 15 项目组合） ============
  function mockChatReply(text) {
    const t = text.toLowerCase();
    if (/知识|图谱|本体|rag|ocr|古籍|书稿|文档|问答/.test(t)) {
      return '他近期交付了「知识库自动本体与知识图谱」项目（proj-050）：\n\n• 从原文自动抽取实体与关系，问答带原句出处回切\n• 32 部古籍自动抽出 202 节点 / 349 条关系\n• 1,456 页书稿全量 OCR（101 万字 0 错误）\n• 600 张知识卡覆盖 120 个主题、8 大内容域\n\n你可以点击项目区「数据基础架构」查看完整案例。';
    }
    if (/漫剧|短剧|视频|数字人|直播|抖音|b站|comfyui|分镜/.test(t)) {
      return 'AI 内容生产是他 2026 年的核心主线：\n\n🎬 AI 漫剧工业化生产线：已交付 11 集完整剧集，在产 100 集剧本与 2,405 段素材，单集成片 189.2 秒\n📺 AI 直播与视频内容矩阵：抖音/B站弹幕自动应答 + 1080P 60fps 数字人口型同步\n🎮 AI 互动娱乐应用：231 个剧情节点、视频资产从 231 段压到 23 段\n\n页面下方「视频作品」区有 9 支实拍与代码渲染成片可直接观看。';
    }
    if (/agent|智能体|langgraph|dify|审批|审计|门禁|编排|排程|crdt|多端/.test(t)) {
      return '他在 Agent 工程与协同排程方向有两个旗舰交付：\n\n🛡️ AI 智能体生产管控平台（proj-011）：Dify 私有化多节点扇出，16 条判据 31 秒审完，95 项 Go 治理测试，决策全量写入哈希链审计日志\n📐 生产排程与多端协同系统（proj-019）：40 个任务 / 10 种资源自动求解最优工期，单次重排 0.04~0.06 秒，多端甘特图实时同步';
    }
    if (/机器人|防错|ros|3d|数字孪生|航母|three|工业|mes|制造|报表/.test(t)) {
      return '他在智能制造与工业可视化方向有完整闭环案例：\n\n🤖 工业机器人软件平台与物料防错（proj-025）：11 任务端到端取放成功率 100%，里程节省 39%~48%，二维码防错成本约 ¥80\n🚢 工业数字孪生与三维可视化（proj-009）：模型压缩 189.6MB → 16.6MB（保留 18% 面数），单文件复现航母总装 14 件分段物流链\n📊 制造业 MES 数据打通与报表交付（proj-010）：车间数据实时上屏，报表参数化自动生成';
    }
    if (/数据库|mysql|oceanbase|dba|高可用|集群|sql|采集|爬虫/.test(t)) {
      return '在数据基础架构方向，他有多年一线交付经验：\n\n🗄️ 企业级数据库高可用方案（proj-001）：MySQL MGR 多主集群与 OceanBase 分布式现场部署、自动故障切换与容灾演练\n🕸️ 企业数据采集与知识库自动化（proj-003）：定向抓取、清洗归一并增量入库，配合知识图谱形成可检索资产底座';
    }
    if (/性能|优化|运维|opsctl|gpu|算力|全球|部署|edgeone|github/.test(t)) {
      return '在交付与运维方向：\n\n⚡ 全球访问体验与前端性能优化（proj-016）：整页加载 21.5s → 0.8s，移动端 25 屏压到 16 屏，27 个海内外探测节点全通\n🖥️ 运维自动化与算力资源管控（proj-039）：opsctl 12 项真指标巡检、4 档 CI 退出码，云 GPU 预算闸门与 8 个子命令全流程台账化';
    }
    if (/联系|合作|招聘|兼职|外包|怎么找|价格|报价|邮箱/.test(t)) {
      const mail = resumeContext?.contact?.email || '1069007377@qq.com';
      return `他目前可接兼职 / 远程协作，支持从需求分析、原型开发到部署验收的完整交付：\n\n📧 邮箱：${mail}\n💬 或直接在页面下方「提交需求」表单留下联系方式，需求会直接推送到微信。`;
    }
    if (/你好|hi|hello|在吗|介绍/.test(t)) {
      return '你好！我是这位工程师的 AI 助手 🤖\n\n他目前覆盖 6 大业务线（15 个项目 / 9 支视频作品）：\n• 数据基础架构（知识图谱 / 数据库高可用 / 数据采集）\n• AI 内容生产（AI 漫剧 / 直播数字人 / 互动娱乐）\n• Agent 工程（管控平台 / 审计哈希链 / 排程协同）\n• 智能制造（机器人防错 / 3D 数字孪生）\n• 企业数字化与交付运维\n\n直接问我你关心的场景，或用项目区的「智能匹配项目」试试！';
    }
    return '收到！他的核心能力覆盖知识图谱与数据库、AI 漫剧与数字人、Agent 管控与排程、工业机器人与数字孪生、以及性能与运维自动化。\n\n你可以直接问："知识图谱项目做了什么？"、"AI 漫剧能出多少集？"、"机器人和数字孪生案例"，或者描述你的业务需求让我帮你匹配。';
  }

  function mockRecommend(need) {
    const projects = resumeContext?.projects || [];
    const blNames = resumeContext?.businessLineNames || {};
    const scored = projects.map((p) => {
      let score = 0;
      const lineName = blNames[p.businessLine] || '';
      const text = [
        p.title, p.tagline, p.description, lineName,
        (p.techStack || []).join(' '),
        (p.highlights || []).join(' '),
      ].join(' ').toLowerCase();
      const n = need.toLowerCase();
      const groups = [
        ['data', ['数据库', 'mysql', 'oceanbase', '高可用', '集群', '容灾', 'sql', '知识库', '知识图谱', '图谱', '本体', 'ocr', '文档', '古籍', 'rag', '爬虫', '抓取', '采集', '监控']],
        ['enterprise', ['订餐', '培训', '刷题', '大屏', '门店', '会员', 'mes', '报表', 'ssrs', '接口', '对接', '企业微信', 'erp', '内部系统']],
        ['content', ['漫剧', '短剧', '视频', '直播', '抖音', 'b站', '弹幕', '数字人', '配音', '口型', '互动', '游戏', '剧情', 'live2d', '陪伴']],
        ['agent', ['agent', '智能体', '大模型', 'llm', 'langgraph', 'dify', '审批', '审计', '门禁', '排程', '排期', '甘特图', '协同', '调度']],
        ['mfg', ['机器人', '防错', '二维码', 'ros', 'yolo', '3d', '三维', '数字孪生', '航母', 'three.js', '模型压缩', '仿真', '总装']],
        ['delivery', ['性能', '加载慢', '优化', '移动端', '海外', '全球', '运维', '巡检', 'ci', 'gpu', '算力', 'autodl', '预算']],
      ];
      for (const [bl, kws] of groups) {
        const hitNeed = kws.filter((k) => n.includes(k));
        if (hitNeed.length > 0) {
          if (p.businessLine === bl) score += 28;
          const hitProj = hitNeed.filter((k) => text.includes(k));
          score += hitProj.length * 18;
        }
      }
      // 通用词直配
      n.split(/[\s,，。、；;]+/).filter((w) => w.length >= 2).forEach((w) => {
        if (text.includes(w)) score += 12;
      });
      return { project: p, score, lineName };
    });
    const top = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, 3);
    if (top.length === 0) {
      return { recommendations: [], summary: '暂时没有高度匹配的项目，欢迎直接提交需求，我会和你详细沟通。' };
    }
    return {
      recommendations: top.map((s) => ({
        projectId: s.project.id,
        title: s.project.title,
        reason: s.project.tagline || `${s.lineName || '相关业务线'}实战交付经验，与你的需求直接对应`,
        matchScore: Math.min(98, 56 + s.score),
      })),
      summary: '基于你的需求，已从当前 15 个项目中筛选出最相关的实战案例（点击条目可定位到卡片）。',
    };
  }

  // ============ 1. AI 问答 ============
  function initChat() {
    const fab = document.getElementById('ai-fab');
    const panel = document.getElementById('ai-chat-panel');
    const closeBtn = document.getElementById('ai-chat-close');
    const messagesEl = document.getElementById('ai-chat-messages');
    const inputEl = document.getElementById('ai-chat-input');
    const sendBtn = document.getElementById('ai-chat-send');
    if (!fab || !panel) return;

    fab.addEventListener('click', () => {
      const open = panel.classList.toggle('open');
      fab.classList.toggle('active', open);
      if (open && chatHistory.length === 0) {
        appendMessage('assistant', '你好！我是这位工程师的 AI 助手 🤖 你可以问我关于他的技能、项目经验、技术方向等问题。');
      }
    });
    closeBtn?.addEventListener('click', () => {
      panel.classList.remove('open');
      fab.classList.remove('active');
    });

    function sendMessage() {
      const text = inputEl.value.trim();
      if (!text) return;
      inputEl.value = '';
      appendMessage('user', text);
      const typingId = appendTyping();
      setTimeout(() => {
        removeTyping(typingId);
        const reply = mockChatReply(text);
        appendMessage('assistant', reply);
      }, 600 + Math.random() * 500);
    }
    sendBtn?.addEventListener('click', sendMessage);
    inputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    });

    function appendMessage(role, content) {
      const div = document.createElement('div');
      div.className = `ai-msg ai-msg-${role}`;
      div.textContent = content;
      messagesEl.appendChild(div);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }
    function appendTyping() {
      const id = 'typing-' + Date.now();
      const div = document.createElement('div');
      div.className = 'ai-msg ai-msg-assistant ai-typing';
      div.id = id;
      div.innerHTML = '<span></span><span></span><span></span>';
      messagesEl.appendChild(div);
      messagesEl.scrollTop = messagesEl.scrollHeight;
      return id;
    }
    function removeTyping(id) { document.getElementById(id)?.remove(); }
  }

  // ============ 2. 项目推荐 ============
  function initRecommend() {
    const inputEl = document.getElementById('ai-recommend-input');
    const btn = document.getElementById('ai-recommend-btn');
    const resultEl = document.getElementById('ai-recommend-result');
    if (!inputEl || !btn) return;

    function recommend() {
      const need = inputEl.value.trim();
      if (!need) {
        resultEl.innerHTML = '<p class="ai-recommend-tip">请先描述您的需求，例如"我需要一个能抓取电商数据的系统"</p>';
        return;
      }
      btn.disabled = true;
      btn.textContent = '匹配中...';
      resultEl.innerHTML = '<p class="ai-recommend-loading">AI 正在分析您的需求，匹配最相关的项目...</p>';
      setTimeout(() => {
        const data = mockRecommend(need);
        renderResult(data, resultEl);
        btn.disabled = false;
        btn.textContent = '✨ 智能匹配项目';
      }, 800);
    }
    btn.addEventListener('click', recommend);
    inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') recommend(); });

    function renderResult(data, container) {
      const recs = data?.recommendations || [];
      let html = '';
      if (data?.summary) html += `<p class="ai-recommend-summary">💡 ${escapeHtml(data.summary)}</p>`;
      if (recs.length === 0) {
        html += '<p class="ai-recommend-tip">暂未找到高度匹配的项目，欢迎直接提交需求与我沟通。</p>';
      } else {
        html += '<div class="ai-recommend-list">';
        recs.forEach((r) => {
          html += `
            <div class="ai-recommend-item" data-project-id="${escapeHtml(r.projectId)}">
              <div class="ai-recommend-item-head">
                <span class="ai-recommend-title">${escapeHtml(r.title)}</span>
                <span class="ai-recommend-score">匹配 ${r.matchScore ?? 0}%</span>
              </div>
              <p class="ai-recommend-reason">${escapeHtml(r.reason)}</p>
            </div>`;
        });
        html += '</div>';
      }
      container.innerHTML = html;
      document.querySelectorAll('.project-card').forEach((c) => c.classList.remove('highlighted'));
      const matchedIds = recs.map((r) => r.projectId);
      const highlightCard = (id, scroll) => {
        const link = document.querySelector(`.project-card-link[data-project-id="${CSS.escape(id)}"]`);
        const card = link && link.querySelector('.project-card');
        if (card) {
          card.classList.add('highlighted');
          if (scroll) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      };
      matchedIds.forEach((id, i) => highlightCard(id, i === 0));
      container.querySelectorAll('.ai-recommend-item').forEach((item) => {
        item.addEventListener('click', () => {
          const id = item.dataset.projectId;
          if (!id) return;
          highlightCard(id, true);
        });
      });
    }
  }

  // ============ 3. 需求表单 ============
  function initContactForm() {
    const form = document.getElementById('ai-contact-form');
    const statusEl = document.getElementById('ai-contact-status');
    if (!form) return;

    const btn = form.querySelector('button[type="submit"]');
    const label = btn?.textContent || '提交需求';

    /**
     * 解析提交目标：
     * - 站点本身部署在 EdgeOne：走同源相对路径，EdgeOne 自动带 HttpOnly cookie，无需暴露任何 token
     * - 站点在 GitHub Pages 等其他域名：走 EdgeOne 镜像 API（配置里带 token，跨域调用）
     */
    function resolveApi() {
      const host = location.hostname || '';
      if (host.endsWith('edgeone.cool') || host.endsWith('edgeone.app')) {
        return { url: '/api/contact', sameOrigin: true };
      }
      const api = resumeContext?.contact?.api || '';
      return api ? { url: api, sameOrigin: false } : null;
    }

    /**
     * 跨域提交 EdgeOne API 时有个坑：带 token 的首次请求会 302 重定向，
     * 而 Fetch 规范在 301/302/303 下会把 POST 改成 GET 并丢弃 body，
     * 导致后端收不到 JSON。所以先预热一次（让 EdgeOne 下发 HttpOnly cookie），
     * 再用不带 token 的地址正式 POST —— 此时已带上 cookie，不会再触发重定向。
     */
    async function postToApi(target, payload) {
      if (target.sameOrigin) {
        return fetch(target.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
        });
      }
      const base = target.url.split('?')[0];
      try {
        await fetch(target.url, { credentials: 'include', mode: 'cors' });
      } catch (e) {
        /* 预热失败不阻断，随后正式请求会给出明确错误 */
      }
      return fetch(base, {
        method: 'POST',
        credentials: 'include',
        mode: 'cors',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = form.querySelector('[name="name"]')?.value?.trim() || '';
      const contact = form.querySelector('[name="contact"]')?.value?.trim() || '';
      const need = form.querySelector('[name="need"]')?.value?.trim() || '';
      if (!contact) { showStatus('请留下联系方式，方便我联系您', 'error'); return; }
      if (need.length < 5) { showStatus('请简要描述您的需求（至少 5 个字）', 'error'); return; }

      const target = resolveApi();
      const mail = resumeContext?.contact?.email || '1069007377@qq.com';
      if (!target) {
        showMailFallback(name, contact, need, mail, '在线提交暂未开通');
        return;
      }

      btn.disabled = true;
      btn.textContent = '提交中...';
      try {
        const res = await postToApi(
          target,
          JSON.stringify({
            name,
            contact,
            need,
            source: location.origin + location.pathname,
          })
        );
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          showStatus('✅ 需求已送达，我会尽快联系您！', 'success');
          form.reset();
        } else {
          showMailFallback(name, contact, need, mail, '在线提交暂时不可用');
        }
      } catch (err) {
        showMailFallback(name, contact, need, mail, '网络异常，在线提交未成功');
      } finally {
        btn.disabled = false;
        btn.textContent = label;
      }
    });

    function showStatus(msg, type) {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.className = 'ai-contact-status ' + type;
      statusEl.style.display = 'block';
    }

    /**
     * 在线提交失败时的兜底：把访客已填的内容拼成 mailto 链接，
     * 一键唤起邮件客户端，保证线索不会因为后端不可用而丢失。
     */
    function showMailFallback(name, contact, need, mail, reason) {
      if (!statusEl) return;
      const subject = `【简历站】${name || '访客'} 的需求咨询`;
      const body =
        `姓名：${name || '（未填）'}\n` +
        `联系方式：${contact}\n\n` +
        `需求：\n${need}\n\n` +
        `（原页面：${location.href}）`;
      const href =
        `mailto:${mail}?subject=${encodeURIComponent(subject)}` +
        `&body=${encodeURIComponent(body)}`;
      statusEl.innerHTML =
        `⚠️ ${escapeHtml(reason)}，已把您填写的内容整理好——` +
        `<a href="${escapeHtml(href)}" style="text-decoration:underline">点这里用邮件发送</a>` +
        `（或直接发到 ${escapeHtml(mail)}）`;
      statusEl.className = 'ai-contact-status error';
      statusEl.style.display = 'block';
    }
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await loadResumeContext();
    initChat();
    initRecommend();
    initContactForm();
  });
})();
