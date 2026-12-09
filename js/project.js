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

/* ---------------- 详情渲染 ---------------- */

function renderDetail(proj) {
  const content = document.getElementById('detail-content');
  if (!content) return;

  const techStack = Array.isArray(proj.techStack) ? proj.techStack : [];
  const metrics = Array.isArray(proj.metrics) ? proj.metrics : [];

  // 标题栏
  const catEl = document.getElementById('detail-category');
  if (catEl) {
    catEl.classList.add('detail-category-row');
    catEl.textContent = proj.category || proj.type || '项目';
  }

  // 标题
  const titleEl = document.getElementById('detail-title');
  if (titleEl) titleEl.textContent = proj.title || proj.name || proj.id || '';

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

  // 技术分层（放在 techStack 之后）
  const layers = buildLayers(techStack);
  const layersHtml = layers.length ? `
    <div class="arch-peek">
      <div class="arch-peek-title">技术分层</div>
      ${layers.map((L) => `
        <div class="arch-layer ${L.cls}"><span>${esc(L.name)}</span><span>${esc(L.items.join(' · '))}</span></div>
      `).join('')}
    </div>` : '';

  // 简介
  const summaryHtml = proj.summary
    ? `<p class="detail-summary">${esc(proj.summary)}</p>` : '';

  content.innerHTML = `${summaryHtml}${metricsHtml}${techHtml}${layersHtml}`;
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
  const detailEl = document.getElementById('detail-full');
  if (!detailEl) return;

  // 候选顺序：旗舰 id 优先，其次 mergedFrom 里的原始 id
  const candidates = [proj.id].concat(Array.isArray(proj.mergedFrom) ? proj.mergedFrom : []);
  const html = await loadDetailHtml(candidates);

  if (html) {
    detailEl.innerHTML = html;
    detailEl.hidden = false;
  } else {
    detailEl.innerHTML = '';
    detailEl.hidden = true;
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

  // 渲染简版信息
  renderDetail(proj);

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