// 在 CodeMirror 的语法树里找当前行的实际节点。解释从源码实时推导，不把注释写进作品。
import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'
import { inertDocument, matchName, relative } from './renderHtml'
import { keyOf } from './assets'

export type Piece = {
  from: number
  to: number
  label: string
  meaning: string
  tip?: string
  pair?: number
  color?: string
}
export type Lesson = { line: number; total: number; pieces: Piece[]; active: number }
const tags: Record<string, string> = {
  html: '包住整个 HTML 文档。lang 属性告诉浏览器和读屏软件这篇网页的主要语言。',
  head: '存放编码、标签页标题、样式等网页设置。这里的标题不会成为正文大标题。',
  body: '网页中可见内容的起点。把标题、文字和图片放在这里。',
  title: '浏览器标签页的名称。修改这里的文字不会改变正文中的 h1。',
  meta: '提供文档信息。它是空元素，无需另写结束标签。',
  style: '在 HTML 内写 CSS。花括号前是要选中的元素，里面是一条条样式声明。',
  main: '标出页面主要内容，帮助读者和读屏软件找到作品的主体。',
  header: '一段内容的开头，常放标题、简介或导航。',
  footer: '一段内容的结尾，常用来写作者、来源和日期。',
  section: '把一个主题的内容放在一起。通常用一个二级标题说明主题。',
  article: '一篇可以单独阅读的内容，例如游记或新闻。',
  aside: '正文旁的补充说明，例如小贴士、相关资料。',
  nav: '集中放置用于导航的链接，帮助读者寻找各部分。',
  h1: '一级标题，通常是一页中最重要的标题。修改中间的文字就能给作品换名。',
  h2: '二级标题，划分主标题下面的章节。试着把它改成你的小节名称。',
  h3: '三级标题，适合标记二级标题中的小主题。',
  h4: '四级标题，表示更细一层的章节。',
  h5: '五级标题，用于更细的层次。',
  h6: '六级标题，是 HTML 的最末级标题。',
  p: '一段连续的正文。另写一对 <p> 和 </p> 就能增加新段落。',
  a: '定义链接。href 指向目标，中间的文字给读者看。课堂预览禁用实际跳转。',
  img: '在这里插入图片。src 指定文件，alt 提供文字说明。img 不需要结束标签。',
  figure: '把插图和它的说明组合为一件完整的内容。',
  figcaption: '给 figure 里的图片添加可见图注。它与图片的 alt 替代文字用途不同。',
  br: '在同一段文字中换行，无需结束标签。另起段落请用 p。',
  hr: '画出主题之间的分隔线，无需结束标签。',
  table: '开始一张数据表。先添加 tr 行，再用 th 和 td 填入格子。',
  caption: '给表格添加标题，说明表中的内容。',
  thead: '把表头的行放在一个分组中。',
  tbody: '把表格中的数据行组织在一起。',
  tfoot: '定义表格结尾的汇总行。',
  tr: '表格里的一行。把这一行的各个单元格按从左到右的顺序放在里面。',
  th: '表头单元格，说明这一行或这一列的数据含义。',
  td: '普通数据单元格。增加一个 td 就会在当前行增加一个格子。',
  ul: '无序列表，用项目符号列出并列的内容。',
  ol: '有序列表，浏览器会按顺序给列表项编号。',
  li: '列表中的一个项目，放在 ul 或 ol 中。复制整行可以添加一个新项目。',
  strong: '标记重点内容，浏览器通常显示为粗体。',
  em: '强调一段文字，浏览器通常用斜体表示。',
  b: '让一小段文字醒目，通常加粗。',
  i: '表示与上下文有所区别的用语，通常以斜体显示。',
  div: '一个块级容器，可以配合 class 布置一组内容。',
  span: '行内容器，可以单独设置一句话中几个字的样式。',
  time: '标记时间或日期。',
  small: '表示附注或署名等小字内容。',
  blockquote: '表示一段引用的内容。',
  pre: '按源码的空格和换行保留排版。',
  code: '将文字标为计算机代码。',
  form: '把输入控件组织在一起。为保护隐私，课堂预览禁止提交表单。',
  input: '加入一个输入控件，type 决定它接收哪一种数据。',
  label: '给输入控件命名，for 一般对应控件的 id。',
  button: '一个按钮。当前课堂只预览 HTML 与 CSS，脚本交互不会运行。',
  details: '创建可以展开和收起的内容。把问题放在 summary 里，答案紧跟在它后面，无需脚本。',
  summary: '折叠内容的标题。点击它或聚焦后按回车，就能展开或收起答案。',
  svg: '用坐标绘制可缩放的矢量图。图形会跟随网页尺寸变化。',
  circle: '画一个圆，cx 和 cy 是圆心，r 是半径。',
  path: '用 d 属性给出的坐标和命令连接线条或曲线。',
  rect: '按照宽高绘制矩形。',
  defs: '定义后续图形要复用的图案和效果。',
  pattern: '设置可平铺的图案，例如重复出现的星星。',
  filter: '定义图形滤镜。',
  feturbulence: '生成不规则纹理，例如行星表面的颗粒。',
  fecolormatrix: '用矩阵调整滤镜中各个颜色通道。',
  script: '这里通常放 JavaScript。课堂沙箱不运行脚本，提交后也不会执行。',
  iframe: '嵌入另一个网页。课堂预览会移除这类嵌入。',
  link: '关联外部资源，预览中不会下载外部样式表。请使用 style 标签。',
}
const properties: Record<string, string> = {
  'background-color': '填充元素背景的颜色',
  background: '组合设置背景颜色或背景图案',
  color: '设置前景文字的颜色',
  'font-size': '控制字号',
  'font-family': '从左到右选择设备上可用的字体',
  'font-weight': '设置字的粗细，400 通常为常规，700 为粗体',
  'font-style': '设置正体或斜体',
  font: '一次设置字体的多个属性',
  'text-align': '控制元素内部文字的水平对齐',
  'text-decoration': '设置下划线等文字装饰',
  'line-height': '控制相邻文本行的距离，无单位时是当前字号的倍数',
  'letter-spacing': '调整相邻字符的间距',
  width: '指定元素宽度',
  height: '指定元素高度',
  'max-width': '限制最大宽度，避免大屏上内容铺得过宽',
  'min-height': '规定最小高度',
  'max-height': '规定最大高度',
  'min-width': '规定最小宽度',
  'border-radius': '设置圆角半径，数值越大边角通常越圆',
  border: '依次设置边框的宽度、线型和颜色',
  'border-top': '绘制上边框',
  'border-bottom': '绘制下边框',
  'border-color': '设置边框颜色',
  'border-collapse': '控制表格相邻单元格是否合并边框',
  padding: '元素边框到内容的内部留白',
  margin: '控制元素与周围内容之间的外部间距',
  'margin-top': '上方的外间距',
  'margin-bottom': '下方的外间距',
  'overflow-wrap': '允许长单词或网址在必要时换行，防止撑破布局',
  display: '决定元素和子元素的布局方式',
  'grid-template-columns': '决定网格有几列、每列多宽',
  gap: '设置网格或弹性布局中相邻项目的间距',
  'object-fit': '让图片按指定方式适应容器',
  'align-items': '设置子项在交叉轴上的对齐方式',
  'justify-content': '分配布局中剩余的空间',
  flex: '设置弹性子项如何放大、缩小和确定初始尺寸',
  'box-shadow': '在盒子周围绘制阴影',
  'box-sizing': '决定宽高是否包含内边距与边框',
  opacity: '控制整个元素及其内容的透明度，0 全透明，1 完全不透明',
  position: '设置元素定位方式',
  overflow: '决定怎样显示超出容器的内容',
  'list-style': '控制列表项目符号',
  'white-space': '控制空格和换行的处理方式',
  cursor: '设置指针的外观，pointer 通常表示这里可以点击',
  'border-left': '设置元素左侧边框的粗细、线型和颜色',
  transition: '让属性从旧值逐渐变化到新值，可指定属性名、时长和速度曲线',
  animation: '把关键帧动画应用到元素，设置播放时间和重复方式',
  'animation-play-state': '控制动画继续运行或暂停',
  'aspect-ratio': '指定宽与高的比例，1 表示正方形',
  transform: '移动、旋转或缩放元素',
}
const units: Record<string, string> = {
  '0 auto': '上下不留外边距，左右自动分配剩余空间，可让有宽度限制的块居中。',
  block: '独占一行的块级显示。',
  grid: '把子项排列成网格。',
  flex: '让子项按弹性布局排列。',
  none: '关闭该效果。',
  auto: '由浏览器根据布局自动计算。',
  left: '向左对齐。',
  right: '向右对齐。',
  center: '居中对齐。',
  collapse: '相邻的边框会合为一条。',
  '100%': '按参照尺寸的全部宽度或高度显示。',
  cover: '铺满区域，边缘可能被裁切。',
  contain: '完整显示图片，周围可能留空。',
}
function lookup(dictionary: Record<string, string>, key: string) {
  return Object.prototype.hasOwnProperty.call(dictionary, key) ? dictionary[key] : ''
}
const clip = (s: string, n = 65) => (s.length <= n ? s : s.slice(0, n) + '…')
function cssInfo(name: string, v: string, scope: string) {
  const property = name.toLowerCase()
  const value = v.trim()
  const label =
    lookup(properties, property) ||
    (property.startsWith('--') ? '定义可复用的 CSS 变量' : '为选中的元素设置 ' + property + ' 属性')
  let tip = lookup(units, value) || ''
  const swatch =
    /^(?:#[\da-f]{3,8}|[a-z]+|(?:rgb|hsl)a?\([\d.% ,/]+\))$/i.test(value) && CSS.supports('color', value)
  if (swatch) tip = '试着把颜色改为 #1E5AA8，再观察预览。'
  else if (/^clamp\(/.test(value))
    tip = 'clamp 的三个值依次是最小值、理想值和最大值，适合随屏幕缩放的标题。'
  else if (/^repeat\(/.test(value))
    tip = 'repeat 的第一个数字是重复次数。minmax(0, 1fr) 让各列平分可用空间。'
  else if (
    (property === 'padding' || property === 'margin') &&
    value.includes(' ') &&
    value !== '0 auto'
  )
    tip = '两个值时先上下、后左右。四个值按上、右、下、左排列。'
  else if (!tip && value.endsWith('px')) tip = 'px 是 CSS 像素。改大数字后，观察元素尺寸或间距怎样变化。'
  else if (!tip && value.endsWith('rem')) tip = 'rem 相对于根元素的字号，通常 1rem 等于 16 个 CSS 像素。'
  else if (!tip && value.endsWith('em')) tip = 'em 是相对字体大小的单位，字号变化时也会一起变化。'
  else if (property === 'opacity' && Number(value) > 1)
    tip = '这个数超出课堂要求的 0 到 1 范围，试试 0.6。'
  if (!CSS.supports(property, value) && !property.startsWith('--'))
    tip = '浏览器未识别这组属性和值，请核对拼写和单位。'
  return {
    label: name,
    meaning: (scope ? '对 ' + clip(scope) + '，' : '') + label + '。当前值为 ' + clip(value) + '。',
    tip,
    color: swatch ? value : undefined,
  }
}
// 只解码文字实体，不把输入当作标签。位置仍使用原始文档的字符偏移。
function decodeText(value: string) {
  if (!value.includes('&')) return value
  return inertDocument(value.replace(/</g, '&lt;')).textContent || value
}
function attrInfo(name: string, value: string, files: string[]) {
  const v = clip(value)
  const fixed: Record<string, string> = {
    lang: '页面主要使用的语言。zh-CN 表示中国大陆使用的中文。',
    charset: '字符编码。UTF-8 可正常显示中文和其他语言。',
    name: '给这项设置命名。viewport 表示浏览器用来显示网页的区域。',
    content:
      '设置对应的具体内容。width=device-width 让布局跟随屏幕宽度，initial-scale=1 指定初始缩放比例。',
    alt: '图片不能显示时使用的替代说明，读屏软件也能读出它。请写出图中的主要内容。',
    width: '设置显示宽度。HTML 图片属性中的纯数字表示像素，CSS 的 width 规则可能覆盖它。',
    height: '设置显示高度。只指定宽度时，浏览器通常按原图比例计算高度。',
    border: '指定表格的边框宽度。课堂练习中 border="1" 会画出细边框。',
    class:
      '给元素设置可复用的类名。可用 ' +
      value
        .split(/\s+/)
        .map((x) => '.' + clip(x, 25))
        .slice(0, 4)
        .join('、') +
      ' 选择对应元素。',
    id: '给元素设置页面内唯一的名字。链接 #' + v + ' 能指向这里。',
    style: '只给这个元素添加样式。点选属性名或属性值可以继续查看具体含义。',
    colspan: '让一个格子横跨指定的列数。',
    rowspan: '让一个格子纵跨指定的行数。',
    title: '补充说明文字，鼠标停在元素上时浏览器可能会显示提示。',
    target: '决定链接的打开位置，课堂预览不允许跳转。',
    type: '指定控件或内容的类型。',
    placeholder: '在输入框为空时显示操作提示。',
    for: '通过 id 关联对应的表单项。',
  }
  if (name === 'src') {
    const file = files.find((f) => keyOf(f) === matchName(value))
    return relative(value)
      ? 'src 是图片路径。' +
          (file
            ? '已匹配上传的「' + file + '」。'
            : '还没找到「' + matchName(value) + '」，请上传同名图片。')
      : value.startsWith('data:image/')
        ? '图像数据直接嵌在代码中，无需另外请求图片。'
        : '外部图片地址不会下载，请使用上传的本地图片。'
  }
  if (name === 'href')
    return value.startsWith('#')
      ? '链接指向本页 id 为「' + v.slice(1) + '」的位置。课堂预览仅展示链接，导出的本页锚点可以跳转。'
      : '指定链接目标「' + v + '」。预览中不会打开外部网页。'
  if (name.startsWith('on')) return '这是事件处理属性，课堂沙箱会移除它，代码不会执行。'
  return (lookup(fixed, name) || '这是元素的附加属性。') + (value ? ' 当前值为「' + v + '」。' : '')
}
export function explain(state: EditorState, files: string[]): Lesson {
  const doc = state.doc,
    pos = state.selection.main.head,
    line = doc.lineAt(pos)
  const pieces: Piece[] = []
  function add(
    from: number,
    to: number,
    label: string,
    meaning: string,
    tip?: string,
    pair?: number,
    color?: string,
  ) {
    const a = Math.max(line.from, from),
      b = Math.min(line.to, to)
    if (a < b) pieces.push({ from: a, to: b, label, meaning, tip, pair, color })
  }
  function text(n: SyntaxNode | null) {
    return n ? doc.sliceString(n.from, Math.min(n.to, n.from + 1200)) : ''
  }
  function css(from: number, to: number, source: string, scope: string) {
    const colon = source.indexOf(':')
    if (colon < 0) return
    const info = cssInfo(source.slice(0, colon).trim(), source.slice(colon + 1).replace(/;$/, ''), scope)
    add(from, to, info.label, info.meaning, info.tip, undefined, info.color)
  }
  // 只遍历光标所在行。一个标签内可同时命中多个属性和内联样式。
  syntaxTree(state).iterate({
    from: line.from,
    to: line.to,
    enter(ref) {
      const n = ref.node,
        type = n.name
      if (n.to <= line.from || n.from >= line.to) return false
      if (
        type === 'OpenTag' ||
        type === 'SelfClosingTag' ||
        type === 'CloseTag' ||
        type === 'MismatchedCloseTag'
      ) {
        const name = text(n.getChild('TagName')).toLowerCase()
        const end = type === 'CloseTag' || type === 'MismatchedCloseTag'
        const partner = n.parent?.getChild(end ? 'OpenTag' : 'CloseTag')
        const pair = partner ? doc.lineAt(partner.from).number : undefined
        const label = end ? '</' + name + '>' : '<' + name + '>'
        const meaning =
          type === 'MismatchedCloseTag'
            ? '没有匹配的开始标签，检查标签名和嵌套顺序。'
            : end
              ? '斜杠表示结束 ' + name + ' 元素。后面的内容位于这个元素之外。'
              : Object.prototype.hasOwnProperty.call(tags, name)
                ? tags[name]
                : '这是名为 ' + name + ' 的标签。检查拼写，确认浏览器支持这个元素。'
        add(
          n.from,
          n.to,
          label,
          meaning,
          type === 'SelfClosingTag' ? '这个标签独立出现，通常没有子内容。' : undefined,
          pair,
        )
      } else if (type === 'Attribute') {
        const key = text(n.getChild('AttributeName')).toLowerCase()
        const node = n.getChild('AttributeValue') || n.getChild('UnquotedAttributeValue')
        const v = text(node).replace(/^["']|["']$/g, '')
        add(n.from, n.to, key, attrInfo(key, decodeText(v), files))
        if (key === 'style' && node) {
          const start = node.from + Number(/^['"]/.test(text(node)))
          for (const d of v.matchAll(/[^;]+/g))
            css(start + d.index!, start + d.index! + d[0].length, d[0], '当前元素')
        }
        return false
      } else if (type === 'EntityReference' || type === 'CharacterReference') {
        const entity = text(n)
        const value = decodeText(entity)
        add(
          n.from,
          n.to,
          clip(entity, 20),
          entity === value
            ? '请检查字符引用的名称、编号和结尾的分号。'
            : '这是 HTML 字符引用。浏览器将它显示为「' + value + '」，不会把这个字符当成标签的一部分。',
        )
      } else if (type === 'Text') {
        const v = doc.sliceString(Math.max(n.from, line.from), Math.min(n.to, line.to)).trim()
        const name = text(n.parent?.getChild('OpenTag')?.getChild('TagName') || null)
        if (v)
          add(
            n.from,
            n.to,
            '文字',
            name === 'title'
              ? '浏览器标签页将显示「' + clip(v) + '」。'
              : '这是' +
                  (name ? ' ' + name + ' 元素中' : '') +
                  '的文字「' +
                  clip(v) +
                  '」。修改它会改变网页内容，标签本身仍然保留。',
          )
      } else if (type === 'DoctypeDecl') {
        add(
          n.from,
          n.to,
          'DOCTYPE',
          '声明使用 HTML5，让浏览器用标准模式解析页面。它应位于文档最前面，无需结束标签。',
        )
      } else if (type === 'Comment' || type === 'BlockComment') {
        add(n.from, n.to, '注释', '注释是写给阅读代码的人看的，不显示在网页正文中。')
      } else if (type === 'MediaStatement') {
        const b = n.getChild('Block')
        if (b) {
          const condition = doc.sliceString(n.from, Math.min(n.from + 140, b.from)).trim()
          const tip = condition.includes('prefers-reduced-motion')
            ? '只在设备支持悬停且用户允许动画时放大图片。'
            : condition.includes('max-width')
              ? '窗口不超过指定宽度时，改用里面的样式。'
              : '只有设备或窗口符合条件时，才应用里面的样式。'
          add(
            n.from,
            b.from + 1,
            '@media',
            '媒体查询 ' + condition + '。' + tip,
            undefined,
            doc.lineAt(b.to - 1).number,
          )
          if (doc.sliceString(b.to - 1, b.to) === '}')
            add(
              b.to - 1,
              b.to,
              '结束媒体查询',
              '关闭这一组按设备或窗口条件生效的规则。',
              undefined,
              doc.lineAt(n.from).number,
            )
        }
      } else if (type === 'RuleSet') {
        const b = n.getChild('Block')
        if (b) {
          const selector = doc.sliceString(n.from, Math.min(n.from + 120, b.from)).trim()
          add(
            n.from,
            b.from + 1,
            '选择器 ' + clip(selector, 28),
            '这组 CSS 样式会作用于 ' +
              selector +
              '。' +
              (selector.includes(':hover')
                ? '鼠标指针移入该元素时，下面的规则生效。'
                : selector.includes('[open]')
                  ? '[open] 只选中已经展开的元素。'
                  : selector.includes(':checked')
                    ? '当单选框或复选框被选中时应用样式。'
                    : selector.includes(',')
                      ? '逗号将多个选择器并列起来。'
                      : selector.startsWith('.')
                        ? '点号表示按 class 类名选择。'
                        : selector.startsWith('#')
                          ? '井号表示按 id 选择。'
                          : '花括号内每一条声明都修改它的外观。'),
            undefined,
            doc.lineAt(Math.max(b.from, b.to - 1)).number,
          )
          if (doc.sliceString(b.to - 1, b.to) === '}')
            add(
              b.to - 1,
              b.to,
              '结束样式',
              '结束 ' + selector + ' 的样式规则。后面的声明应写在新的规则里。',
              undefined,
              doc.lineAt(n.from).number,
            )
        }
      } else if (type === 'Declaration') {
        const rule = n.parent?.parent,
          block = n.parent
        css(
          n.from,
          n.to,
          text(n),
          rule && block ? doc.sliceString(rule.from, Math.min(rule.from + 100, block.from)).trim() : '',
        )
        return false
      } else if (type === 'Script') {
        add(n.from, n.to, '脚本', '这里是 JavaScript 脚本内容。课堂预览只处理 HTML 和 CSS，不运行脚本。')
        return false
      } else if (n.type.isError) {
        add(n.from, n.to, '语法提示', '这里可能有未完成的语法，请检查引号、尖括号和成对标签。')
      }
    },
  })
  if (!pieces.length)
    pieces.push({
      from: line.from,
      to: line.to,
      label: line.text.trim() ? '代码片段' : '空行',
      meaning: line.text.trim()
        ? '这行属于上下文中的一段代码。请结合前后标签阅读，检查标点是否完整。'
        : '空行用来分隔不同的内容区块。在普通 HTML 正文中，连续空白通常会折叠。',
    })
  pieces.sort((a, b) => a.from - b.from || b.to - a.to)
  // 命中范围更小的节点优先，例如在 img 内点 src 时优先解释图片路径。
  let active = 0,
    dist = Infinity
  pieces.forEach((p, i) => {
    const distance = pos < p.from ? p.from - pos : pos >= p.to ? pos - p.to + 1 : 0
    if (
      distance < dist ||
      (distance === dist && p.to - p.from < pieces[active].to - pieces[active].from)
    ) {
      active = i
      dist = distance
    }
  })
  return { pieces, active, line: line.number, total: doc.lines }
}
