/**
 * 项目详情页脚本
 * 能力：
 *  1) 从内联 #resume-data 或 data/projects.json 读取项目数据
 *  2) 合并溯源：旧 id -> 旗舰项目，跳转时显示合并提示条
 *  3) 技术分层：把 techStack 归类成 核心层 / 能力层 / 其它组件
 *  4) 完整内容页：优先加载 data/details/{id}.html，合并项目回退到 mergedFrom 的 details
 */

/* ---------------- 基础工具 ---------------- */

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function readInlineData() {
  const el = document.getElementById('resume-data');
  if (!el) return null;
  try {
    const d = JSON.parse(el.textContent);
    return d && Array.isArray(d.projects) ? d : null;
  } catch (e) { return null; }
}

// 旧 id -> 旗舰项目 的索引
function buildMergedIndex(projects) {
  const map = {};
  (projects || []).forEach((p) => {
    (p.mergedFrom || []).forEach((oldId) => {
      if (oldId && oldId !== p.id) map[oldId] = p;
    });
  });
  return map;
}

// 取 URL 上的 id 参数
function getQueryId() {
  try {
    const u = new URL(window.location.href);
    return u.searchParams.get('id') || '';
  } catch (e) {
    return '';
  }
}

/* ---------------- 数据加载 ---------------- */

// 优先内联数据，其次 fetch data/projects.json
async function loadData() {
  const inline = readInlineData();
  if (inline) return inline;
  try {
    const res = await fetch('data/projects.json', { cache: 'no-cache' });
    if (!res.ok) return null;
    const d = await res.json();
    return d && Array.isArray(d.projects) ? d : null;
  } catch (e) {
    return null;
  }
}

/* ---------------- 技术分层 ---------------- */

function buildLayers(techs) {
  const CORE = {
    'Python': '语言', 'Java': '语言', 'Go': '语言', 'Node.js': '运行时', 'Node.js ESM': '运行时',
    'TypeScript (Node 零构建)': '运行时', 'TypeScript (Node 24 零构建)': '运行时',
    'MySQL': '数据层', 'OceanBase': '数据层', 'Redis': '数据层', 'SQLite': '数据层',
    'SQLite (modernc.org/sqlite)': '数据层', 'MongoDB': '数据层', 'PostgreSQL': '数据层',
    'React': '前端框架', 'Vue': '前端框架', 'Three.js': '渲染引擎', 'Three.js 0.170': '渲染引擎',
    'Docker': '基础设施', 'Docker Compose': '基础设施', 'Linux': '基础设施',
    'LangGraph': '编排框架', 'LangChain': '编排框架', 'Dify 1.19': '编排框架',
    'FastAPI': 'Web 框架', 'Flask': 'Web 框架', 'Spring Boot': 'Web 框架',
  };
  const CAP = {
    'MGR': '高可用', 'ProxySQL': '读写分离', 'Cassowary': '约束求解', 'OR-Tools CP-SAT': '约束求解',
    'CRDT': '协同', 'OpLog 事件溯源': '事件溯源', 'DTCG / style-dictionary': '设计令牌',
    'aiohttp': '异步框架', 'Caddy': '网关', 'systemd': '守护进程',
    'FFmpeg': '媒体处理', 'FFmpeg / ffprobe 成片校验': '媒体处理', 'ComfyUI': '生成引擎',
    'Qwen-Image 2.1 int8': '生成模型', 'MiniMax H3 (FL2VA / Ref2VA)': '生成模型',
    'Hunyuan3D-2.0': '生成模型', 'DeepSeek API': '模型服务',
    'MediaCrew': '采集框架', 'Wechaty': '接入协议', 'node-RED': '集成编排',
    'EdgeOne Pages': '边缘部署', 'Serverless 边缘函数': '边缘部署', 'GitHub Pages': '边缘部署',
  };
  const l1 = [], l2 = [], l3 = [];
  const covered = new Set();
  (techs || []).forEach((t) => {
    if (CORE[t]) { l1.push(t); covered.add(t); }
    else if (CAP[t]) { l2.push(t); covered.add(t); }
  });
  const rest = (techs || []).filter((t) => !covered.has(t));
  if (rest.length) l3.push(...rest);
  const out = [];
  if (l1.length) out.push({ name: '核心层', cls: 'l1', items: l1 });
  if (l2.length) out.push({ name: '能力层', cls: 'l2', items: l2 });
  if (l3.length) out.push({ name: '其它组件', cls: 'l3', items: l3 });
  return out.slice(0, 5);
}

/* ---------------- 合并提示条 ---------------- */

function renderMergeNotice(proj, oldId) {
  if (!proj || !oldId) return;
  const content = document.getElementById('detail-content');
  if (!content) return;

  // 避免重复插入
  const prev = document.querySelector('.merge-notice');
  if (prev && prev.parentElement) prev.parentElement.removeChild(prev);

  const flagshipTitle = proj.title || proj.name || proj.id || '';
  let oldTitle = '';
  if (proj.mergedTitles && typeof proj.mergedTitles === 'object') {
    oldTitle = proj.mergedTitles[oldId] || '';
  }

  const text = oldTitle
    ? `本页原为《${oldTitle}》的子模块，已并入《${flagshipTitle}》查看完整案例`
    : `本页原为该项目的子模块，已并入《${flagshipTitle}》查看完整案例`;

  const notice = document.createElement('div');
  notice.className = 'merge-notice';
  notice.innerHTML = `<span class="merge-notice-icon">↪</span><span>${esc(text)}</span>`;

  // 插在 #detail-content 之前
  if (content.parentElement) {
    content.parentElement.insertBefore(notice, content);
  } else {
    document.body.insertBefore(notice, document.body.firstChild);
  }
}

const SNIPPETS = [
  {
    file: 'edge-functions/api/contact.js',
    lang: 'javascript',
    keywords: ['web', 'api', 'python', 'node', 'react', 'vue', '运维', 'devops', '企业', '平台'],
    note: '本站联系表单的 Edge Function：来源白名单 + 滑动窗口限流 + Server酱 转发，密钥仅存服务端环境变量，从不落到前端。',
    code: `function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (list.length >= RATE_MAX) return true;
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear(); // 简单防内存膨胀
  return false;
}

function originAllowed(context, env) {
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (allowed.length === 0) return true;
  const origin = context.request.headers.get('origin') || '';
  const referer = context.request.headers.get('referer') || '';
  const candidate = origin || referer;
  return allowed.some((o) => candidate.startsWith(o));
}`
  },
  {
    file: 'js/main.js',
    lang: 'javascript',
    keywords: ['react', 'vue', 'html', 'css', '前端', '全栈'],
    note: '本站的离线兜底：projects.json 拉取失败时回退到 HTML 内联数据，保证项目与视频板块在弱网下依然完整渲染。',
    code: `function readInlineData() {
  const el = document.getElementById('resume-data');
  if (!el) return null;
  try {
    const d = JSON.parse(el.textContent);
    return d && (d.projects || d.videos) ? d : null;
  } catch (e) {
    return null;
  }
}

// 优先级：内联数据（零网络延迟） → fetch 最新 → localStorage 缓存
const inlineData = readInlineData();
if (inlineData) {
  applyData(inlineData);
  initEffects();
}`
  },
  {
    file: 'tools/refresh_contact_token.py',
    lang: 'python',
    keywords: ['linux', 'shell', '运维', 'devops', 'docker', 'k8s', 'go'],
    note: '本站 EdgeOne 令牌自动刷新：代理端口探活 + 双通道重试。代理未运行时自动切直连，避免所有请求被拒。',
    code: `def proxy_alive(host="127.0.0.1", port=7890, timeout=1.5):
    """本地代理端口（Clash/mihomo 7890）是否还能连上。

    代理一旦退出，端口会直接消失，走代理的请求全部 ECONNREFUSED。
    而 edgeone CLI 会把 Pages API 探测失败报成 "Invalid API TOKEN"——
    看起来像令牌失效，实际是网络不通。
    """
    import socket
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False`
  },
  {
    file: 'tools/inject_inline_data.py',
    lang: 'python',
    keywords: ['mysql', 'oceanbase', 'redis', '数据库', 'sql'],
    note: '本站的构建期注入：把 projects.json 写回三个页面的内联数据块，保持 JSON 原排版，diff 最小。',
    code: `pattern = re.compile(
    r'(<script id="resume-data" type="application/json">)(.*?)(</script>)',
    re.S,
)

new_html = pattern.sub(
    lambda m: m.group(1) + payload + m.group(3),
    html,
    count=1,
)`
  }
]

function pickSnippet(proj) {
  const hay = ((proj.techStack || []).join(' ') + ' ' + (proj.category || '') + ' ' + (proj.businessLine || '') + ' ' + (proj.title || '')).toLowerCase();
  for (const s of SNIPPETS) {
    for (const k of s.keywords) {
      if (hay.indexOf(String(k).toLowerCase()) >= 0) return s;
    }
  }
  return SNIPPETS[0];
}

function highlight(code, lang) {
  const esc = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const kw = lang === 'python'
    ? 'def|return|if|elif|else|for|while|import|from|as|with|try|except|finally|raise|class|lambda|None|True|False|and|or|not|in|is|pass|yield|async|await|print|self'
    : 'function|const|let|var|return|if|else|for|while|await|async|export|default|new|try|catch|throw|null|undefined|true|false|of|in|typeof';
  const re = new RegExp(
    '(\\/\\/[^\\n]*|#[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)' +
    '|("[^"]*?"|\'[^\']*?\'|`[^`]*?`)' +
    '|(\\b\\d+(?:\\.\\d+)?\\b)' +
    '|(\\b(?:' + kw + ')\\b)' +
    '|([A-Za-z_$][\\w$]*)(?=\\()',
    'g'
  );
  return esc.replace(re, (m, com, str, num, k, fn) => {
    if (com) return '<span class="tok-com">' + com + '</span>';
    if (str) return '<span class="tok-str">' + str + '</span>';
    if (num) return '<span class="tok-num">' + num + '</span>';
    if (k) return '<span class="tok-kw">' + k + '</span>';
    if (fn) return '<span class="tok-fn">' + fn + '</span>';
    return m;
  });
}

function renderLayers(proj) {
  const box = document.getElementById('detail-layers');
  const wrap = document.getElementById('detail-arch-box');
  if (!box || !wrap) return;
  const techs = (proj.techStack || []).filter(Boolean);
  const layers = buildLayers(techs);
  if (!layers.length) { wrap.style.display = 'none'; return; }
  box.innerHTML = layers.map((L) =>
    `<div class="arch-layer ${L.cls}"><span>${L.name}</span><span>${L.items.join(' · ')}</span></div>`
  ).join('');
}

function renderCode(proj) {
  const body = document.getElementById('code-body');
  const fileEl = document.getElementById('code-file');
  const langEl = document.getElementById('code-lang');
  const noteEl = document.getElementById('code-note');
  const wrap = document.getElementById('detail-code-box');
  if (!body || !wrap) return;
  const s = pickSnippet(proj);
  if (fileEl) fileEl.textContent = s.file;
  if (langEl) langEl.textContent = s.lang;
  if (noteEl) noteEl.textContent = s.note;
  body.innerHTML = highlight(s.code, s.lang);
}

/* ---------------- 详情渲染 ---------------- */

function renderDetail(proj, businessLineNames) {
  // 摘要区（指标条 / 技术栈）写入独立的 #detail-summary，
  // #detail-content 专供 data/details/{id}.html 完整内容页，避免互相覆盖
  const content = document.getElementById('detail-summary')
    || document.getElementById('detail-content');
  if (!content) return;

  const techStack = Array.isArray(proj.techStack) ? proj.techStack : [];
  const metrics = Array.isArray(proj.metrics) ? proj.metrics : [];
  const blName = (businessLineNames && proj.businessLine && businessLineNames[proj.businessLine]) || '';

  // 标题栏：优先显示业务线中文名，而非泛化的「项目」
  const catEl = document.getElementById('detail-category');
  if (catEl) {
    catEl.classList.add('detail-category-row');
    catEl.textContent = blName || proj.category || proj.type || '项目';
  }

  // 标题
  const titleText = proj.title || proj.name || proj.id || '';
  const titleEl = document.getElementById('detail-title');
  if (titleEl) titleEl.textContent = titleText;
  if (titleText) document.title = `${titleText} | 全栈工程师`;

  // tagline
  const taglineEl = document.getElementById('detail-tagline');
  if (taglineEl) {
    if (proj.tagline) {
      taglineEl.textContent = proj.tagline;
      taglineEl.hidden = false;
    } else {
      taglineEl.textContent = '';
      taglineEl.hidden = true;
    }
  }

  // 项目描述（之前 #detail-desc 一直为空）
  const descEl = document.getElementById('detail-desc');
  if (descEl) {
    descEl.textContent = proj.description || '';
    descEl.hidden = !proj.description;
  }

  // 指标条
  const metricsHtml = metrics.length ? `
    <div class="detail-metrics">
      ${metrics.map((m) => {
        const label = typeof m === 'string' ? m : (m && (m.label || m.name)) || '';
        const value = typeof m === 'string' ? '' : (m && (m.value || m.text)) || '';
        return `<div class="metric-item">
          ${value ? `<span class="metric-value">${esc(value)}</span>` : ''}
          <span class="metric-label">${esc(label)}</span>
        </div>`;
      }).join('')}
    </div>` : '';

  // 技术栈
  const techHtml = techStack.length ? `
    <div class="detail-tech">
      ${techStack.map((t) => `<span class="tech-chip">${esc(t)}</span>`).join('')}
    </div>` : '';

  // 简介
  const summaryHtml = proj.summary
    ? `<p class="detail-summary">${esc(proj.summary)}</p>` : '';

  content.innerHTML = `${summaryHtml}${metricsHtml}${techHtml}`;

  // 项目亮点（写入固定容器，不进摘要区）
  const hlEl = document.getElementById('detail-highlights');
  if (hlEl) {
    hlEl.innerHTML = (proj.highlights || []).map((h) => `<li>${esc(h)}</li>`).join('');
  }

  // 技术分层与实现要点：沿用原版固定容器
  renderLayers(proj);
  renderCode(proj);
}

/* ---------------- 完整内容页加载 ---------------- */

// 依次尝试候选 id 的 details 文件，返回第一个 200 的 HTML，否则 null
async function loadDetailHtml(candidateIds) {
  const ids = (candidateIds || []).filter(Boolean);
  for (let i = 0; i < ids.length; i += 1) {
    const id = ids[i];
    try {
      const res = await fetch(`data/details/${id}.html`, { cache: 'no-cache' });
      if (res.ok) {
        const html = await res.text();
        // 空文件视为无效
        if (html && html.trim()) return html;
      }
    } catch (e) {
      // 忽略单个失败，继续尝试下一个
    }
  }
  return null;
}

async function mountDetailHtml(proj) {
  // 完整内容页注入到 #detail-content（与原版一致，独立于摘要区）
  const detailEl = document.getElementById('detail-content');
  if (!detailEl) return;

  // 候选顺序：旗舰 id 优先，其次 mergedFrom 里的原始 id
  const candidates = [proj.id].concat(Array.isArray(proj.mergedFrom) ? proj.mergedFrom : []);
  const html = await loadDetailHtml(candidates);

  if (html) {
    detailEl.innerHTML = html;
    detailEl.hidden = false;
  } else {
    detailEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📝</div>
        <p>详细内容整理中，敬请期待</p>
      </div>`;
    detailEl.hidden = false;
  }
}

/* ---------------- 入口 ---------------- */

async function main() {
  const data = await loadData();
  if (!data) return;

  const projects = data.projects || [];
  const mergedIndex = buildMergedIndex(projects);

  const queryId = getQueryId();
  if (!queryId) return;

  // 命中合并索引：说明访问的是旧 id，需要跳到旗舰项目并显示提示条
  let proj = null;
  let oldId = '';
  if (mergedIndex[queryId]) {
    proj = mergedIndex[queryId];
    oldId = queryId;
  } else {
    proj = projects.find((p) => p.id === queryId) || null;
  }

  if (!proj) {
    const content = document.getElementById('detail-content');
    if (content) content.innerHTML = '<p class="detail-empty">未找到该项目。</p>';
    return;
  }

  // 渲染简版信息（传入业务线 id → 中文名 映射）
  const blNames = {};
  (data.businessLines || []).forEach((b) => {
    if (b && b.id) blNames[b.id] = b.name;
  });
  renderDetail(proj, blNames);

  // 合并提示条
  if (oldId) renderMergeNotice(proj, oldId);

  // 加载完整内容页
  await mountDetailHtml(proj);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', main);
} else {
  main();
}