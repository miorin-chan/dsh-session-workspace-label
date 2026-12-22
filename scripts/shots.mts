import { byLabel, bySel, byText, click, completeSession, fixtureText, moveAway, newSessionButton, renameSession, sessionRow, workspaceName, type Pilot } from '@miorin/dsh-plugin-shots'

const list = bySel('[data-sidebar-list-area]')

export default {
  locales: ['zh', 'en'],
  scenes: [{
    id: 'main',
    async capture(page, { locale, pick }) {
      const text = fixtureText(locale)
      const earlier = pick('核对暗色主题', 'Check the dark theme')
      if (!await page.eval(`Boolean(${sessionRow(earlier)})`)) {
        await completeSession(page, pick('请核对暗色主题的截图。', 'Please check the dark theme screenshots.'), locale)
        await renameSession(page, earlier, locale)
        await click(page, newSessionButton(locale))
        await page.waitFor(`(${sessionRow(text.newSession)})?.getAttribute('aria-selected') === 'true'`)
        await completeSession(page, undefined, locale)
        await click(page, byLabel(pick('视图选项', 'View options')))
        await click(page, byText(pick('单列表', 'In one list'), '[role^="menuitem"]'))
      }
      await moveAway(page)
      const witness = await page.waitFor(`(() => {
        const rows = [${sessionRow(text.title)}, ${sessionRow(earlier)}].map(row =>
          row && { title: row.children[1].textContent, workspace: row.querySelector('[data-dsh-session-workspace="subtitle"]')?.innerText.trim() })
        return !document.querySelector('[role="menu"]') && rows.every(row => row?.workspace === ${JSON.stringify(workspaceName(locale))}) && rows
      })()`)
      return { finder: list, frame: [sessionRow(text.title), sessionRow(earlier)], padding: 10, witness }
    },
  }],
} satisfies Pilot
