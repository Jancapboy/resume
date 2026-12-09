/**
 * 简历网站 - 渲染 + 酷炫动效
 * 渲染逻辑（hero/skills/projects）+ 动效（打字机/粒子/视差/3D卡片/光晕/reveal）
 */

const DATA_CACHE_KEY = 'resume-data-v1';

/* 读取 index.html 内联的兜底数据（由 tools/inject_inline_data.py 注入） */
function readInlineData() {
  const el = document.getElementById('resume-data');
  if (!el) return null;
  try {
    const d = JSON.parse(el.textContent);
    return d && (d.projects || d.videos) ? d : null;
  } catch (e) {
    return null;
  }
}

/* 上一次成功拉取的数据，localStorage 二次兜底 */
function readCachedData() {
  try {
    const raw = localStorage.getItem(DATA_CACHE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return d && (d.projects || d.videos) ? d : null;
  } catch (e) {
    return null;
  }
}

function cacheData(d) {
  try {
    localStorage.setItem(DATA_CACHE_KEY, JSON.stringify(d));
  } catch (e) {
    /* 隐私模式可能禁写，忽略即可 */
  }
}

function dataSignature(d) {
  return JSON.stringify([d.profile, d.projects, d.videos]);
}

function applyData(data) {
  // 挂到 window 供动效层兜底读取：studio.js 以 async 加载，
  // 可能在它注册 resume:dataready 监听前本函数就已派发事件，
  // 事件丢失会导致指标矩阵显示 0（数据其实存在）。
  window.__resumeData = data;
  // 各渲染单元独立容错：单个区块失败不影响其余区块渲染
  const safe = (fn, label) => {
    try {
      fn();
    } catch (err) {
      console.error(`Render failed [${label}]:`, err);
    }
  };
  safe(() => renderProfile(data.profile), 'profile');
  safe(() => renderSkills(data.profile.skills), 'skills');
  safe(() => renderProjects(data.projects), 'projects');
  safe(() => renderVideos(data.videos), 'videos');

  // 通知动效层：数据已就绪，可以启动编排
  document.dispatchEvent(new CustomEvent('resume:dataready', { detail: data }));
}

// 不等待 DOMContentLoaded：defer 脚本（GSAP 等 CDN 资源）的加载会推迟
// DOMContentLoaded 触发，而国内访问 cdnjs 常常很慢——等它等于等 CDN，
// 首屏要多等好几秒。DOM 解析完毕即开始渲染。
(function () {
  const start = async () => {
  // --- 导航滚动效果 ---
  const nav = document.getElementById('nav');
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 50);
  });

  // --- 第一步：用内联兜底数据立即渲染 ---
  // 项目与视频板块完全由数据驱动，GitHub Pages 在国内访问不稳时 fetch 会失败，
  // 两个板块会同时空白。内联数据保证零网络依赖也能立刻显示内容。
  const inlineData = readInlineData();
  if (inlineData) {
    applyData(inlineData);
    initEffects();
  }

  // --- 第二步：拉取最新数据，仅在内容确实变化时重绘，避免闪烁 ---
  try {
    const response = await fetch('data/projects.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    cacheData(data);
    if (!inlineData || dataSignature(data) !== dataSignature(inlineData)) {
      applyData(data);
      initEffects();
    }
  } catch (err) {
    console.warn('projects.json 拉取失败，改用兜底数据:', err);
    if (!inlineData) {
      const cached = readCachedData();
      if (cached) {
        applyData(cached);
        initEffects();
      } else {
        document.getElementById('projects-grid').innerHTML =
          '<div class="empty-state"><div class="empty-icon">📭</div><p>数据加载失败，请检查网络后刷新重试</p></div>';
      }
    }
  }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();

/* ================================================
   渲染函数
   ================================================ */

let _profileRendered = false;
function renderProfile(profile) {
  const nameEl = document.getElementById('hero-name');
  const locEl = document.getElementById('hero-location');
  const sumEl = document.getElementById('hero-summary');
  const sub = document.getElementById('hero-title');

  if (nameEl) nameEl.textContent = profile.name || '';
  if (locEl) locEl.innerHTML = `<svg class="icon-loc" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>${esc(profile.location || '')}`;
  if (sub && !sub.textContent) sub.textContent = profile.title || '';
  document.title = `${profile.name || ''} | 简历`;

  if (!sumEl) return;

  // 折叠态正文
  sumEl.textContent = profile.summary || '';
  sumEl.classList.remove('is-expanded');

  // 清理上一次渲染残留（重复 applyData 时避免叠加）
  const oldToggle = document.getElementById('summary-toggle');
  if (oldToggle && oldToggle.parentNode) oldToggle.parentNode.removeChild(oldToggle);
  const oldDetail = document.getElementById('hero-detail');
  if (oldDetail && oldDetail.parentNode) oldDetail.parentNode.removeChild(oldDetail);

  const detail = Array.isArray(profile.detail) ? profile.detail.filter((d) => d && d.text) : [];
  // 无 detail 或为空：不渲染展开按钮，保持向后兼容
  if (!detail.length) return;

  // 动态统计：段数 + 累计字数
  const segCount = detail.length;
  const charCount = detail.reduce((n, d) => n + String(d.text).replace(/\s+/g, '').length, 0);

  // 构建展开按钮
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'summary-toggle';
  toggle.id = 'summary-toggle';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'hero-detail');
  toggle.innerHTML = `
    <span class="summary-toggle-text">展开完整履历</span>
    <span class="summary-toggle-hint">${segCount} 段 · ${charCount} 字</span>
    <span class="summary-toggle-caret" aria-hidden="true">▾</span>
  `;

  // 构建展开区
  const detailBox = document.createElement('div');
  detailBox.className = 'hero-detail';
  detailBox.id = 'hero-detail';
  detailBox.hidden = true;
  detailBox.innerHTML = detail.map((d, i) => `
    <div class="hero-detail-item" style="animation-delay: ${(i * 0.06).toFixed(2)}s">
      <h3 class="hero-detail-title">${esc(d.title || '')}</h3>
      <p class="hero-detail-text">${esc(d.text || '')}</p>
    </div>
  `).join('');

  // 插入位置：summary 之后、.hero-actions 之前
  const actions = document.querySelector('.hero .hero-actions');
  const anchor = actions || sumEl.nextSibling;
  const parent = sumEl.parentNode;
  parent.insertBefore(toggle, anchor);
  parent.insertBefore(detailBox, anchor);

  // 绑定切换
  toggle.addEventListener('click', () => toggleHeroDetail());

  // 恢复上次展开状态（sessionStorage 读取包 try/catch）
  let expanded = false;
  try {
    expanded = sessionStorage.getItem('resume-hero-expanded') === '1';
  } catch (err) {
    expanded = false;
  }
  if (expanded) setHeroExpanded(true, false);
}

// ============================================================
// 新增：折叠控制函数
// ============================================================
function renderSkills(skills) {
  const wrap = document.getElementById('skills-grid');
  if (!wrap) return;
  if (!Array.isArray(skills) || !skills.length) {
    wrap.innerHTML = '<p class="empty-hint">暂无技能数据</p>';
    return;
  }

  // 读取分组说明（读不到则降级为空，不影响渲染）
  const skillGroups = (window.__resumeData && Array.isArray(window.__resumeData.skillGroups))
    ? window.__resumeData.skillGroups
    : [];
  const descMap = new Map();
  skillGroups.forEach(sg => {
    if (sg && typeof sg.name === 'string' && typeof sg.desc === 'string' && sg.desc.trim()) {
      descMap.set(sg.name, sg.desc.trim());
    }
  });

  // 按 category 分组（保持原有逻辑）
  const groups = new Map();
  skills.forEach(s => {
    const cat = (s && s.category) ? s.category : '其他';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(s);
  });

  let gi = 0;
  let html = '';
  groups.forEach((items, name) => {
    const desc = descMap.get(name) || '';
    const previewTags = items.slice(0, 4).map(s =>
      `<span class="skill-preview-tag">${esc(s.name)}</span>`
    ).join('');
    const moreCount = items.length > 4 ? `<span class="skill-preview-more">+${items.length - 4}</span>` : '';
    const allTags = items.map(s =>
      `<span class="skill-tag" data-skill="${esc(s.name)}">${esc(s.name)}</span>`
    ).join('');

    html += `
      <div class="skill-group sg-${gi % 6}" data-group-name="${esc(name)}">
        <button type="button" class="skill-group-toggle" aria-expanded="false" aria-controls="skill-group-${gi}">
          <span class="skill-group-name">${esc(name)}</span>
          <span class="skill-group-count">${items.length}</span>
          <span class="skill-group-preview">${previewTags}${moreCount}</span>
          <span class="skill-group-caret">▾</span>
        </button>
        <div class="skill-group-body" id="skill-group-${gi}" hidden>
          ${desc ? `<p class="skill-group-desc">${esc(desc)}</p>` : ''}
          <div class="skill-group-tags">${allTags}</div>
        </div>
      </div>
    `;
    gi++;
  });

  // 工具栏：搜索框 + 全部展开/收起 + 命中提示
  wrap.innerHTML = `
    <div class="skills-panel">
      <div class="skills-toolbar">
        <input type="search" class="skill-search" id="skill-search" placeholder="搜索技能，如 Python / LangGraph" aria-label="搜索技能" autocomplete="off" />
        <button type="button" class="skill-toggle-all" id="skill-toggle-all" aria-expanded="false">全部展开</button>
        <span class="skill-search-hint" id="skill-search-hint" aria-live="polite"></span>
      </div>
      <div class="skills-groups">${html}</div>
    </div>
  `;

  const panel = wrap.querySelector('.skills-panel');
  if (!panel) return;
  const searchInput = panel.querySelector('#skill-search');
  const toggleAllBtn = panel.querySelector('#skill-toggle-all');
  const hintEl = panel.querySelector('#skill-search-hint');
  const groupEls = Array.from(panel.querySelectorAll('.skill-group'));

  // 展开/收起单组（手风琴：同一时间只开一个）
  const setGroupOpen = (groupEl, open) => {
    if (!groupEl) return;
    const btn = groupEl.querySelector('.skill-group-toggle');
    const body = groupEl.querySelector('.skill-group-body');
    if (!btn || !body) return;
    groupEl.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    body.hidden = !open;
  };

  // 全部展开/收起按钮文案同步
  const syncToggleAll = () => {
    if (!toggleAllBtn) return;
    const anyOpen = groupEls.some((g) => g.classList.contains('is-open'));
    toggleAllBtn.textContent = anyOpen ? '全部收起' : '全部展开';
    toggleAllBtn.setAttribute('aria-expanded', anyOpen ? 'true' : 'false');
  };

  // 点击分组头：手风琴联动
  groupEls.forEach((groupEl) => {
    const btn = groupEl.querySelector('.skill-group-toggle');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const willOpen = !groupEl.classList.contains('is-open');
      // 搜索状态下允许多组同时展开；正常状态下只开一个
      const searching = !!(searchInput && searchInput.value.trim());
      if (willOpen && !searching) {
        groupEls.forEach((g) => { if (g !== groupEl) setGroupOpen(g, false); });
      }
      setGroupOpen(groupEl, willOpen);
      syncToggleAll();
    });
  });

  // 全部展开 / 全部收起
  if (toggleAllBtn) {
    toggleAllBtn.addEventListener('click', () => {
      const anyOpen = groupEls.some((g) => g.classList.contains('is-open'));
      groupEls.forEach((g) => {
        if (g.classList.contains('is-hidden')) return;
        setGroupOpen(g, !anyOpen);
      });
      syncToggleAll();
    });
  }

  // 搜索过滤：多关键词空格分隔，AND 关系，全部转小写
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const raw = (searchInput.value || '').trim().toLowerCase();
      const keywords = raw ? raw.split(/\s+/).filter(Boolean) : [];
      let hitCount = 0;

      groupEls.forEach((groupEl) => {
        const tags = Array.from(groupEl.querySelectorAll('.skill-group-tags .skill-tag'));
        let groupHits = 0;
        tags.forEach((tag) => {
          const text = (tag.textContent || '').toLowerCase();
          const hit = keywords.length === 0 || keywords.every((k) => text.includes(k));
          tag.classList.toggle('is-hit', keywords.length > 0 && hit);
          tag.style.display = hit ? '' : 'none';
          if (hit && keywords.length > 0) groupHits++;
        });

        if (keywords.length === 0) {
          groupEl.classList.remove('is-hidden');
          setGroupOpen(groupEl, false);
        } else {
          const visible = groupHits > 0;
          groupEl.classList.toggle('is-hidden', !visible);
          // 搜索时自动展开有命中的组，否则搜到了却看不到
          if (visible) setGroupOpen(groupEl, true);
          hitCount += groupHits;
        }
      });

      if (hintEl) {
        hintEl.textContent = keywords.length === 0 ? ''
          : (hitCount > 0 ? `找到 ${hitCount} 个技能` : '未找到匹配的技能');
      }
      syncToggleAll();
    });
  }

  syncToggleAll();
}
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* 业务线兜底配置：数据里读不到 businessLines 时使用 */
const DEFAULT_BUSINESS_LINES = [
  { id: 'all', name: '全部' },
  { id: 'data', name: '数据基础架构' },
  { id: 'enterprise', name: '企业数字化与集成' },
  { id: 'content', name: 'AI 内容生产' },
  { id: 'agent', name: 'Agent 工程' },
  { id: 'mfg', name: '智能制造' },
  { id: 'delivery', name: '交付与运维' }
];

/* 业务线 id → 显示名，运行时由数据刷新 */
let BUSINESS_LINE_NAMES = {};

/* 当前选中的业务线 */
let _activeLine = 'all';
/* 全量项目缓存，供筛选使用 */
let _allProjects = [];
/* 归档折叠区是否已绑定，防止重复绑定 */
let _archiveBound = false;

const PROJECT_STATUS_BADGE = { shipped: '已交付', ongoing: '进行中' };

/* 渲染业务线筛选器：插入到 #projects-grid 之前 */
function renderLineFilter(grid, lines) {
  let filterEl = document.getElementById('line-filter');
  if (!filterEl) {
    filterEl = document.createElement('div');
    filterEl.className = 'line-filter';
    filterEl.id = 'line-filter';
    grid.parentElement.insertBefore(filterEl, grid);
  }
  filterEl.innerHTML = lines.map((line) => {
    const active = line.id === _activeLine;
    return `<button type="button" class="line-filter-btn${active ? ' active' : ''}" data-line="${esc(line.id)}" aria-pressed="${active ? 'true' : 'false'}">${esc(line.name)}</button>`;
  }).join('');

  filterEl.querySelectorAll('.line-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lineId = btn.getAttribute('data-line');
      if (!lineId || lineId === _activeLine) return;
      _activeLine = lineId;
      filterEl.querySelectorAll('.line-filter-btn').forEach((b) => {
        const on = b.getAttribute('data-line') === _activeLine;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      renderProjects(_allProjects.length ? _allProjects : []);
    });
  });
}

/* 归档折叠区 HTML */
function buildArchiveHtml(archived) {
  if (!archived.length) return '';
  return `
    <div class="archive-block">
      <button type="button" class="archive-toggle" id="archive-toggle" aria-expanded="false">
        历史项目 ${archived.length} 个<span class="archive-caret">▾</span>
      </button>
      <div class="archive-list" id="archive-list" hidden>
        ${archived.map((p) => `
          <a class="archive-item" href="project.html?id=${encodeURIComponent(p.id)}">
            <span class="archive-title">${esc(p.title)}</span>
            <span class="archive-cat">${esc(p.category)}</span>
          </a>`).join('')}
      </div>
    </div>`;
}

/* 绑定归档折叠交互 */
function bindArchiveToggle(count) {
  if (_archiveBound) return;
  const toggle = document.getElementById('archive-toggle');
  const list = document.getElementById('archive-list');
  if (!toggle || !list) return;
  _archiveBound = true;
  toggle.addEventListener('click', () => {
    const open = list.hidden;
    list.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.classList.toggle('is-open', open);
    toggle.firstChild.textContent = open ? '收起历史项目' : `历史项目 ${count} 个`;
  });
}

function projectCardHtml(proj, index) {
  const badge = PROJECT_STATUS_BADGE[proj.status] || '';
  const statusCls = proj.status === 'ongoing' ? 'card-status-ongoing' : 'card-status-shipped';
  const lineName = BUSINESS_LINE_NAMES[proj.businessLine] || proj.category || '';
  const metrics = Array.isArray(proj.metrics) ? proj.metrics.slice(0, 3) : [];
  const techs = (proj.techStack || []).slice(0, 5);
  const allTechs = proj.techStack || [];
  const detailId = `card-detail-${proj.id}`;
  return `
    <a class="project-card-link" href="project.html?id=${encodeURIComponent(proj.id)}" data-project-id="${esc(proj.id)}">
      <div class="project-card animate-in" data-tilt style="animation-delay: ${index * 0.08}s">
        ${proj.screenshot ? `<img class="card-screenshot" src="${esc(proj.screenshot)}" alt="${esc(proj.title)}" loading="lazy">` : ''}
        <div class="card-topline">
          <span class="card-category">${esc(lineName)}</span>
          ${badge ? `<span class="card-status ${statusCls}">${badge}</span>` : ''}
        </div>
        <div class="card-title">${esc(proj.title)}</div>
        ${proj.tagline ? `<div class="card-tagline">${esc(proj.tagline)}</div>` : ''}
        ${metrics.length ? `
        <div class="pm-metrics">
          ${metrics.map((m) => `
            <div class="pm-metric">
              <div class="pm-metric-value">${esc(m && m.value)}</div>
              <div class="pm-metric-label">${esc(m && m.label)}</div>
            </div>`).join('')}
        </div>` : ''}
        ${proj.highlights && proj.highlights.length > 0 ? `
          <ul class="card-highlights">
            ${proj.highlights.slice(0, 3).map((h) => `<li>${esc(h)}</li>`).join('')}
          </ul>
        ` : ''}
        <div class="card-tech">
          ${techs.map((tech) => `<span class="tech-badge">${esc(tech)}</span>`).join('')}
          ${allTechs.length > 5 ? `<span class="tech-badge tech-more">+${allTechs.length - 5}</span>` : ''}
        </div>

        <!-- ★ 新增：就地展开区（用 span role=button 规避 <a> 内嵌 button 的非法结构） -->
        <span class="card-expand" role="button" tabindex="0" aria-expanded="false" aria-controls="${detailId}" data-expand-btn>
          <span class="card-expand-text">展开详情</span>
          <span class="card-expand-caret">▾</span>
        </span>
        <div class="card-detail" id="${detailId}">
          <div class="card-detail-inner">
            <p class="card-detail-desc">${esc(proj.description)}</p>
            ${proj.highlights && proj.highlights.length > 3 ? `
            <ul class="card-detail-highlights">
              ${proj.highlights.slice(3).map((h) => `<li>${esc(h)}</li>`).join('')}
            </ul>` : ''}
            ${allTechs.length > 5 ? `
            <div class="card-detail-tech">
              <span class="card-detail-label">完整技术栈</span>
              ${allTechs.map((t) => `<span class="tech-badge">${esc(t)}</span>`).join('')}
            </div>` : ''}
            <span class="card-detail-link" role="link" tabindex="0" data-detail-link="project.html?id=${encodeURIComponent(proj.id)}">查看完整案例 →</span>
          </div>
        </div>
      </div>
    </a>`;
}

// 展开/折叠通过 .is-open class 控制 max-height 过渡；同时切换 aria-expanded、文字、caret 旋转。
// 展开时给卡片加 .is-expanded，供 studio.js 跳过 tilt（避免 3D 变换导致展开内容错位）。
function renderProjects(projects) {
  const grid = document.getElementById('projects-grid');
  if (!grid) return;

  const publicProjects = (projects || []).filter((p) => p.public !== false);
  if (publicProjects.length === 0) {
    grid.innerHTML = '<div class="empty-state"><div class="empty-icon">🚀</div><p>暂无公开项目，敬请期待</p></div>';
    return;
  }

  _allProjects = publicProjects;

  // 业务线配置：优先取数据里的，读不到用兜底
  const data = window.__resumeData || {};
  const lines = (Array.isArray(data.businessLines) && data.businessLines.length)
    ? data.businessLines
    : DEFAULT_BUSINESS_LINES;

  // 刷新 id → 显示名
  BUSINESS_LINE_NAMES = {};
  lines.forEach((line) => {
    if (line && line.id) BUSINESS_LINE_NAMES[line.id] = line.name;
  });

  // 选中的业务线已不存在则回退
  if (_activeLine !== 'all' && !lines.some((l) => l.id === _activeLine)) {
    _activeLine = 'all';
  }

  const active = publicProjects.filter((p) => p.status !== 'archived');
  const archived = publicProjects.filter((p) => p.status === 'archived');

  // 按业务线筛选
  const filtered = _activeLine === 'all'
    ? active
    : active.filter((p) => p.businessLine === _activeLine);

  renderLineFilter(grid, lines);

  grid.innerHTML = filtered.map(projectCardHtml).join('') + buildArchiveHtml(archived);

  // 归档区每次重绘后需重新绑定（DOM 被整体替换）
  _archiveBound = false;
  bindArchiveToggle(archived.length);

  // 卡片就地展开：事件委托，只在首次绑定（筛选重绘不影响）
  bindCardExpand(grid);

  // studio.js 接管卡片高光与分层，筛选后需重新初始化
  document.dispatchEvent(new CustomEvent('resume:dataready', { detail: data }));
}

/* 视频作品 */
function renderVideos(videos) {
  const grid = document.getElementById('videos-grid');
  if (!grid) return;

  const list = Array.isArray(videos) ? videos : [];

  // 生成卡片 HTML（data-video-id 用索引，供展开逻辑回查源数据）
  const cardsHtml = list.map((v, index) => {
    const vid = `vid-${String(index + 1).padStart(3, '0')}`;
    const title = esc(v.title || '');
    const desc = esc(v.desc || '');
    const poster = esc(v.poster || '');
    const duration = esc(v.duration || '');
    const tags = (v.tags || []).map((t) => `<span class="tech-badge">${esc(t)}</span>`).join('');
    return `
      <figure class="video-card animate-in" data-video-id="${vid}" style="animation-delay: ${index * 0.08}s">
        <button type="button" class="video-poster-btn" aria-expanded="false" aria-controls="video-player-${vid}">
          <img class="video-poster" src="${poster}" alt="${title}" loading="lazy" />
          ${duration ? `<span class="video-duration">${duration}</span>` : ''}
          <span class="video-play-icon" aria-hidden="true">▶</span>
        </button>
        <figcaption class="video-info">
          <h3 class="video-title">${title}</h3>
          <p class="video-desc">${desc}</p>
          <div class="video-tags">${tags}</div>
        </figcaption>
      </figure>
    `;
  }).join('');

  grid.innerHTML = `
    <div class="videos-panel">
      <div class="videos-track" id="videos-track">
        ${cardsHtml}
      </div>
      <div class="videos-controls">
        <button type="button" class="video-scroll-btn video-scroll-prev" aria-label="上一组">‹</button>
        <span class="videos-count">${list.length} 个作品</span>
        <button type="button" class="video-scroll-btn video-scroll-next" aria-label="下一组">›</button>
      </div>
      <div class="video-player-layer" id="video-player-layer" hidden></div>
    </div>
  `;

  // 绑定交互（每次渲染重新绑定，避免旧监听残留）
  initVideosPanel(list);
}

// ===== 新增：视频面板交互初始化（展开/关闭/滚动） =====
function setHeroExpanded(expanded, persist) {
  const sumEl = document.getElementById('hero-summary');
  const toggle = document.getElementById('summary-toggle');
  const detailBox = document.getElementById('hero-detail');
  if (!sumEl || !toggle || !detailBox) return;

  const textEl = toggle.querySelector('.summary-toggle-text');
  const caretEl = toggle.querySelector('.summary-toggle-caret');

  toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  if (textEl) textEl.textContent = expanded ? '收起履历' : '展开完整履历';
  if (caretEl) caretEl.style.transform = expanded ? 'rotate(180deg)' : 'rotate(0deg)';

  sumEl.classList.toggle('is-expanded', expanded);
  detailBox.hidden = !expanded;

  if (expanded) {
    // 重新触发淡入动画
    const items = detailBox.querySelectorAll('.hero-detail-item');
    items.forEach((el) => {
      el.classList.remove('animate-in');
      // 强制回流以重启动画
      void el.offsetWidth;
      el.classList.add('animate-in');
    });
  }

  if (persist !== false) {
    try {
      sessionStorage.setItem('resume-hero-expanded', expanded ? '1' : '0');
    } catch (err) {
      /* 隐私模式忽略 */
    }
  }
}

// ============================================================
// 新增：切换函数（供按钮点击调用）
// ============================================================
function toggleHeroDetail() {
  const toggle = document.getElementById('summary-toggle');
  if (!toggle) return;
  const expanded = toggle.getAttribute('aria-expanded') === 'true';
  setHeroExpanded(!expanded, true);
}

// ============================================================
// applyData 说明：
// 无需改动。renderProfile(data.profile) 的调用签名不变，
// 折叠逻辑全部封装在 renderProfile 内部（含按钮/展开区动态插入）。
// 若原 applyData 里 renderProfile 调用被包在 safe() 中，保持原样即可。
// ============================================================
function initVideosPanel(videos) {
  const panel = document.querySelector('#videos-grid .videos-panel');
  if (!panel) return;
  const track = panel.querySelector('#videos-track');
  const layer = panel.querySelector('#video-player-layer');
  const prevBtn = panel.querySelector('.video-scroll-prev');
  const nextBtn = panel.querySelector('.video-scroll-next');
  if (!track || !layer) return;

  // 记录当前展开的卡片，保证一次只展开一个
  let activeCard = null;

  // ---- 关闭播放器：pause + 清空 innerHTML 真正释放资源 ----
  function closePlayer() {
    const video = layer.querySelector('video');
    if (video) {
      try { video.pause(); } catch (err) { /* 忽略 */ }
      video.removeAttribute('src');
      video.load();
    }
    layer.innerHTML = '';
    layer.hidden = true;
    layer.classList.remove('is-open');
    if (activeCard) {
      const btn = activeCard.querySelector('.video-poster-btn');
      if (btn) btn.setAttribute('aria-expanded', 'false');
      activeCard.classList.remove('is-active');
      activeCard = null;
    }
  }

  // ---- 展开播放器：在 layer 内插入 <video> ----
  function openPlayer(card) {
    const vid = card.getAttribute('data-video-id');
    const index = parseInt(vid.replace('vid-', ''), 10) - 1;
    const data = videos[index];
    if (!data) return;

    // 若已展开同一张卡则收起
    if (activeCard === card) { closePlayer(); return; }
    // 先关闭旧的
    closePlayer();

    const title = esc(data.title || '');
    const src = esc(data.src || '');
    const poster = esc(data.poster || '');

    layer.innerHTML = `
      <div class="video-player-inner" id="video-player-${vid}">
        <div class="video-player-head">
          <h3 class="video-player-title">${title}</h3>
          <button type="button" class="video-player-close" aria-label="关闭播放器">×</button>
        </div>
        <video class="video-player-el" controls autoplay playsinline poster="${poster}">
          <source src="${src}" type="video/mp4">你的浏览器不支持 video 标签。
        </video>
      </div>
    `;
    layer.hidden = false;
    // 下一帧加 class 触发过渡动画
    requestAnimationFrame(() => layer.classList.add('is-open'));

    const btn = card.querySelector('.video-poster-btn');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    card.classList.add('is-active');
    activeCard = card;

    // 关闭按钮
    const closeBtn = layer.querySelector('.video-player-close');
    if (closeBtn) closeBtn.addEventListener('click', closePlayer);

    // 点击背景空白处关闭（仅点击 layer 本身，不冒泡到 inner）
    layer.addEventListener('click', (e) => {
      if (e.target === layer) closePlayer();
    });

    // 展开后滚动到播放层可见
    layer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ---- 卡片点击 ----
  track.querySelectorAll('.video-card').forEach((card) => {
    const btn = card.querySelector('.video-poster-btn');
    if (!btn) return;
    btn.addEventListener('click', () => openPlayer(card));
  });

  // ---- Esc 关闭 ----
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeCard) closePlayer();
  });

  // ---- 横向滚动控制 ----
  function getStep() {
    const card = track.querySelector('.video-card');
    if (!card) return 300;
    const cardW = card.getBoundingClientRect().width;
    const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap || '0') || 0;
    // 一屏可见数量（至少 1）
    const visible = Math.max(1, Math.floor(track.clientWidth / (cardW + gap)));
    return (cardW + gap) * visible;
  }

  function updateScrollButtons() {
    if (!prevBtn || !nextBtn) return;
    const maxScroll = track.scrollWidth - track.clientWidth;
    const atStart = track.scrollLeft <= 2;
    const atEnd = track.scrollLeft >= maxScroll - 2;
    prevBtn.disabled = atStart;
    nextBtn.disabled = atEnd;
    prevBtn.classList.toggle('is-disabled', atStart);
    nextBtn.classList.toggle('is-disabled', atEnd);
  }

  if (prevBtn) prevBtn.addEventListener('click', () => {
    track.scrollBy({ left: -getStep(), behavior: 'smooth' });
  });
  if (nextBtn) nextBtn.addEventListener('click', () => {
    track.scrollBy({ left: getStep(), behavior: 'smooth' });
  });

  track.addEventListener('scroll', updateScrollButtons, { passive: true });
  window.addEventListener('resize', updateScrollButtons);
  // 初始状态
  updateScrollButtons();
}
function bindCardExpand(root) {
  if (!root || root._expandBound) return;
  root._expandBound = true;

  const toggle = (btn) => {
    const card = btn.closest('.project-card');
    const detail = card && card.querySelector('.card-detail');
    if (!card || !detail) return;
    const open = !detail.classList.contains('is-open');
    detail.classList.toggle('is-open', open);
    card.classList.toggle('is-expanded', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    const textEl = btn.querySelector('.card-expand-text');
    if (textEl) textEl.textContent = open ? '收起详情' : '展开详情';
    // 展开后重新派发 dataready，让 studio.js 的分层/高光重新初始化
    if (open) {
      document.dispatchEvent(new CustomEvent('resume:dataready', { detail: window.__resumeData || null }));
    }
  };

  // 点击：命中展开触发器则切换并阻止冒泡（避免触发整卡 <a> 跳转）
  root.addEventListener('click', (e) => {
    // 详情页链接：展开区里的 <span> 承担跳转（不能是 <a>，会与外层 <a> 嵌套冲突）
    const detailLink = e.target.closest('[data-detail-link]');
    if (detailLink && root.contains(detailLink)) {
      const href = detailLink.getAttribute('data-detail-link');
      if (href) {
        e.preventDefault();
        e.stopPropagation();
        window.location.href = href;
      }
      return;
    }
    const btn = e.target.closest('[data-expand-btn]');
    if (!btn || !root.contains(btn)) return;
    e.preventDefault();
    e.stopPropagation();
    toggle(btn);
  });

  // 键盘：Enter / Space 触发（span role=button 需手动处理）
  root.addEventListener('keydown', (e) => {
    const detailLink = e.target.closest('[data-detail-link]');
    if (detailLink && root.contains(detailLink)) {
      if (e.key === 'Enter') {
        const href = detailLink.getAttribute('data-detail-link');
        if (href) {
          e.preventDefault();
          e.stopPropagation();
          window.location.href = href;
        }
      }
      return;
    }
    const btn = e.target.closest('[data-expand-btn]');
    if (!btn || !root.contains(btn)) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      e.stopPropagation();
      toggle(btn);
    }
  });
}

/* ================================================
   动效函数
   ================================================ */

let _effectsInited = false;
function initEffects() {
  // 鼠标光晕与视差只初始化一次；reveal 每次重绘后都要重新绑定新插入的元素。
  // canvas 粒子背景已移除：与内容无关的装饰噪音且持续占用主线程。
  if (!_effectsInited) {
    _effectsInited = true;
    initCursorGlow();
    initParallax();
  }
  initReveal();
}

// 打字机
// 粒子背景
// 滚动 reveal
function initReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('visible'));
    return;
  }

  // 关键：IntersectionObserver 的 threshold 是「相交面积 ÷ 元素自身面积」。
  // 项目网格在竖屏下高 12000px 以上，而手机视口只有约 844px，
  // 即便元素完全盖住视口，相交比例也只有 844/12646 ≈ 6.7%，
  // 永远达不到 12% 阈值 —— 整块项目区永久停在 opacity:0，
  // 表现为「项目和视频之间空出好几屏」。
  //
  // 因此分两套策略：
  //  · 超高元素（高度 > 1.5 屏）：用 threshold 0 + 负 rootMargin，
  //    元素顶端进入视口即触发，不受自身高度影响
  //  · 普通元素：保留 12% 比例阈值，避免过早出现
  const show = (entry) => {
    entry.target.classList.add('visible');
    tallObs.unobserve(entry.target);
    normObs.unobserve(entry.target);
  };

  const tallObs = new IntersectionObserver(
    (entries) => entries.forEach((e) => { if (e.isIntersecting) show(e); }),
    { threshold: 0, rootMargin: '0px 0px -15% 0px' }
  );

  const normObs = new IntersectionObserver(
    (entries) => entries.forEach((e) => { if (e.isIntersecting) show(e); }),
    { threshold: 0.12 }
  );

  els.forEach((el) => {
    const tall = el.getBoundingClientRect().height > window.innerHeight * 1.5;
    (tall ? tallObs : normObs).observe(el);
  });

  // 兜底：首屏渲染后 2.5 秒仍未可见的 .reveal，若已滚到可见区域则强制显示，
  // 杜绝任何因阈值或布局异常导致的空白区块。
  setTimeout(() => {
    document.querySelectorAll('.reveal:not(.visible)').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 1.2) {
        el.classList.add('visible');
      }
    });
  }, 2500);
}

// 鼠标光晕
function initCursorGlow() {
  const glow = document.getElementById('cursor-glow');
  if (!glow) return;
  let raf = null;
  window.addEventListener('mousemove', (e) => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      glow.style.left = e.clientX + 'px';
      glow.style.top = e.clientY + 'px';
      raf = null;
    });
  });
}

// 视差背景层
function initParallax() {
  const layers = document.querySelectorAll('[data-parallax]');
  if (!layers.length) return;
  let raf = null;
  window.addEventListener('scroll', () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      const y = window.scrollY;
      layers.forEach((layer) => {
        const speed = parseFloat(layer.dataset.parallax || '0.5');
        layer.style.transform = `translateY(${y * speed}px)`;
      });
      raf = null;
    });
  });
}

// 3D 卡片倾斜

