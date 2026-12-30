import type { Context } from '@deepseek-ai/cordis'
import type { WorkspaceSnapshot, WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type { WorkspaceBrowserProps } from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { CSSProperties } from 'react'

// @deepseek-ai/dsh-client-ui-workspace 0.3.0-rc.4, src/client/stores.ts, createWorkspaceViewStore.
const WORKSPACE_VIEW_KEY = 'dsh.workspace.view.v5'
const FACTORY = 'dsh-session-workspace-label.flat-workspace'
const TRAILING = 'sidebar.session.row.trailing'
const HOVER = 'sidebar.session.row.hover'
type RowInput = { sessionId: SessionId; surface: 'trailing' | 'hover' }
type LabelProps = RowInput & Pick<WorkspaceBrowserProps, 'useWorkspaces' | 't'>
type NativeRowProps = Omit<LabelProps, 'surface'> & Pick<WorkspaceBrowserProps, 'useStore'>

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface SlotFactoryMap {
    [FACTORY]: { scope: 'root'; props: RowInput; locale: 'workspace' }
  }
}

// @deepseek-ai/dsh-client-ui-workspace 0.3.0-rc.4, src/client/rows/Rows.tsx
// (SessionNodeItem) renders status, title, resting strip, then actions. Only
// use two lines when our slot is inside that strip. Its contents share a flex row.
const SUBTITLE = '[data-dsh-session-workspace="subtitle"]'
const DETAILS = 'span:nth-child(3)'
const ROW_FLAG = 'data-dsh-session-workspace-row'
// Once an element was tested against `:nth-child()`, adding or removing a sibling restyles it with everything inside.
// `[role="treeitem"]` alone does not keep that test out of the rest of the list, where one moved row then restyled
// all the others, so the subtitle flags its row. Repeating the flag keeps these rules ahead of the native focus styles.
const ROW = `[role="treeitem"]${`[${ROW_FLAG}]`.repeat(3)}`
// A `:has()` left of a combinator makes any change under it restyle every element the rule could reach.
// The active states therefore end at the row, which passes them down as one inherited property.
const ACTIVE_ROW = `:is(${ROW}:hover, ${ROW}.menuOpen, ${ROW}[class*="_menuOpen"], ${ROW}:has(> ${DETAILS} + span [aria-expanded="true"]), html[data-input-modality="keyboard"] ${ROW}:focus-within)`
const WORKSPACE_ROW_STYLE = `
  ${ROW} {
    display: grid;
    grid-template-columns: 16px minmax(0, 1fr) auto;
    grid-template-rows: 20px 20px;
    align-content: center;
    height: 46px;
  }
  ${ROW} > :nth-child(2) {
    grid-column: 2 / -1;
    margin-inline-end: 0;
  }
  /* Keep the workspace subtitle visible on hover, keyboard focus and open menus. */
  ${ROW} > ${DETAILS} {
    display: flex;
    grid-area: 2 / 2;
    margin-inline-start: var(--dsh-sidebar-label-gap);
    min-inline-size: 0;
  }
  ${ROW} > ${DETAILS} + span {
    grid-area: 2 / 3;
    margin-inline-start: 12px;
  }
  @media (hover: hover) {
    ${ACTIVE_ROW} { --dsh-session-workspace-active: 1; }
    @container style(--dsh-session-workspace-active: 1) {
      ${ROW} > ${DETAILS} > :not(:has(${SUBTITLE}), ${SUBTITLE}),
      ${ROW} > ${DETAILS} > [data-slot] > [data-slot-item] > :not(${SUBTITLE}) {
        display: none;
      }
    }
  }
`
// Match the secondary text of the native search results (Rows.module.css, searchResultMeta).
const subtitleStyle: CSSProperties = {
  order: -1, flex: '1 1 0', pointerEvents: 'none',
  minInlineSize: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
  fontSize: 12, lineHeight: '17px', color: 'var(--dsw-alias-label-tertiary)',
}
const hoverStyle: CSSProperties = {
  fontSize: 12, lineHeight: '16px', color: 'var(--dsw-alias-hovercard-label-secondary)', overflowWrap: 'anywhere',
}

function flagRow(subtitle: HTMLSpanElement) {
  const row = subtitle.closest(`[role="treeitem"] > ${DETAILS}`)?.parentElement
  row?.setAttribute(ROW_FLAG, '')
  return () => { row?.removeAttribute(ROW_FLAG) }
}

// Index each immutable catalogue once, including when both row surfaces are visible.
function createLookup() {
  const cache = new WeakMap<WorkspaceSnapshot['items'], Map<SessionId, WorkspaceView>>()
  return ({ phase, items }: WorkspaceSnapshot, id: SessionId) => {
    if (phase !== 'ready') return undefined
    let bySession = cache.get(items)
    if (!bySession) {
      bySession = new Map()
      for (const item of items) {
        for (const member of item.sessionIds) {
          if (!bySession.has(member)) bySession.set(member, item)
        }
      }
      cache.set(items, bySession)
    }
    return bySession.get(id) ?? null
  }
}

export const inject = ['slots'] satisfies (keyof Context)[]
type PluginContext = Pick<Context, (typeof inject)[number]>

export function apply(ctx: PluginContext) {
  const { slots } = ctx
  const lookup = createLookup()
  function WorkspaceLabel({ sessionId, surface, useWorkspaces, t }: LabelProps) {
    const workspace = useWorkspaces(snapshot => lookup(snapshot, sessionId))
    if (workspace === undefined) return null
    // Match dsh-api-workspace-controller 0.3.0-rc.4, src/default-workspace.ts, workspaceDisplayTitle.
    const title = workspace?.title.trim()
    const name = workspace === null ? t('group.ungrouped')
      : title === 'default-workspace' ? t('workspace.defaultName')
      : title || workspace.path.split(/[/\\]/).filter(Boolean).at(-1)
    if (!name) return null
    return surface === 'hover'
      ? <span data-dsh-session-workspace="hover" style={hoverStyle}>{t('field.workspaceName')} · <bdi>{name}</bdi></span>
      : <span ref={flagRow} data-dsh-session-workspace="subtitle" style={subtitleStyle}><bdi>{name}</bdi></span>
  }

  // Mount one scoped stylesheet per shell, shared by both browsers and removed on unload.
  slots.inject('shell.overlay', () => slots.register({
    name: 'shell.overlay', id: 'dsh-session-workspace-label',
  }, function WorkspaceRowStyle() {
    return <style>{WORKSPACE_ROW_STYLE}</style>
  }))

  // The Watched browser owns its flat rows and can request this same component directly.
  slots.registerFactory({ name: FACTORY, scope: 'root', inline: true, locale: 'workspace' }, WorkspaceLabel)
  for (const name of [TRAILING, HOVER] as const) {
    slots.inject(name, () => {
      // ui-workspace 0.3.0-rc.4 registers one root view store on the declaring browser.
      // Share its handle so grouping changes take effect even when storage is unavailable.
      const browser = slots.entries('sidebar.workspaces').find(entry => entry.children?.[name])
      const store = browser?.store
      if (!store || typeof store !== 'object' || store.spec?.persist !== WORKSPACE_VIEW_KEY
        || typeof store.create !== 'function') return () => {}
      return slots.register({ name, id: FACTORY, locale: 'workspace', store }, function RowWorkspace(props: NativeRowProps) {
        const { sessionId, useStore, useWorkspaces, t } = props
        const flat = useStore(view => view.groupBy === 'flat')
        return flat ? <WorkspaceLabel sessionId={sessionId} surface={name === TRAILING ? 'trailing' : 'hover'}
          useWorkspaces={useWorkspaces} t={t} /> : null
      })
    })
  }
}
