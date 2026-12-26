const $ = (id) => document.getElementById(id),
  post = (op, data = {}) => chrome.webview.postMessage({ op, ...data })
const icon = (d) => '<svg viewBox="0 0 24 24"><path d="' + d + '"/></svg>'
const arrow = icon('M4 12h16m-6-6 6 6-6 6')
for (const [id, d] of Object.entries({
  importer: 'M12 16V3m-5 8 5 5 5-5M4 16v5h16v-5',
  exporter: 'M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5',
  try: 'M6 3v18l15-9Z',
  apply: 'm4 12 5 5L20 6',
  undo: 'M4 5v6h6M4 11q5-8 12-4t2 12',
  original: 'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  combo: 'M3 5h18v14H3ZM7 10h.1m5 0h.1m5 0h.1M9 15h6',
}))
  $(id).insertAdjacentHTML('afterbegin', icon(d))
$('arrow').innerHTML = arrow
$('target').insertAdjacentHTML('beforeend', icon('m6 9 6 6 6-6'))
const names = {},
  ids = {},
  physical = {},
  groups = {}
function group(title, labels, codes, events = '') {
  let keys = labels.split(' '),
    scans = codes.split(' '),
    ev = events.split(' ')
  if (keys.length !== scans.length) throw Error(title)
  groups[title] = keys
  keys.forEach((k, i) => {
    names[scans[i]] = k
    ids[k] = scans[i]
    if (ev[i]) physical[ev[i]] = scans[i]
  })
}
const hex = (n) => n.toString(16).toUpperCase().padStart(2, '0'),
  seq = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => hex(i + a)).join(' ')
group(
  '导航与编辑',
  'Home End PageUp PageDown Insert Delete ← ↑ ↓ →',
  'E0:47 E0:4F E0:49 E0:51 E0:52 E0:53 E0:4B E0:48 E0:50 E0:4D',
  'Home End PageUp PageDown Insert Delete ArrowLeft ArrowUp ArrowDown ArrowRight',
)
group(
  '修饰键',
  '左Ctrl 左Shift 左Alt 左Win 右Ctrl 右Shift 右Alt 右Win 菜单',
  '1D 2A 38 E0:5B E0:1D 36 E0:38 E0:5C E0:5D',
  'ControlLeft ShiftLeft AltLeft MetaLeft ControlRight ShiftRight AltRight MetaRight ContextMenu',
)
group(
  '常用',
  'Esc Tab CapsLock Space Enter Backspace PrintScr ScrollLock',
  '01 0F 3A 39 1C 0E E0:37 46',
  'Escape Tab CapsLock Space Enter Backspace PrintScreen ScrollLock',
)
const letters = 'QWERTYUIOPASDFGHJKLZXCVBNM'.split('')
group(
  '字母',
  letters.join(' '),
  [seq(16, 25), seq(30, 38), seq(44, 50)].join(' '),
  letters.map((x) => 'Key' + x).join(' '),
)
group(
  '数字与符号',
  "1 2 3 4 5 6 7 8 9 0 - = [ ] \\ ; ' , . / " + String.fromCharCode(96),
  seq(2, 13) + ' 1A 1B 2B 27 28 33 34 35 29',
  'Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal BracketLeft BracketRight Backslash Semicolon Quote Comma Period Slash Backquote',
)
const funcs = Array.from({ length: 24 }, (_, i) => 'F' + (i + 1)).join(' ')
group('功能键', funcs, seq(59, 68) + ' 57 58 ' + seq(100, 110) + ' 76', funcs)
group(
  '数字小键盘',
  'NumLock N/ N* N- N+ N7 N8 N9 N4 N5 N6 N1 N2 N3 N0 N. NEnter',
  '45 E0:35 37 4A 4E 47 48 49 4B 4C 4D 4F 50 51 52 53 E0:1C',
  'NumLock NumpadDivide NumpadMultiply NumpadSubtract NumpadAdd Numpad7 Numpad8 Numpad9 Numpad4 Numpad5 Numpad6 Numpad1 Numpad2 Numpad3 Numpad0 NumpadDecimal NumpadEnter',
)
const layouts = {}
for (const model of ['K380', 'K780']) {
  const big = model === 'K780',
    W = big ? 546 : 529,
    H = big ? 225 : 235,
    keys = []
  function add(label, x, y, w, h) {
    keys.push({
      label,
      k: ids[label],
      x: (x / W) * 100,
      y: (y / H) * 100,
      w: (w / W) * 100,
      h: (h / H) * 100,
      mini: h < 20,
      wide: w > 34,
    })
  }
  const u = big ? 27.23 : 34.1,
    left = big ? 10 : 14,
    top = big ? 80 : 49
  function row(y, items, offset = 0) {
    let x = left + u * offset
    for (let item of items) {
      let [label, width] = typeof item === 'string' ? [item, 1] : item
      add(label, x, top + y * u, width * u - 3, u - 3)
      x += width * u
    }
  }
  const f = ['Esc', ...funcs.split(' ').slice(0, 12), ...(big ? ['PrintScr'] : []), 'Delete']
  f.forEach((s, i) =>
    add(s, left + (i * 15 * u) / f.length, big ? 58 : 26, (15 * u) / f.length - 3, big ? 15 : 18),
  )
  row(0, [String.fromCharCode(96), ...'1234567890-=', ['Backspace', 2]])
  row(1, [['Tab', 1.5], ...'QWERTYUIOP[]', ['\\', 1.5]])
  row(2, [['CapsLock', 1.75], ..."ASDFGHJKL;'", ['Enter', 2.25]])
  row(3, [['左Shift', 2.4], ...'ZXCVBNM,./', ['右Shift', 2.6]])
  row(4, ['左Ctrl', 'Fn', '左Win', '左Alt', ['Space', 5.65], '右Alt', '右Ctrl'])
  const y = top + 4 * u
  add('←', left + 12 * u, y + u * 0.46, u - 3, u * 0.49)
  add('→', left + 14 * u, y + u * 0.46, u - 3, u * 0.49)
  add('↑', left + 13 * u, y - 1, u - 3, u * 0.45)
  add('↓', left + 13 * u, y + u * 0.46, u - 3, u * 0.49)
  if (big) {
    for (const [i, r] of [
      ['NumLock', 'N/', 'N*', 'N-'],
      ['N7', 'N8', 'N9'],
      ['N4', 'N5', 'N6'],
      ['N1', 'N2', 'N3'],
      [['N0', 2], 'N.'],
    ].entries())
      row(i, r, 15.35)
    add('N+', left + 18.35 * u, top + u, u - 3, 2 * u - 3)
    add('NEnter', left + 18.35 * u, top + 3 * u, u - 3, 2 * u - 3)
  }
  layouts[model] = keys
}
let maps = {},
  links = {},
  model = '',
  selected = {},
  historyStack = [],
  original = false,
  status = { devices: [] },
  busy = false,
  recording = false,
  chord = [],
  timeout
let isAdding = false,
  sourceMode = false
const byId = (id) => status.devices.find((d) => d.id === id)
const match = (m) => byId(links[m]?.id)
function validName(name) {
  return (
    typeof name === 'string' &&
    name.length > 0 &&
    name.length <= 40 &&
    name === name.trim() &&
    !/[\x00-\x1f]/.test(name) &&
    name.toLowerCase() !== 'all keyboards' &&
    !(name in Object.prototype)
  )
}
function infer(name) {
  return ['K380', 'K780'].includes(name) ? name : 'list'
}
function init(source, saved) {
  maps = source ? parse(source) : {}
  links = {}
  if (!source) {
    for (const d of status.devices.filter((d) => d.layout !== 'list')) {
      let n = d.layout,
        i = 2
      while (Object.hasOwn(maps, n)) n = d.layout + ' ' + i++
      maps[n] = {}
      links[n] = { id: d.id, layout: d.layout }
    }
    if (!Object.keys(maps).length) {
      maps['键盘 1'] = {}
      links['键盘 1'] = { layout: 'list', id: status.devices.length === 1 ? status.devices[0].id : '' }
    }
  }
  for (const name of Object.keys(maps)) {
    let layout = infer(name),
      same = status.devices.filter((d) => d.layout === layout)
    links[name] ??= saved?.[name] ?? { id: layout !== 'list' && same.length === 1 ? same[0].id : '', layout }
    if (!['K380', 'K780', 'list'].includes(links[name].layout)) throw Error()
  }
  model = Object.keys(maps)[0]
  render()
}
function chooseId() {
  const id = $('physical').value,
    d = byId(id)
  $('path').textContent = id || '可先离线编辑。应用规则前需要绑定实体键盘。'
  if (d) $('layout').value = d.layout
  if (isAdding && d && d.layout !== 'list' && !Object.hasOwn(maps, d.layout)) $('nickname').value = d.layout
}
function configureDevice(add) {
  isAdding = add
  let index = 1
  while (Object.hasOwn(maps, '键盘 ' + index)) index++
  $('nickname').value = add ? '键盘 ' + index : model
  $('deviceTitle').textContent = add ? '添加键盘' : '键盘设置'
  $('deviceError').textContent = ''
  $('forget').hidden = add || Object.keys(maps).length === 1
  let select = $('physical')
  select.replaceChildren(new Option('暂不绑定', ''))
  const current = add ? '' : links[model].id
  for (const [i, d] of status.devices.entries()) {
    const label = d.layout === 'list' ? '通用键盘' : d.layout
    let owner = Object.keys(links).find((n) => links[n].id === d.id && (add || n !== model))
    const option = new Option(
      i +
        1 +
        ' · ' +
        label +
        '   ' +
        d.id.slice(-18) +
        (owner ? '（已绑定 ' + owner + '）' : d.ready ? '' : '（驱动未识别）'),
      d.id,
    )
    option.disabled = !!owner
    select.add(option)
  }
  if (current && !byId(current)) select.add(new Option('离线 · ' + current.slice(-18), current))
  select.value = current
  chooseId()
  $('layout').value = add ? 'list' : links[model].layout
  $('device').showModal()
}
$('physical').onchange = chooseId
$('settings').onclick = () => configureDevice(false)
$('add').onclick = () => configureDevice(true)
$('identify').onclick = () => {
  $('identify').textContent = '请在目标键盘按一下 Shift'
  post('identify', { enabled: true })
}
$('device').onclose = () => {
  post('identify', { enabled: false })
  $('identify').textContent = '按键识别'
}
$('bind').onclick = () => {
  let name = $('nickname').value.trim(),
    id = $('physical').value,
    layout = $('layout').value
  if (
    !validName(name) ||
    Object.keys(maps).some((n) => (isAdding || n !== model) && n.toLowerCase() === name.toLowerCase())
  ) {
    $('deviceError').textContent = '请使用不重复的配置名称。'
    return
  }
  if (isAdding && Object.keys(maps).length >= 63) {
    $('deviceError').textContent = '最多支持 63 个配置。'
    return
  }
  const next = {},
    nextLinks = {}
  for (let n of Object.keys(maps)) {
    const newName = !isAdding && n === model ? name : n
    next[newName] = maps[n]
    nextLinks[newName] = links[n]
  }
  next[name] ??= {}
  nextLinks[name] = { id, layout }
  $('device').close()
  configure(next, nextLinks, name)
}
$('forget').onclick = () => {
  const next = { ...maps },
    nextLinks = { ...links }
  delete next[model]
  delete nextLinks[model]
  $('device').close()
  ask('移除「' + model + '」？', '将移除此配置和本地绑定，可以撤销。', '', () =>
    configure(next, nextLinks, Object.keys(next)[0]),
  )
}
$('sourceBox').onclick = () => {
  if (links[model].layout === 'list') pick(false, true)
}
$('newRule').onclick = () => pick(false, true)
function chooseSource(k) {
  $('picker').close()
  select(k)
  pick(false)
}
const label = (k) =>
  k
    .split(' ')
    .map((s) => names[s])
    .join(' + ')
function toast(text) {
  $('toast').textContent = text
  $('toast').hidden = false
  clearTimeout(timeout)
  timeout = setTimeout(() => ($('toast').hidden = true), 4600)
}
function button(parent, text, fn, cls = '') {
  let b = document.createElement('button')
  b.textContent = text
  b.className = cls
  b.onclick = fn
  parent.append(b)
  return b
}
function configure(next, newLinks = links, nextModel = model) {
  if (JSON.stringify(next) === JSON.stringify(maps) && JSON.stringify(newLinks) === JSON.stringify(links))
    return
  historyStack.push({ maps, links, model })
  if (historyStack.length > 40) historyStack.shift()
  maps = next
  links = newLinks
  model = nextModel
  persist()
  $('tabs').querySelector('.active').scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
let testing = false
function persist() {
  post('draft', { maps, links })
  $('draft').textContent = testing ? '示例草稿' : '正在保存…'
  render()
}
function assign(dest) {
  const next = structuredClone(maps),
    k = selected[model]
  if (k === dest || !dest) delete next[model][k]
  else next[model][k] = dest
  $('picker').close()
  original = false
  configure(next)
}
function select(k) {
  selected[model] = k
  render()
}
function changeModel(m) {
  model = m
  render()
  $('tabs').querySelector('.active').scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
function render() {
  if (!model) return
  const map = maps[model],
    layout = links[model].layout,
    generic = layout === 'list',
    big = layout === 'K780'
  selected[model] ??= Object.keys(map)[0] ?? (generic ? ids.A : big ? ids.J : ids.Y)

  const sel = selected[model],
    dev = match(model)
  document.body.classList.toggle('generic', generic)
  $('original').hidden = generic
  $('newRule').hidden = !generic
  $('sourceBox').classList.toggle('selectable', generic)
  $('sourceBox').disabled = !generic
  $('sourceBox').style.opacity = 1
  document.querySelector('.stage').hidden = generic
  $('connection').textContent =
    (dev ? (dev.ready ? '已连接' : '已连接 · 驱动未识别') : links[model].id ? '设备离线' : '未绑定设备') +
    '  /  ' +
    (generic ? '通用列表' : layout + ' 键位图')
  $('connection').title = links[model].id
  $('tabs').replaceChildren()
  for (let m of Object.keys(maps)) {
    let b = button($('tabs'), m, () => changeModel(m), model === m ? 'active' : '')
    b.insertAdjacentHTML('afterbegin', '<i class="led ' + (match(m) ? 'on' : '') + '"></i>')
    b.insertAdjacentHTML('beforeend', '<b>' + Object.keys(maps[m]).length + '</b>')
    b.title = match(m) ? '已连接' : '未绑定或离线，可编辑草稿'
  }
  $('undo').disabled = !historyStack.length
  $('original').classList.toggle('picked', original)
  const board = $('board')
  board.className = big ? 'dark' : ''
  board.replaceChildren()
  for (let { label: l, k, x, y, w, h, wide, mini } of layouts[layout] || []) {
    let dest = map[k],
      mapped = dest && !original,
      disabled = !k
    let short =
      {
        左Ctrl: 'Ctrl',
        右Ctrl: 'Ctrl',
        左Alt: 'Alt',
        右Alt: 'Alt',
        左Shift: 'Shift',
        右Shift: 'Shift',
        左Win: 'Win',
        Backspace: '⌫',
        CapsLock: 'Caps lock',
        NumLock: 'Num',
        NEnter: 'Enter',
        Delete: 'Del',
        PrintScr: 'PrtSc',
        Space: ' ',
      }[l] ?? (l.length > 1 && l.startsWith('N') ? l.slice(1) : l)
    let b = button(
      board,
      '',
      () => select(k),
      'key' +
        (mini ? ' mini' : wide || short.length > 2 ? ' wide' : '') +
        (disabled || ['F1', 'F2', 'F3'].includes(l) ? ' device' : '') +
        (mapped ? ' changed' : '') +
        (k === sel ? ' focus' : ''),
    )
    b.disabled = disabled
    b.dataset.code = k || ''
    b.style.cssText = 'left:' + x + '%;top:' + y + '%;width:' + w + '%;height:' + h + '%'
    b.title = disabled ? 'Fn 由键盘固件处理' : l + (dest ? ' → ' + label(dest) : '') + '  ·  ' + k
    let span = document.createElement('span')
    span.textContent = short
    b.append(span)
    if (mapped) {
      let t = document.createElement('em'),
        name = label(dest)
      t.textContent = dest.includes(' ')
        ? '组合'
        : {
            PageDown: 'PgDn',
            PageUp: 'PgUp',
            Backspace: 'Bksp',
            CapsLock: 'Caps',
            ScrollLock: 'ScrLk',
            PrintScr: 'PrtSc',
            NumLock: 'Num',
            NEnter: 'N↵',
          }[name] || name
      if (mini) span.remove()
      b.append(t)
    }
  }
  $('sourceLabel').textContent = model + ' · 原键'
  $('source').textContent = names[sel]
  $('target').querySelector('b').textContent = map[sel] ? label(map[sel]) : '选择目标按键'
  $('target').title = map[sel] ? label(map[sel]) : '选择目标按键'
  $('remove').disabled = !map[sel]
  $('quick').replaceChildren()
  for (const name of ['PageUp', 'Home', 'PageDown', 'End', 'Delete', '左Win'])
    button($('quick'), name, () => assign(ids[name]), map[sel] === ids[name] ? 'picked' : '')
  let entries = Object.entries(map)
  $('title').textContent = model + ' 映射'
  $('title').insertAdjacentHTML('beforeend', '<span class="count">' + entries.length + '</span>')
  $('clear').disabled = !entries.length
  $('list').replaceChildren()
  if (!entries.length)
    $('list').innerHTML = '<p class="muted">所有按键保持原样。选择原键和目标按键后，映射会显示在这里。</p>'
  for (let [k, v] of entries) {
    let row = document.createElement('div')
    row.className = 'rule' + (k === sel ? ' sel' : '')
    row.onclick = () => select(k)
    row.innerHTML = '<kbd></kbd>' + arrow + '<span></span>'
    row.firstChild.textContent = names[k]
    row.querySelector('span').textContent = label(v)
    let x = button(
      row,
      '',
      (ev) => {
        ev.stopPropagation()
        selected[model] = k
        assign(null)
      },
      'flat',
    )
    x.innerHTML = icon('M6 6l12 12M6 18 18 6')
    x.title = '删除此映射'
    $('list').append(row)
  }
  update()
}
function update() {
  $('engine').innerHTML =
    '<i class="led ' +
    (status.engine ? 'on' : '') +
    '"></i>' +
    (status.error
      ? '驱动配置错误'
      : status.pending
        ? '等待松开按键'
        : status.engine
          ? '驱动运行中'
          : '驱动未连接')
  for (let id of ['apply', 'try', 'rollback']) $(id).disabled = busy || !status.engine || !!status.seconds
  $('try').lastChild.textContent = status.seconds ? '试用中 ' + status.seconds + ' 秒' : '试用 15 秒'
}
function choices() {
  $('choices').replaceChildren()
  const q = $('search').value.toLowerCase().replaceAll(' ', '')
  for (const [title, keys] of Object.entries(groups)) {
    const filtered = keys.filter((n) => (n + title + ids[n]).toLowerCase().includes(q))
    if (!filtered.length) continue
    const part = document.createElement('div')
    part.innerHTML = '<h3>' + title + '</h3><div class="chips"></div>'
    for (const k of filtered)
      button(part.lastChild, k, () =>
        sourceMode ? chooseSource(ids[k]) : recording ? addChord(ids[k]) : assign(ids[k]),
      )
    $('choices').append(part)
  }
}
function addChord(k) {
  if (!chord.includes(k) && chord.length < 8) chord.push(k)
  showChord()
}
function showChord() {
  $('rec').textContent = chord.map((k) => names[k]).join(' + ')
  $('use').disabled = !chord.length
  $('record').textContent = recording ? '重新录入' : '录入组合键'
  $('hint').textContent = recording
    ? '按下组合键，或依次点击上方按键（最多 8 个）。组合键按一次触发一次。'
    : '也可以直接选择上方的单个按键。'
}
function pick(mode, source = false) {
  sourceMode = source
  $('picker').classList.toggle('source', source)
  $('picker').querySelector('h2').textContent = source
    ? '选择原始按键'
    : '选择目标按键 · ' + names[selected[model]]
  recording = mode
  chord = []
  $('search').value = ''
  choices()
  showChord()
  $('picker').showModal()
  ;(mode ? $('record') : $('search')).focus()
}
$('target').onclick = () => pick(false)
$('combo').onclick = () => pick(true)
$('record').onclick = () => {
  recording = true
  chord = []
  showChord()
}
$('search').oninput = choices
$('use').onclick = () => assign(chord.join(' '))
document.addEventListener('keydown', (ev) => {
  if ($('picker').open && recording && ev.target !== $('search') && ev.code !== 'Escape') {
    ev.preventDefault()
    if (!ev.repeat && physical[ev.code]) addChord(physical[ev.code])
  }
})
$('remove').onclick = () => assign(null)
$('undo').onclick = () => {
  if (historyStack.length) {
    ;({ maps, links, model } = historyStack.pop())
    persist()
  }
}
$('original').onclick = () => {
  original = !original
  render()
}
function ask(title, detail, warning, fn) {
  $('question').textContent = title
  $('summary').textContent = detail
  $('warning').textContent = warning
  $('yes').onclick = () => {
    $('confirm').close()
    fn()
  }
  $('confirm').showModal()
}
$('clear').onclick = () =>
  ask('清空 ' + model + ' 的映射？', '只修改本地草稿，清空后可以撤销。', '', () =>
    configure({ ...maps, [model]: {} }),
  )
$('importer').onclick = () => post('import')
$('exporter').onclick = () => post('export', { maps, links })
function parse(src) {
  let doc = JSON.parse(src),
    out = {},
    seen = new Set()
  if (
    doc.Version !== 2 ||
    doc.Global.Rules.length ||
    doc.Layers.length !== 1 ||
    doc.Layers[0] !== 'Base' ||
    !doc.Keyboards.length ||
    doc.Keyboards.length > 63
  )
    throw Error()
  for (let p of doc.Keyboards) {
    if (!validName(p.Name) || seen.has(p.Name.toLowerCase())) throw Error()
    seen.add(p.Name.toLowerCase())
    out[p.Name] = {}
    for (let r of p.Rules) {
      let keys = r.Output.split('+').map((k) => k.trim().toUpperCase()),
        key = r.Key.toUpperCase()
      if (
        (r.Layer || 'Base') !== 'Base' ||
        r.Mode !== (keys.length === 1 ? 'Remap' : 'Chord') ||
        !Object.hasOwn(names, key) ||
        keys.length > 8 ||
        new Set(keys).size !== keys.length ||
        !keys.every((k) => Object.hasOwn(names, k)) ||
        out[p.Name][key]
      )
        throw Error()
      out[p.Name][key] = keys.join(' ')
    }
  }
  return out
}
function submit(op) {
  let desc = Object.entries(maps)
    .map(
      ([m, rs]) =>
        m +
        '（' +
        (links[m].id.slice(-16) || '未绑定') +
        '）  ' +
        (Object.entries(rs)
          .map(([k, v]) => names[k] + ' → ' + label(v))
          .join('，') || '保持原键'),
    )
    .join('\n\n')
  ask(
    op === 'rollback' ? '回退至上一版系统配置？' : op === 'preview' ? '试用 15 秒？' : '应用全部键盘映射？',
    op === 'rollback' ? '恢复驱动上一次保存的配置。本地草稿保持不变。' : desc,
    op === 'preview'
      ? '授权后立即生效，15 秒后自动恢复。请先松开所有按键。'
      : op === 'save'
        ? '将替换驱动整套配置，包括其他全局规则。会影响登录界面。'
        : '需要 Windows 管理员授权。',
    () => {
      busy = true
      update()
      post(op, { maps, links })
    },
  )
}
$('apply').onclick = () => submit('save')
$('try').onclick = () => submit('preview')
$('rollback').onclick = () => submit('rollback')
let tests = []
chrome.webview.addEventListener('message', ({ data: d }) => {
  switch (d.kind) {
    case 'status': {
      const old = status
      status = d
      if (JSON.stringify(old.devices) !== JSON.stringify(d.devices)) render()
      else update()
      break
    }
    case 'identified': {
      if (!$('device').open) break
      $('identify').textContent = '按键识别'
      const found = [...$('physical').options].find((o) => o.value === d.id)
      if (!found || found.disabled) {
        $('deviceError').textContent = found
          ? '该键盘已绑定，请先解除原绑定。'
          : '设备已变化，请重新打开键盘设置。'
        break
      }
      $('deviceError').textContent = '已识别，请确认设备和布局。'
      $('physical').value = d.id
      chooseId()
      break
    }
    case 'notice':
    case 'error':
      toast(d.text)
      break
    case 'saved':
      $('draft').textContent = '草稿已保存'
      break
    case 'idle':
      busy = false
      update()
      break
    case 'load':
      testing = d.test
      try {
        const local = d.workspace ? JSON.parse(d.workspace) : null
        init(local?.source ?? d.source, local?.links)
      } catch {
        init(null)
        toast('草稿读取失败，当前显示空白配置')
      }
      if (d.test) {
        select(ids.Y)
        assign(ids.PageUp)
        select(ids.G)
        assign(ids.Home)
        select(ids.B)
        assign(ids.PageDown)
        select(ids.Y)
        post('snapshot', { name: 'light' })
      }
      break
    case 'import':
      try {
        const next = parse(d.source),
          binding = {}
        for (const n of Object.keys(next)) binding[n] = links[n] ?? { id: '', layout: infer(n) }
        ask('导入配置？', '将替换全部本地草稿。同名配置保留本机绑定，新配置需手动绑定。', '', () =>
          configure(next, binding, Object.keys(next)[0]),
        )
      } catch {
        toast('仅支持基础层单键和组合键，请检查名称、键码和配置格式')
      }
      break
    case 'continue':
      if (d.name === 'light') {
        tests.push(
          [...$('board').children].every((k) => k.textContent.length > 0),
          $('board').children.length === 78,
          !!match('K380'),
          !!match('K780'),
        )
        $('tabs').lastChild.click()
        $('board').querySelector('[data-code="24"]').click()
        $('quick').children[1].click()
        tests.push(maps.K780['24'] === 'E0:47', maps.K380['15'] === 'E0:49')
        $('undo').click()
        tests.push(!maps.K780['24'])
        $('combo').click()
        addChord('1D')
        addChord('2E')
        $('use').click()
        tests.push(maps.K780['24'] === '1D 2E', $('board').children.length === 96)
        post('snapshot', { name: 'dark' })
      } else {
        $('add').click()
        $('physical').selectedIndex = 3
        chooseId()
        $('bind').click()
        tests.push(links[model].layout === 'list', document.querySelector('.stage').hidden)
        $('newRule').click()
        const tap = (k) =>
          [...$('choices').querySelectorAll('button')].find((b) => b.textContent === k).click()
        tap('A')
        tap('B')
        tests.push(maps[model]['1E'] === '30')
        $('add').click()
        tests.push($('physical').options[3].disabled)
        $('physical').selectedIndex = 4
        chooseId()
        $('bind').click()
        select(ids.A)
        assign(ids.Home)
        tests.push(maps['键盘 1']['1E'] === '30', maps['键盘 2']['1E'] === 'E0:47')
        changeModel('键盘 1')
        post('snapshot', { name: 'list', maps, links })
      }
      break
    case 'roundtrip':
      tests.push(
        JSON.stringify(parse(d.source)) === JSON.stringify(maps),
        !d.source.includes('HID'),
        Object.values(layouts).every((keys) => new Set(keys.map((k) => k.k)).size === keys.length),
      )
      post('finish', { result: JSON.stringify(tests) })
  }
})
post('ready')
