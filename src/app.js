const industries = ['教育', '电商', '本地生活', 'App 工具', '金融'];
const platforms = ['抖音', '快手', '小红书', '视频号', '腾讯广告', '巨量引擎'];
const stages = ['冷启动', '放量', '转化', '召回'];
const types = ['标题', '卖点', '脚本', '分镜', '视频素材'];
const lexicon = {
  教育: { angles: ['提分结果', '学习路径', '老师陪跑', '碎片时间', '家长省心'], phrases: ['基础薄弱也能跟上', '每天 20 分钟', '错题即时讲解', '阶段测评反馈'] },
  电商: { angles: ['价格锚点', '场景种草', '痛点解决', '品质背书', '限时转化'], phrases: ['到手价更划算', '开箱就能用', '老客复购款', '今天下单优先发'] },
  本地生活: { angles: ['附近便利', '套餐价值', '到店体验', '口碑评价', '节假日需求'], phrases: ['周末直接约', '门店可核销', '双人套餐更省', '高峰期也好安排'] },
  'App 工具': { angles: ['效率提升', '流程简化', '免费体验', '数据安全', '多端同步'], phrases: ['3 步完成', '自动生成结果', '新人可免费试用', '资料实时同步'] },
  金融: { angles: ['风险提示', '收益认知', '流程透明', '专业服务', '资产规划'], phrases: ['先评估再决策', '费用清晰可见', '专人协助办理', '适合稳健规划'] },
};
let state = {
  view: 'generate', loading: false, error: '', copied: '', editing: '',
  brief: { projectName: '6 月新客测试', industry: '电商', productName: '便携榨汁杯', audience: '上班族、健身人群、租房党', sellingPoint: '无线便携、10 秒出汁、易清洗', platform: '抖音', stage: '冷启动' },
  results: [], rewriteResults: [], rewriteInput: '这款便携榨汁杯 10 秒出汁，上班和健身后都能快速补充营养。', rewriteCount: 5, rewriteType: '标题',
  filters: { keyword: '', industry: '全部', platform: '全部', stage: '全部' },
  templateDraft: { name: '', industry: '电商', stage: '冷启动', pattern: '' },
  templates: [
    tpl('教育', '冷启动', '结果对比型', '过去问题 → 新方法 → 可见结果 → 立即体验'),
    tpl('电商', '放量', '价格利益型', '强场景痛点 → 产品解决 → 价格锚点 → 限时行动'),
    tpl('本地生活', '转化', '到店套餐型', '附近人群 → 套餐内容 → 使用门槛 → 预约引导'),
    tpl('App 工具', '冷启动', '效率演示型', '低效现状 → 录屏演示 → 自动结果 → 免费试用'),
    tpl('金融', '召回', '稳健规划型', '风险意识 → 专业评估 → 方案透明 → 咨询留资'),
  ],
  library: [
    item({ projectName: '到店周末套餐', industry: '本地生活', productName: '双人烤肉套餐', audience: '周末聚餐年轻人', sellingPoint: '双人低价、无需预约、近地铁', platform: '小红书', stage: '转化', type: '标题', content: '周末想吃烤肉，先看这份双人套餐值不值', favorite: true, createdAt: '2026-06-01 10:20' }),
    item({ projectName: '效率工具冷启', industry: 'App 工具', productName: 'AI 会议纪要 App', audience: '项目经理、销售、创业团队', sellingPoint: '录音转写、自动提炼待办、多端同步', platform: '腾讯广告', stage: '冷启动', type: '脚本', content: '开场：会后整理 1 小时？演示：上传录音自动拆重点。收口：新人免费试用。', favorite: false, createdAt: '2026-06-02 16:45' }),
  ],
};
function uid(prefix = 'id') { return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function now() { return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replaceAll('/', '-'); }
function item(data) { return { id: uid(data.type || 'item'), favorite: false, createdAt: now(), ...data }; }
function tpl(industry, stage, name, pattern) { return { id: uid('tpl'), industry, stage, name, pattern, angles: lexicon[industry].angles.slice(0, 3) }; }
function esc(value) { return String(value).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char])); }
function options(list, selected) { return list.map((value) => `<option ${value === selected ? 'selected' : ''}>${esc(value)}</option>`).join(''); }
function patch(next) { state = { ...state, ...next }; render(); }

function generate(brief = state.brief) {
  const words = lexicon[brief.industry]; const angle = words.angles[Math.floor(Math.random() * words.angles.length)]; const phrase = words.phrases[Math.floor(Math.random() * words.phrases.length)];
  const base = { projectName: brief.projectName, industry: brief.industry, productName: brief.productName, audience: brief.audience, sellingPoint: brief.sellingPoint, platform: brief.platform, stage: brief.stage };
  const content = {
    标题: [`${brief.audience.split('、')[0]}都在测：${brief.productName}的${angle}打法`, `${brief.sellingPoint.split('、')[0]}，这条${brief.platform}素材可以直接上测试`, `别再硬讲功能了，${brief.productName}先打“${phrase}”更容易出点击`],
    卖点: [`把“${brief.sellingPoint}”翻译成用户能立刻感知的场景利益，降低理解成本。`, `围绕${angle}构建首屏钩子：先说人群痛点，再给出${brief.productName}的解决路径。`, `适合${brief.stage}阶段，用${phrase}承接评论区和落地页，避免承诺过满。`],
    脚本: [`0-3s：抛出${brief.audience}常见问题。3-8s：展示${brief.productName}如何做到${brief.sellingPoint}。8-15s：给出对比结果。15-20s：引导点击了解。`, `开场用反问抓注意力；中段用 2 个镜头证明${phrase}；结尾强调适合先小预算测试。`],
    分镜: [`镜头 1：用户痛点特写；镜头 2：产品核心功能近景；镜头 3：使用前后对比；镜头 4：利益点字幕；镜头 5：行动按钮。`, `竖屏 9:16，前 2 秒大字幕呈现${angle}，中段穿插使用场景和结果反馈，最后保留 1 秒品牌露出。`],
    视频素材: [`素材包建议：3 条口播钩子 + 2 组产品实拍 + 1 组评论区截图式证明 + ${brief.platform}原生字幕模板。`, `首轮测试：真人口播版、纯演示版、痛点对比版各 1 条，统一落到“${brief.sellingPoint.split('、')[0]}”主卖点。`],
  };
  return types.flatMap((type) => content[type].map((text) => item({ ...base, type, content: text })));
}
function rewrite() {
  const words = lexicon[state.brief.industry];
  return Array.from({ length: state.rewriteCount }, (_, index) => item({ projectName: '批量改写', industry: state.brief.industry, productName: '未命名素材', audience: '批量测试人群', sellingPoint: state.rewriteInput.slice(0, 32), platform: '巨量引擎', stage: '放量', type: state.rewriteType, content: `${['痛点直给', '结果导向', '场景种草', '价格锚点', '人群点名'][index % 5]}：${state.rewriteInput} —— 重点突出${words.angles[index % words.angles.length]}，用“${words.phrases[index % words.phrases.length]}”做承接。` }));
}

function runGenerate() {
  const b = state.brief;
  if (!b.productName.trim() || !b.audience.trim() || !b.sellingPoint.trim()) return patch({ error: '请至少填写产品名称、目标人群和核心卖点，再生成素材。' });
  patch({ loading: true, error: '' });
  setTimeout(() => { const results = generate(); patch({ results, library: [...results, ...state.library], loading: false }); }, 650);
}
function runRewrite() {
  if (!state.rewriteInput.trim()) return patch({ error: '请输入需要改写的标题、卖点或脚本文案。' });
  patch({ loading: true, error: '' });
  setTimeout(() => { const rewriteResults = rewrite(); patch({ rewriteResults, library: [...rewriteResults, ...state.library], loading: false }); }, 500);
}
function card(it, allowDelete = true) {
  const editing = state.editing === it.id;
  return `<article class="creative-card"><div class="meta-row"><span class="pill">${esc(it.type)}</span><span>${esc(it.industry)}</span><span>${esc(it.platform)}</span><span>${esc(it.stage)}</span></div>${editing ? `<textarea class="edit-box" data-edit-text="${it.id}">${esc(it.content)}</textarea>` : `<p>${esc(it.content)}</p>`}<div class="card-foot"><small>${esc(it.projectName)} · ${esc(it.createdAt)}</small><div class="actions"><button data-action="${editing ? 'save' : 'edit'}" data-id="${it.id}">${editing ? '✓ 保存' : '✎ 编辑'}</button><button data-action="copy" data-id="${it.id}">${state.copied === it.id ? '✓ 已复制' : '⧉ 复制'}</button><button class="${it.favorite ? 'favorited' : ''}" data-action="favorite" data-id="${it.id}">♡ 收藏</button><button data-action="regen" data-id="${it.id}">↻ 重生</button>${allowDelete ? `<button data-action="delete" data-id="${it.id}">⌫ 删除</button>` : ''}</div></div></article>`;
}
function empty(title, text) { return `<div class="empty-state"><div>✦</div><strong>${title}</strong><span>${text}</span></div>`; }
function board() {
  if (state.loading) return `<div class="panel result-board">${empty('正在生成可测试素材', '根据行业、平台和投放阶段组合标题、卖点、脚本、分镜与视频素材建议。')}</div>`;
  if (!state.results.length) return `<div class="panel result-board">${empty('等待生成素材', '填写左侧 Brief 后，结果会按内容类型分栏展示，并自动进入素材库。')}</div>`;
  return `<div class="panel result-board">${types.map((type) => { const rows = state.results.filter((it) => it.type === type); return `<div class="result-column"><div class="column-head"><strong>${type}</strong><span>${rows.length}</span></div>${rows.map((it) => card(it, false)).join('')}</div>`; }).join('')}</div>`;
}
function list(title, rows, emptyText) { return `<div class="panel list-panel"><div class="panel-head"><h2>${title}</h2><span>支持复制、收藏、重新生成、编辑</span></div>${rows.length ? `<div class="list-stack">${rows.map((it) => card(it)).join('')}</div>` : empty('空状态', emptyText)}</div>`; }

function page() {
  if (state.view === 'generate') {
    const hints = state.templates.filter((t) => t.industry === state.brief.industry || t.stage === state.brief.stage).slice(0, 5);
    return `<section class="two-column"><div class="panel form-panel"><div class="panel-head"><h2>投放 Brief</h2><span>少字段，高约束</span></div><div class="form-grid">
      ${field('项目名', 'projectName')}${selectField('行业', 'industry', industries)}${field('产品名称', 'productName')}${selectField('平台', 'platform', platforms)}${field('目标人群', 'audience', true)}${textareaField('核心卖点', 'sellingPoint')}${selectField('投放阶段', 'stage', stages)}
      <button class="primary full" data-action="generate">${state.loading ? '⏳' : '✦'} 生成标题 / 卖点 / 脚本 / 分镜 / 视频素材</button></div><div class="template-hints"><h3>可用模板提示</h3>${hints.map((t) => `<button data-action="use-template" data-id="${t.id}"><strong>${esc(t.name)}</strong><span>${esc(t.pattern)}</span></button>`).join('')}</div></div>${board()}</section>`;
  }
  if (state.view === 'rewrite') return `<section class="two-column rewrite-layout"><div class="panel form-panel"><div class="panel-head"><h2>批量改写</h2><span>适合快速扩量 A/B Test</span></div><label>改写类型<select data-state="rewriteType">${options(['标题', '卖点', '脚本'], state.rewriteType)}</select></label><label>输出数量<div class="segmented"><button class="${state.rewriteCount === 5 ? 'selected' : ''}" data-action="count" data-count="5">5 条</button><button class="${state.rewriteCount === 10 ? 'selected' : ''}" data-action="count" data-count="10">10 条</button></div></label><label>原始文案<textarea class="large-textarea" data-state="rewriteInput">${esc(state.rewriteInput)}</textarea></label><button class="primary full" data-action="rewrite">${state.loading ? '⏳' : '↻'} 生成 ${state.rewriteCount} 条改写</button></div>${list('改写结果', state.rewriteResults, '输入一条标题、卖点或脚本后，可批量生成 5 条或 10 条可测试版本。')}</section>`;
  if (state.view === 'library') { const rows = state.library.filter((it) => (!state.filters.keyword || `${it.projectName}${it.productName}${it.content}`.includes(state.filters.keyword)) && (state.filters.industry === '全部' || it.industry === state.filters.industry) && (state.filters.platform === '全部' || it.platform === state.filters.platform) && (state.filters.stage === '全部' || it.stage === state.filters.stage)); return `<section class="panel library-panel"><div class="panel-head inline"><div><h2>素材库</h2><span>历史生成结果会自动保存，可筛选、复制、编辑、删除</span></div><div class="search-box">⌕<input data-filter="keyword" placeholder="搜索项目 / 产品 / 文案" value="${esc(state.filters.keyword)}" /></div></div><div class="filters"><select data-filter="industry">${options(['全部', ...industries], state.filters.industry)}</select><select data-filter="platform">${options(['全部', ...platforms], state.filters.platform)}</select><select data-filter="stage">${options(['全部', ...stages], state.filters.stage)}</select></div>${list(`${rows.length} 条素材`, rows, '暂无匹配素材，调整筛选条件或先生成一批素材。')}</section>`; }
  if (state.view === 'templates') return `<section class="two-column templates-layout"><div class="panel"><div class="panel-head"><h2>行业模板库</h2><span>按行业与投放阶段管理表达框架</span></div><div class="template-table">${state.templates.map((t) => `<div class="template-row"><div><strong>${esc(t.name)}</strong><span>${esc(t.industry)} · ${esc(t.stage)}</span></div><p>${esc(t.pattern)}</p><div class="tags">${t.angles.map((a) => `<em>${esc(a)}</em>`).join('')}</div></div>`).join('')}</div></div><div class="panel form-panel"><div class="panel-head"><h2>新增模板</h2><span>沉淀团队可复用打法</span></div><label>模板名称<input data-draft="name" value="${esc(state.templateDraft.name)}" placeholder="例：评论区痛点型" /></label><label>行业<select data-draft="industry">${options(industries, state.templateDraft.industry)}</select></label><label>投放阶段<select data-draft="stage">${options(stages, state.templateDraft.stage)}</select></label><label>表达框架<textarea data-draft="pattern" placeholder="痛点开场 → 产品证明 → 利益承接 → 行动引导">${esc(state.templateDraft.pattern)}</textarea></label><button class="primary full" data-action="add-template">＋ 保存模板</button></div></section>`;
  return `<section class="panel settings-panel"><div class="panel-head"><h2>设置</h2><span>当前版本先保留为前端可替换配置</span></div><div class="settings-grid"><div><strong>生成模式</strong><span>本地 Mock，后续可替换为真实 AI API</span></div><div><strong>默认平台</strong><span>${state.brief.platform}</span></div><div><strong>素材保存</strong><span>浏览器内存态，刷新后恢复种子数据</span></div><div><strong>建议接口</strong><span>/api/generate、/api/rewrite、/api/library、/api/templates</span></div></div></section>`;
}
function field(label, key, wide = false) { return `<label class="${wide ? 'wide' : ''}">${label}<input data-brief="${key}" value="${esc(state.brief[key])}" /></label>`; }
function textareaField(label, key) { return `<label class="wide">${label}<textarea data-brief="${key}">${esc(state.brief[key])}</textarea></label>`; }
function selectField(label, key, list) { return `<label>${label}<select data-brief="${key}">${options(list, state.brief[key])}</select></label>`; }
function render() {
  const nav = [['generate', '▣', '素材生成'], ['rewrite', '↻', '批量改写'], ['library', '▤', '素材库'], ['templates', '▥', '模板库'], ['settings', '⚙', '设置']];
  const title = nav.find(([key]) => key === state.view)?.[2];
  document.querySelector('#root').innerHTML = `<div class="app-shell"><aside class="sidebar"><div class="brand"><div class="brand-mark">投</div><div><strong>素材工厂</strong><span>AI 投放工作台</span></div></div><nav>${nav.map(([key, icon, label]) => `<button class="nav-item ${state.view === key ? 'active' : ''}" data-view="${key}">${icon} ${label}</button>`).join('')}</nav><div class="sidebar-card"><span>本地 Mock 层</span><strong>${state.library.length}</strong><small>条素材已沉淀 · ${state.library.filter((i) => i.favorite).length} 条收藏</small></div></aside><main class="workspace"><header class="topbar"><div><p class="eyebrow">Information Feed Ads</p><h1>${title}</h1></div><button class="primary" data-action="${state.view === 'rewrite' ? 'rewrite' : 'generate'}" ${['library', 'templates', 'settings'].includes(state.view) ? 'disabled' : ''}>${state.loading ? '⏳' : '✦'} ${state.view === 'rewrite' ? '开始批量改写' : '生成测试素材'}</button></header>${state.error ? `<div class="error-banner">${esc(state.error)}</div>` : ''}${page()}</main></div>`;
}
function findItem(id) { return [...state.results, ...state.rewriteResults, ...state.library].find((it) => it.id === id); }
function updateItem(id, updater) { const map = (it) => it.id === id ? updater(it) : it; patch({ results: state.results.map(map), rewriteResults: state.rewriteResults.map(map), library: state.library.map(map) }); }
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.brief) state = { ...state, brief: { ...state.brief, [t.dataset.brief]: t.value } };
  if (t.dataset.state) state = { ...state, [t.dataset.state]: t.value };
  if (t.dataset.filter) state = { ...state, filters: { ...state.filters, [t.dataset.filter]: t.value } };
  if (t.dataset.draft) state = { ...state, templateDraft: { ...state.templateDraft, [t.dataset.draft]: t.value } };
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.brief) return patch({ brief: { ...state.brief, [t.dataset.brief]: t.value } });
  if (t.dataset.state) return patch({ [t.dataset.state]: t.value });
  if (t.dataset.filter) return patch({ filters: { ...state.filters, [t.dataset.filter]: t.value } });
  if (t.dataset.draft) return patch({ templateDraft: { ...state.templateDraft, [t.dataset.draft]: t.value } });
});
document.addEventListener('click', async (e) => { const btn = e.target.closest('button'); if (!btn) return; const { action, id, view } = btn.dataset; if (view) return patch({ view }); if (action === 'generate') return runGenerate(); if (action === 'rewrite') return runRewrite(); if (action === 'count') return patch({ rewriteCount: Number(btn.dataset.count) }); if (action === 'edit') return patch({ editing: id }); if (action === 'save') return updateItem(id, (it) => ({ ...it, content: document.querySelector(`[data-edit-text="${id}"]`).value })); if (action === 'copy') { const it = findItem(id); await navigator.clipboard.writeText(it.content); patch({ copied: id }); return setTimeout(() => patch({ copied: '' }), 1200); } if (action === 'favorite') return updateItem(id, (it) => ({ ...it, favorite: !it.favorite })); if (action === 'delete') return patch({ library: state.library.filter((it) => it.id !== id), results: state.results.filter((it) => it.id !== id), rewriteResults: state.rewriteResults.filter((it) => it.id !== id) }); if (action === 'regen') { const old = findItem(id); const fresh = generate(old).find((it) => it.type === old.type); return updateItem(id, () => ({ ...fresh, id, favorite: old.favorite })); } if (action === 'use-template') { const t = state.templates.find((x) => x.id === id); return patch({ brief: { ...state.brief, sellingPoint: `${state.brief.sellingPoint}；参考模板：${t.pattern}` } }); } if (action === 'add-template' && state.templateDraft.name && state.templateDraft.pattern) return patch({ templates: [tpl(state.templateDraft.industry, state.templateDraft.stage, state.templateDraft.name, state.templateDraft.pattern), ...state.templates], templateDraft: { name: '', industry: '电商', stage: '冷启动', pattern: '' } }); });
render();
