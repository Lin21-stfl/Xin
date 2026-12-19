// 本地解析描述和素材。所有生成内容都由可读 HTML 与 CSS 组成，不访问外部模型。
import type { Picture } from './assets'

export const samples = [
  {
    name: '校园介绍',
    text: '做一个蓝色图文网页，标题是《校园里的春天》。介绍：沿着教学楼前的小径，看看校园的新变化。\n正文：春天的第一朵花开在操场边，课间我们常在这里画自然笔记。\n列表：观察新芽、记录花期、拍摄校园照片。',
  },
  {
    name: '摄影画廊',
    text: '做一个绿色相册《花园观察日记》，用两列图片。\n介绍：用镜头记录身边的植物。\n正文：从一片叶子的纹理开始，发现不同季节的颜色。\n图注：清晨的花园、阳光下的叶片、放学路上。',
  },
  {
    name: '社团海报',
    text: '制作橙色活动海报《校园运动会》。副标题：跑出自己的节奏。\n时间：周五下午两点\n地点：学校操场\n表格：时间|项目；14:00|开幕式；14:30|接力赛；15:30|跳远\n链接文字：查看活动安排',
  },
  {
    name: '个人主页',
    text: '做一个紫色个人主页，标题是《小林的绘画本》。介绍：你好，我是小林，喜欢水彩和漫画。\n正文：这里收藏了我最近的练习，最喜欢画校园里的老树。\n列表：线条练习、色彩搭配、户外写生',
  },
  {
    name: '知识问答',
    text: '设计一张夜空风格的互动网页《星空观察课》，图片悬停放大。\n介绍：先抬头看看天空，再点开问题寻找答案。\n小标题：今晚的观察计划\n正文：和家人一起选一个安全的观测地点，把你看到的月亮画下来。\n问答：观察前准备什么？|带上铅笔、记录本和手电筒；怎样记录月亮的变化？|连续几天在相近时间画下它的形状和位置。',
  },
]
export const palettes = [
  {
    name: '海蓝',
    ink: '#143760',
    accent: '#1861ad',
    paper: '#eef5fd',
    panel: '#ffffff',
    matches: /蓝|海洋|天空|科技|blue/i,
  },
  {
    name: '松绿',
    ink: '#153f37',
    accent: '#247358',
    paper: '#eff5e9',
    panel: '#fffef6',
    matches: /绿|森林|花园|植物|环保|自然|green/i,
  },
  {
    name: '暖橙',
    ink: '#59290e',
    accent: '#b6420c',
    paper: '#fff2dc',
    panel: '#fffcf5',
    matches: /橙|橘|黄|运动|美食|暖|orange/i,
  },
  {
    name: '莓红',
    ink: '#582437',
    accent: '#b12f4d',
    paper: '#fff0ef',
    panel: '#fffafa',
    matches: /红|粉|玫瑰|樱花|pink|red/i,
  },
  {
    name: '藤紫',
    ink: '#412762',
    accent: '#7443a7',
    paper: '#f5f1ff',
    panel: '#ffffff',
    matches: /紫|梦幻|purple/i,
  },
  {
    name: '夜空',
    ink: '#f1f5ff',
    accent: '#9ad8fe',
    paper: '#101e33',
    panel: '#1d304e',
    matches: /黑|深色|暗色|夜空|星空|宇宙|dark/i,
  },
]
export const layouts = ['自动', '图文', '画廊', '海报', '互动'] as const
export type Layout = (typeof layouts)[number]
export type Options = { description: string; layout: Layout; color: string }
type Theme = [RegExp, string, string, string, string]
const themes: Theme[] = [
  [
    /运动|篮球|足球|比赛|体育/,
    '校园运动会',
    '一起为每一次出发加油。',
    '赛场日记',
    '从热身到冲线，每一次击掌和鼓励都是这场比赛的一部分。',
  ],
  [
    /社团|招新|招募/,
    '社团招新',
    '和志同道合的同学，一起试试新鲜事。',
    '加入我们',
    '带上你的想法与好奇心，来参加我们的下一次活动吧。',
  ],
  [
    /摄影|相册|画廊|插画|美术|绘画/,
    '我的作品集',
    '把喜欢的画面收藏在这里。',
    '创作手记',
    '我尝试用不同的角度和色彩，记录这些值得记住的瞬间。',
  ],
  [
    /个人|自己|自我|爱好|我的主页/,
    '关于我',
    '你好，欢迎来到我的个人主页。',
    '我的兴趣',
    '这里记录我的课余爱好、最近的作品和想要继续学习的事情。',
  ],
  [
    /星空|太空|宇宙|天文|星球/,
    '仰望星空',
    '从身边的一轮月亮，出发去认识更远的星球。',
    '观星笔记',
    '在晴朗的夜晚记下观察时间，试着画出月亮的形状和它在天空中的位置。',
  ],
  [
    /动物|小猫|小狗|宠物|猫咪|熊猫/,
    '动物朋友',
    '一起来认识这些可爱的动物朋友。',
    '观察日记',
    '留心它们的动作和生活习惯，安静观察，不打扰它们。',
  ],
  [
    /植物|森林|大自然|环保|保护|花园/,
    '自然观察',
    '从一片叶子开始，发现身边的自然。',
    '我的发现',
    '同一处风景在不同季节会有不同的颜色，试着在下一次散步时找出变化。',
  ],
  [
    /阅读|读书|书单|图书/,
    '我的书架',
    '每一本书，都是一次新的相遇。',
    '阅读札记',
    '读到喜欢的段落时，我会记下页码，写一写自己的感受。',
  ],
  [
    /美食|食谱|餐厅|小吃/,
    '舌尖上的味道',
    '用图文记录我喜欢的味道。',
    '美食故事',
    '从食材到餐桌，一道菜也藏着家人和朋友的故事。',
  ],
  [
    /旅行|旅游|景点|家乡|城市/,
    '旅途见闻',
    '沿着记忆中的路线，一起出发。',
    '沿途风景',
    '放慢脚步，看看街道、建筑和沿途的人，留下自己的旅行笔记。',
  ],
  [
    /校园|学校|班级|同学/,
    '校园生活',
    '跟我走进熟悉的校园。',
    '校园一角',
    '从清晨的教室到傍晚的操场，这里留下了我们一起学习和成长的足迹。',
  ],
]
const escape = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
const tidy = (s: string) => s.trim().replace(/^[“「《"『]+|[”」》"』。]+$/g, '')
function parts(text: string) {
  const values: Record<string, string[]> = Object.create(null)
  // 同一行可以有多个字段。问答内部允许完整的多句答案，避免后半句跑到正文。
  const rest: string[] = []
  const keys =
    '主标题|标题|副标题|介绍|正文|段落|小标题|时间|地点|图注|表格|列表|链接文字|作者|背景色|问答'
  const marker = '(?:为|是|叫做|叫|[：:])'
  const boundary = new RegExp('\\n+|[。，,；;](?=\\s*(?:' + keys + ')\\s*' + marker + ')')
  const fieldPattern = new RegExp('^(' + keys + ')\\s*' + marker + '\\s*(.+)$')
  for (const group of text.split(boundary)) {
    const blocks = /^问答/.test(group.trim()) ? [group] : group.split(/。+/)
    for (const block of blocks) {
      const m = block.trim().match(fieldPattern)
      if (m) (values[m[1]] ??= []).push(tidy(m[2]))
      else if (block.trim()) rest.push(block.trim())
    }
  }
  const field = (k: string) => values[k]?.[0] || ''
  const quoted = text.match(/[《“「"]([^》”」"\n]{1,64})[》”」"]/)?.[1]
  const title =
    field('主标题') ||
    field('标题') ||
    quoted ||
    text.match(/(?:主标题|标题|名字|题目)\s*(?:为|是|叫做|叫|[：:])\s*([^，。；,;\n]+)/)?.[1]
  const topic = (rest[0] || '')
    .split(/[，,；;]/)[0]
    .replace(
      /^(?:请|帮我|给我|我想要?|想要|制作|设计|生成|做|写|一[个张份]|一个|关于|介绍|展示|以)+/,
      '',
    )
    .replace(/(?:浅|深)?[红黄橙蓝绿粉黑白紫]色(?:风格|主题|系)?的?/g, '')
    .replace(/(?:为主题|风格|图文|网页|网站|页面|主页|的)+$/, '')
    .trim()
  const theme =
    themes.find(([m]) => m.test([title, topic].join(' '))) || themes.find(([m]) => m.test(text))
  const name = tidy(
    title ||
      (topic.length > 1 && topic.length <= 25 && !/背景|排版|图片|标题|表格|图文/.test(topic)
        ? topic
        : theme?.[1] || '我的网页作品'),
  )
  const prose = rest.filter(
    (s, i) => i > 0 && !/标题|配色|网页|布局|图片|表格|链接|背景|海报|相册|画廊/.test(s),
  )
  return {
    field,
    questions: (values['问答'] || [])
      .flatMap((q) => q.split(/[;；]/))
      .map((q) => q.split(/[|｜]/).map(tidy))
      .filter((row) => row.length === 2 && row.every(Boolean)),
    name,
    theme,
    intro: field('副标题') || field('介绍') || theme?.[2] || '欢迎浏览《' + name + '》。',
    paragraphs: [...(values['正文'] || []), ...(values['段落'] || []), ...prose],
  }
}
function tone(text: string, color: string) {
  const explicit = text.match(/(?:深色|暗色|夜空|[红橙黄蓝绿紫粉黑]色|海蓝|松绿|藤紫|暖橙|莓红)/)?.[0]
  return (
    palettes.find((p) => p.name === color) ||
    palettes.find((p) => p.matches.test(explicit || text)) ||
    palettes[0]
  )
}
export function generate(options: Options, pics: Picture[]) {
  const text = options.description.trim()
  if (!text) throw Error('先描述想做的网页，或选择一个示例')
  const { field, name, intro, theme, paragraphs, questions } = parts(text)
  const layout =
    options.layout !== '自动'
      ? options.layout
      : /互动|问答|知识卡|折叠/.test(text) && !/不要互动|不要问答|无需问答/.test(text)
        ? '互动'
        : /画廊|相册|照片墙|多图|摄影集/.test(text)
          ? '画廊'
          : /海报|赛事|招新|邀请函/.test(text)
            ? '海报'
            : '图文'
  const colors = tone(text, options.color)
  const bg =
    field('背景色') || text.match(/背景(?:色)?(?:为|用|是|：|:)?\s*(#[\da-fA-F]{6}\b)/)?.[1] || ''
  const paper = /^#[\da-f]{6}$/i.test(bg) ? bg : colors.paper
  const list = field('列表')
    .split(/[、,，|；;]+/)
    .map(tidy)
    .filter(Boolean)
  const captions = field('图注')
    .split(/[、，,|；;]+/)
    .map(tidy)
  const interactive = layout === '互动'
  if (interactive && !questions.length) {
    questions.push(
      ['这一页的主题是什么？', name],
      ['有哪些值得关注的细节？', list.join('、') || paragraphs[0] || intro],
    )
  }
  const large = layout === '海报'
  const gallery = layout === '画廊'
  const rows = field('表格')
    .split(/[;；]/)
    .map((s) => s.split('|').map(tidy))
    .filter((r) => r.length >= 2)
  if (!rows.length && /表格|时间表|课程表|日程|安排表/.test(text) && !/不要表格|无需表格/.test(text)) {
    rows.push(
      ...(/课程/.test(text)
        ? [
            ['星期', '课程'],
            ['周一', '语文'],
            ['周二', '信息科技'],
          ]
        : [
            ['时间', '内容'],
            [field('时间') || '上午', '主题介绍'],
            ['下午', '交流与分享'],
          ]),
    )
  }
  const link = field('链接文字') || (rows.length ? '查看安排' : '阅读下文')
  const heading = field('小标题') || theme?.[3] || '关于' + name
  const columns = /三列|3列/.test(text) ? 3 : /单列|一列|1列/.test(text) ? 1 : 2
  const col = Math.max(1, Math.min(columns, gallery ? pics.length : pics.length - 1))
  const size = text.match(
    /(?:标题字号|标题大小|标题字体)\s*(?:为|是|设为|：|:)?\s*(\d{2})\s*(?:px|像素)/,
  )?.[1]
  const lines: string[] = []
  const put = (...a: string[]) => lines.push(...a)
  put(
    '<!doctype html>',
    '<html lang="zh-CN">',
    '<head>',
    '  <meta charset="UTF-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    '  <title>' + escape(name) + '</title>',
    '  <style>',
  )
  // 人类可读的缩进：每一行只声明一个属性，便于逐行改动和讲解。
  function style(selector: string, rules: Record<string, string>, indent = '    ') {
    put(indent + selector + ' {')
    for (const [key, value] of Object.entries(rules)) put(indent + '  ' + key + ': ' + value + ';')
    put(indent + '}')
  }
  style('body', {
    'background-color': paper,
    color: colors.ink,
    margin: '0',
    'font-family': '"Microsoft YaHei", sans-serif',
    'line-height': '1.75',
    'overflow-wrap': 'anywhere',
  })
  style('main', { 'max-width': gallery ? '1080px' : '840px', margin: '0 auto', padding: '24px 5%' })
  if (!interactive)
    style('header', {
      'border-top': '5px solid ' + colors.accent,
      padding: '20px 0',
      'text-align': large || /居中/.test(text) ? 'center' : 'left',
    })
  if (interactive) {
    style('header', {
      'text-align': /居中/.test(text) ? 'center' : 'left',
      'border-left': '6px solid ' + colors.accent,
      'background-color': colors.panel,
      padding: '25px 6%',
      'border-radius': '0 18px 18px 0',
      'margin-bottom': '18px',
    })
    style('header small', { color: colors.accent, 'letter-spacing': '0.15em', 'font-weight': 'bold' })
  }
  style('h1', {
    'font-size': size ? size + 'px' : large ? 'clamp(36px, 8vw, 78px)' : 'clamp(28px, 6vw, 54px)',
    'line-height': '1.2',
    margin: '10px 0',
    'letter-spacing': '0.035em',
  })
  style('h2, a, strong', { color: colors.accent })
  style('p', { margin: '10px 0' })
  style('section', {
    'background-color': colors.panel,
    padding: '16px 6%',
    'border-radius': '16px',
    'margin-top': '18px',
  })
  if (questions.length) {
    style('details', { 'border-top': '1px solid ' + colors.accent, padding: '16px 0' })
    style('summary', { cursor: 'pointer', 'font-weight': 'bold', color: colors.accent })
    style('details[open] summary', { 'margin-bottom': '10px' })
  }
  if (pics.length) {
    style('figure', { margin: '0' })
    style('img', { display: 'block', width: '100%', height: 'auto', 'border-radius': '12px' })
    style('figcaption', { 'font-size': '14px', padding: '6px 0', 'text-align': 'center' })
    if (/悬停|移入|放大/.test(text) && !/不要放大|不要悬停|无需放大/.test(text)) {
      style('figure', { overflow: 'hidden', 'border-radius': '12px' })
      put('    @media (hover: hover) and (prefers-reduced-motion: no-preference) {')
      style('img', { transition: 'transform 0.3s ease' }, '      ')
      style('img:hover', { transform: 'scale(1.03)' }, '      ')
      put('    }')
    }
    if (gallery || pics.length > 1)
      style('.gallery', {
        display: 'grid',
        'grid-template-columns': 'repeat(' + col + ', minmax(0, 1fr))',
        gap: '14px',
      })
  }
  if (col > 1) {
    put(
      '    @media (max-width: 540px) {',
      '      .gallery {',
      '        grid-template-columns: 1fr;',
      '      }',
      '    }',
    )
  }
  if (rows.length) {
    style('table', { width: '100%', 'border-collapse': 'collapse', 'border-color': colors.accent })
    style('th, td', { padding: '8px', 'text-align': 'left' })
    style('th', { 'background-color': colors.paper })
  }
  put('  </style>', '</head>', '<body>', '  <main>', '    <header>')
  if (interactive) put('      <small>知识问答　/　' + questions.length + ' 题</small>')
  const focusLine = lines.length + 1
  put('      <h1>' + escape(name) + '</h1>', '      <p>' + escape(intro) + '</p>')
  for (const k of ['时间', '地点', '作者'])
    if (field(k)) put('      <div><strong>' + k + '</strong>　' + escape(field(k)) + '</div>')
  if (!/不要链接|无需链接/.test(text))
    put('      <a href="#' + (rows.length ? 'schedule' : 'detail') + '">' + escape(link) + '</a>')
  put('    </header>')
  function figure(p: Picture, i: number) {
    const cap = captions[i] || p.name.replace(/\.[^.]+$/, '')
    const url = p.name.replace(/[%?#]/g, encodeURIComponent)
    const indent = showCover && i === 0 ? '    ' : '      '
    put(
      indent + '<figure>',
      indent + '  <img src="./images/' + escape(url) + '" alt="' + escape(cap) + '" width="800">',
      indent + '  <figcaption>' + escape(cap) + '</figcaption>',
      indent + '</figure>',
    )
  }
  const showCover = pics.length > 0 && !gallery
  if (showCover) figure(pics[0], 0)
  if (pics.length > (showCover ? 1 : 0)) {
    put('    <div class="gallery">')
    pics.forEach((p, i) => {
      if (!showCover || i !== 0) figure(p, i)
    })
    put('    </div>')
  }
  put('    <section id="detail">', '      <h2>' + escape(heading) + '</h2>')
  if (!paragraphs.length)
    paragraphs.push(theme?.[4] || '这里记录了我眼中的' + name + '，也欢迎你分享自己的发现。')
  paragraphs.forEach((p) =>
    put('      <p>' + escape(p) + (/[！。？！.!?]$/.test(p) ? '' : '。') + '</p>'),
  )
  if (list.length) {
    put('      <ul>')
    list.forEach((item) => put('        <li>' + escape(item) + '</li>'))
    put('      </ul>')
  }
  put('    </section>')
  if (rows.length) {
    const n = Math.max(...rows.map((r) => r.length))
    put(
      '    <section id="schedule">',
      '      <h2>' + (/课程表/.test(text) ? '课程表' : '活动安排') + '</h2>',
      '      <table border="1">',
    )
    rows.forEach((r, i) => {
      const tag = i === 0 ? 'th' : 'td'
      put('        <tr>')
      for (let j = 0; j < n; j++) put('          <' + tag + '>' + escape(r[j] || '') + '</' + tag + '>')
      put('        </tr>')
    })
    put('      </table>', '    </section>')
  }
  if (questions.length) {
    put('    <section id="questions">', '      <h2>想一想，点开看答案</h2>')
    for (const [i, [q, a]] of questions.entries()) {
      put(
        '      <details>',
        '        <summary>' + String(i + 1).padStart(2, '0') + '　' + escape(q) + '</summary>',
        '        <div>' + escape(a) + '</div>',
        '      </details>',
      )
    }
    put('    </section>')
  }
  put('  </main>', '</body>', '</html>')
  return { code: lines.join('\n'), title: name, layout, color: colors.name, focusLine }
}
