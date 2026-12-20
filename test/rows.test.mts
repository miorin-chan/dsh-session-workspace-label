import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

let registration
globalThis.window = { __ModuleLoader__: { load(entry) { registration = entry } } }
await import('../client.js')
delete globalThis.window
const require = createRequire(import.meta.url)
const plugin = registration.factory(id => {
  assert.equal(id, 'react/jsx-runtime')
  return require(id)
})

const overlay = 'shell.overlay'
const trailing = 'sidebar.session.row.trailing'
const hover = 'sidebar.session.row.hover'
const factory = 'dsh-session-workspace-label.flat-workspace'

function mount(t, persist = 'dsh.workspace.view.v5') {
  assert.equal(registration.id, '@miorin/dsh-session-workspace-label')
  assert.deepEqual(plugin.inject, ['slots'])

  const cleanups = []
  const active = new Map()
  const components = new Map()
  const store = { spec: { persist }, create() { assert.fail('the renderer owns store creation') } }
  const injectedSlots = []
  const ctx = {
    slots: {
      entries(name) {
        assert.equal(name, 'sidebar.workspaces')
        return [{}, { store, children: { [trailing]: { kind: 'list' }, [hover]: { kind: 'list' } } }]
      },
      registerFactory(options, component) {
        cleanups.push(this.register(options, component))
      },
      inject(name, setup) {
        injectedSlots.push(name)
        cleanups.push(setup())
      },
      register(options, component) {
        assert.equal(typeof component, 'function')
        assert.equal(active.has(options.name), false)
        active.set(options.name, options)
        components.set(options.name, component)
        return () => {
          components.delete(options.name)
          active.delete(options.name)
        }
      },
    },
  }

  function dispose() {
    for (const cleanup of cleanups.splice(0).reverse()) cleanup()
  }
  t.after(dispose)
  plugin.apply(ctx)
  return { active, components, injectedSlots, store, dispose }
}

test('one member owns the row styles, both slots and the optional factory for their entire lifetime', t => {
  const { active, components, injectedSlots, store, dispose } = mount(t)
  assert.deepEqual(injectedSlots, [overlay, trailing, hover])
  assert.equal(active.get(overlay).id, 'dsh-session-workspace-label')
  assert.deepEqual(active.get(factory), { name: factory, scope: 'root', inline: true, locale: 'workspace' })
  for (const name of [trailing, hover]) {
    assert.equal(active.get(name).store, store)
    assert.equal(active.get(name).id, factory)
    assert.equal(active.get(name).locale, 'workspace')
  }
  dispose()
  assert.equal(active.size, 0)
  assert.equal(components.size, 0)
})

test('unrecognized native stores leave the rows alone while the optional factory stays available', t => {
  const { active } = mount(t, 'other.view')
  assert.ok(active.has(factory))
  assert.ok(!active.has(trailing) && !active.has(hover))
})

test('flat rows show their own workspace and follow membership, name, locale and grouping changes', t => {
  const { components } = mount(t)
  const labels = { 'workspace.defaultName': '默认工作区', 'group.ungrouped': '未分组', 'field.workspaceName': '工作区名称' }
  let scans = 0
  let snapshot = { phase: 'pending', items: [] }
  const render = (slot, sessionId, groupBy = 'flat', surface = 'trailing') => renderToStaticMarkup(createElement(components.get(slot), {
    sessionId, surface, t: key => labels[key], useStore: select => select({ groupBy }), useWorkspaces: select => select(snapshot),
  }))
  assert.equal(render(trailing, 'one'), '')
  snapshot = { phase: 'ready', items: [
    { title: 'default-workspace', get sessionIds() { scans++; return ['one'] } },
    { title: '  模型评估 <A> & 项目组  ', sessionIds: ['two', 'one'] },
    { title: ' ', path: 'C:\\projects\\Design\\', sessionIds: ['three'] },
    { title: '', path: '/users/test/Sketches/', sessionIds: ['four'] },
  ] }
  for (const group of ['workspace', 'workspace-tree']) {
    assert.equal(render(trailing, 'one', group), '')
    assert.equal(render(hover, 'one', group), '')
  }
  assert.equal(scans, 0)
  assert.match(render(trailing, 'one'), /默认工作区/)
  labels['workspace.defaultName'] = 'Default workspace'
  assert.match(render(trailing, 'one'), /Default workspace/)
  const subtitle = render(trailing, 'two')
  const card = render(hover, 'two')
  assert.match(subtitle, /data-dsh-session-workspace="subtitle"/)
  assert.match(subtitle, /order:-1;flex:1 1 0;pointer-events:none/)
  assert.match(subtitle, /text-overflow:ellipsis.*white-space:nowrap.*模型评估 &lt;A&gt; &amp; 项目组/)
  assert.doesNotMatch(subtitle, /background-color|max-inline-size|tabindex|<span hidden/)
  assert.match(card, /overflow-wrap:anywhere.*工作区名称.*模型评估 &lt;A&gt; &amp; 项目组/)
  assert.doesNotMatch(card, /data-dsh-session-workspace="subtitle"/)
  assert.equal(render(factory, 'two'), subtitle)
  assert.equal(render(factory, 'two', 'flat', 'hover'), card)
  assert.match(render(trailing, 'three'), />Design</)
  assert.match(render(trailing, 'four'), />Sketches</)
  assert.match(render(trailing, 'orphan'), /未分组/)
  assert.equal(scans, 1)
  snapshot = { phase: 'ready', items: [{ title: '新项目', sessionIds: ['two', 'orphan'] }] }
  assert.match(render(trailing, 'one'), /未分组/)
  assert.match(render(trailing, 'two'), /新项目/)
  assert.match(render(hover, 'orphan'), /新项目/)
})

test('long workspace names stay intact in both browsers, including the hover card', t => {
  const { components } = mount(t)
  const title = '研究计划 · ' + 'section-'.repeat(40) + '尾部标记'
  const items = [{ title, sessionIds: ['long'] }]
  const props = {
    sessionId: 'long',
    t: key => key,
    useStore: select => select({ groupBy: 'flat' }),
    useWorkspaces: select => select({ phase: 'ready', items }),
  }
  for (const [slot, surface] of [[trailing, 'trailing'], [hover, 'hover']]) {
    const native = renderToStaticMarkup(createElement(components.get(slot), props))
    const watched = renderToStaticMarkup(createElement(components.get(factory), { ...props, surface }))
    assert.equal(watched, native)
    assert.ok(native.includes(`<bdi>${title}</bdi>`))
    assert.match(native, surface === 'hover' ? /overflow-wrap:anywhere/ : /text-overflow:ellipsis/)
  }
})

test('only rows with a subtitle keep the title full-width and swap trailing details for actions on the second line', t => {
  const { components } = mount(t)
  const style = renderToStaticMarkup(createElement(components.get(overlay)))
  assert.match(style, /\[role="treeitem"\]:has\(> span:nth-child\(3\) \[data-dsh-session-workspace="subtitle"\]\)/)
  assert.match(style, /height: 46px;/)
  assert.match(style, /grid-template-columns: 16px minmax\(0, 1fr\) auto;/)
  assert.match(style, /grid-template-rows: 20px 20px;/)
  assert.match(style, /> :nth-child\(2\) \{\s*grid-column: 2 \/ -1;\s*margin-inline-end: 0;/)
  assert.match(style, /> span:nth-child\(3\) \{\s*display: flex;\s*grid-area: 2 \/ 2;/)
  assert.doesNotMatch(style, /2 \/ 2 \/ 3 \/ -1|grid-area: 1 \/ 3/)
  assert.match(style, /\+ span \{\s*grid-area: 2 \/ 3;\s*margin-inline-start: 12px;/)
  assert.match(style, /@media \(hover: hover\)/)
  for (const state of [':hover', '.menuOpen', '[class*="_menuOpen"]', '[aria-expanded="true"]', 'html[data-input-modality="keyboard"]', ':focus-within']) {
    assert.ok(style.includes(state), `missing active state selector: ${state}`)
  }
  assert.ok(style.includes('> span:nth-child(3) > :not(:has([data-dsh-session-workspace="subtitle"]), [data-dsh-session-workspace="subtitle"])'))
  assert.ok(style.includes('> span:nth-child(3) > [data-slot] > [data-slot-item] > :not([data-dsh-session-workspace="subtitle"])'))
  assert.match(style, /display: none;/)
})
