import 'dotenv/config'
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { isMobileClient } from '@electerm/electerm-react/client/common/mobile-client.js'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { installWindowChromeSync } from '../src/client/web-components/window-chrome.ts'

const client = process.env.ELECTERM_CLIENT_DIR || 'node_modules/@electerm/electerm-react/client'
const sftpModule = file => pathToFileURL(resolve(client, 'components/sftp', file)).href
const { dropRoute } = await import(sftpModule('drop-route.js'))
const events = new Map()
const frames = new Map()
const calls = []
let installDownloads
const bridge = {
  setTimeout,
  clearTimeout,
  et: {},
  api: { runGlobalAsync: async (...args) => calls.push(args) },
  open () {},
  screen: { width: 393, height: 852 },
  addEventListener: (name, listener) => events.set(name, listener),
  removeEventListener: name => events.delete(name),
  requestAnimationFrame (cb) {
    const id = frames.size
    frames.set(id, cb)
    return id
  },
  cancelAnimationFrame: id => frames.delete(id)
}

before(async () => {
  globalThis.window = bridge
  // Exercise the staged mobile preload, stubbing renderer-only imports.
  const hook = registerHooks({
    resolve (id, context, next) {
      if (id === '../common/runtime-constants.js') return next('data:text/javascript,export const packInfo = {}, extIconPath = ""', context)
      if (id === '../common/fs-functions.js') return next('data:text/javascript,export default []', context)
      if (id === './path.ts') return next('node:path', context)
      if (id === '../electerm-react/components/common/message.jsx') {
        return next('data:text/javascript,export default { success(text) { window.toast = text } }', context)
      }
      if (id.startsWith('../electerm-react/components/sftp/')) return next(sftpModule(id.split('/').pop()), context)
      // The title component uses JSX. Keep the actual transfer and routing logic.
      if (id === '../../common/create-title') return next('data:text/javascript,export default tab => tab.title', context)
      return next(id, context)
    }
  })
  try {
    const { buildViewData } = await import('../src/app/lib/view-data.js')
    bridge.et = buildViewData()._global
    await import('../src/client/web-components/web-pre.ts')
    await import('../src/client/web-components/sftp-touch.js')
    const saver = await import('../src/client/web-components/native-file-save.ts')
    installDownloads = saver.installDownloadFromBrowserHook
  } finally {
    hook.deregister()
  }
})

after(() => {
  delete globalThis.window
  delete globalThis.getComputedStyle
  delete globalThis.MutationObserver
  delete globalThis.document
})

test('the app shell leaves input detection to the renderer', t => {
  bridge.store = { isMobile: false, isTouchDevice: false }
  t.after(() => {
    delete bridge.store
    delete bridge.matchMedia
  })
  assert.equal(bridge.et.isTouchDevice, undefined)
  bridge.matchMedia = () => ({ matches: false })
  assert.equal(isMobileClient(), false)
  bridge.matchMedia = query => ({ matches: query === '(pointer: coarse)' })
  assert.equal(isMobileClient(), true)
  assert.equal(bridge.store.isTouchDevice, false)
})

test('keyboard resizes and rotation need no backend calls', async () => {
  const run = bridge.pre.runGlobalAsync
  assert.deepEqual(await run('getScreenSize'), { width: 393, height: 852 })
  bridge.screen = { width: 852, height: 393 }
  assert.deepEqual(await run('getScreenSize'), bridge.screen)
  assert.equal(await run('setWindowSize', { height: 200 }), 1)
  assert.deepEqual(calls, [])
  await run('saveUserConfig', { language: 'zh_cn' })
  assert.deepEqual(calls, [['saveUserConfig', { language: 'zh_cn' }]])
})

test('keyboard offsets skip style recalculation while theme changes repaint the bars', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const observers = new Map()
  const colors = { '--main-dark': '#222', '--text': '#ddd' }
  const style = { getPropertyValue: name => colors[name] }
  const root = { style }
  const theme = {}
  const paints = []
  let reads = 0
  globalThis.document = { documentElement: root, getElementById: () => theme }
  bridge.harmonyNative = { setWindowChrome: (...args) => paints.push(args) }
  globalThis.getComputedStyle = () => {
    reads++
    return style
  }
  globalThis.MutationObserver = class {
    constructor (callback) { this.callback = callback }
    observe (element) { observers.set(element, this.callback) }
  }
  installWindowChromeSync()
  assert.equal(reads, 1)
  colors['--shortcut-bar-kb-offset'] = '40px'
  observers.get(root)([{ attributeName: 'style' }])
  t.mock.timers.tick(1)
  assert.equal(reads, 1)
  colors['--main-dark'] = '#333'
  observers.get(root)([{ attributeName: 'style' }])
  t.mock.timers.tick(1)
  assert.deepEqual(paints.at(-1), ['#ff333333', '#ffdddddd'])
  colors['--text'] = '#ccc'
  observers.get(theme)()
  t.mock.timers.tick(1)
  assert.deepEqual(paints.at(-1), ['#ff333333', '#ffcccccc'])
})

test('SFTP drags paint the latest move per frame and release safely between frames', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const drops = []
  const preview = { style: {}, remove () {} }
  const tab = { id: 'ssh-1', type: 'ssh', host: 'server', title: 'first session' }
  bridge.filesRef = new Map()
  function row (id) {
    const element = {
      id,
      isConnected: true,
      classList: { add () {}, remove () {} },
      dataset: { type: 'remote' },
      closest: selector => selector.includes('[data-id]') ? element : null
    }
    bridge.filesRef.set(id, {
      domRef: { current: element },
      props: { tab },
      file: { id, name: id, type: 'remote', isDirectory: true },
      isSelected: () => false,
      cancelClickRename () {},
      onDropFile: files => drops.push({ files, id })
    })
    return element
  }
  const source = row('source')
  const a = row('a')
  const b = row('b')
  let firstFolder = a
  globalThis.document = {
    body: { appendChild () {} },
    createElement: () => preview,
    elementFromPoint: x => x < 50 ? firstFolder : b
  }
  function touch (name, x) {
    const point = { clientX: x, clientY: 0, identifier: 1 }
    events.get(name)({
      target: source,
      cancelable: true,
      preventDefault () {},
      touches: name === 'touchend' ? [] : [point],
      changedTouches: [point]
    })
  }
  touch('touchstart', 0)
  t.mock.timers.tick(400)
  touch('touchmove', 20)
  touch('touchmove', 30)
  assert.equal(frames.size, 1)
  assert.equal(preview.style.transform, undefined)
  frames.get(0)()
  frames.clear()
  assert.match(preview.style.transform, /30px/)
  touch('touchmove', 70)
  touch('touchend', 70)
  assert.equal(drops.length, 1)
  assert.equal(drops[0].id, 'b')
  const { files } = drops[0]
  assert.deepEqual(files[0], {
    ...bridge.filesRef.get('source').file,
    host: tab.host,
    tabType: tab.type,
    tabId: tab.id,
    title: tab.title
  })
  assert.deepEqual(dropRoute(files, 'remote', tab, [tab]), { tab })
  assert.deepEqual(dropRoute(files, 'local', tab, [tab]), { tab })
  const other = { ...tab, id: 'ssh-2' }
  assert.equal(dropRoute(files, 'remote', other, [other]), null)
  assert.equal(frames.size, 0)

  touch('touchstart', 0)
  t.mock.timers.tick(400)
  touch('touchmove', 20)
  touch('touchend', 70)
  assert.equal(drops.length, 1)
  assert.equal(frames.size, 0)

  // A refreshed pane can put another folder under the same coordinates.
  // Neither a pending frame nor one painted after the refresh may retarget it.
  for (const paint of [false, true]) {
    firstFolder = a
    touch('touchstart', 0)
    t.mock.timers.tick(400)
    touch('touchmove', 20)
    firstFolder = b
    if (paint) {
      frames.get(0)()
      frames.clear()
    }
    touch('touchend', 20)
    assert.equal(drops.length, 1)
    assert.equal(frames.size, 0)
  }
  // The virtual blank row is reused between sibling directories.
  const blank = row('blank')
  blank.dataset.type = 'local'
  const pane = bridge.filesRef.get('blank')
  Object.assign(pane.file, { type: 'local', name: '', isEmpty: true })
  pane.props.localPath = '/a/one'
  firstFolder = blank
  touch('touchstart', 0)
  t.mock.timers.tick(400)
  touch('touchmove', 20)
  pane.props.localPath = '/a/two'
  touch('touchend', 20)
  assert.equal(drops.length, 1)
  firstFolder = a

  const ref = bridge.filesRef.get('source')
  ref.isSelected = () => true
  ref.props.getSelectedFiles = () => [ref.file, bridge.filesRef.get('a').file]
  touch('touchstart', 0)
  t.mock.timers.tick(400)
  touch('touchmove', 70)
  touch('touchend', 70)
  assert.deepEqual(drops[1].files.map(file => file.id), ['source', 'a'])
  assert.deepEqual(dropRoute(drops[1].files, 'remote', tab, [tab]), { tab })
  assert.equal(ref.file.tabId, undefined)

  firstFolder = blank
  touch('touchstart', 0)
  t.mock.timers.tick(400)
  touch('touchmove', 20)
  touch('touchend', 20)
  assert.equal(drops[2].id, 'blank')
})

test('ArkWeb streams downloads and saves UTF-8 text through harmonyNative', async () => {
  bridge.location = { href: 'http://127.0.0.1:5577/' }
  bridge.harmonyNative = {
    getVersion: () => '1',
    saveUrl (url, name, id) {
      assert.equal(url, 'http://127.0.0.1:5577/api/download?path=%2Ffile.txt')
      bridge.__etNativeSaveResult(id, true, JSON.stringify({ location: 'saved/' + name }))
    },
    saveBase64 (name, data, type, id) {
      assert.equal(type, 'text/plain')
      assert.equal(Buffer.from(data, 'base64').toString(), '你好')
      bridge.__etNativeSaveResult(id, true, JSON.stringify({ location: 'saved/' + name }))
    }
  }
  installDownloads()
  assert.equal(await bridge.et.downloadFromBrowser('/file.txt'), 'saved/file.txt')
  assert.match(bridge.toast, /file\.txt/)
  assert.equal(await bridge.et.saveTextNative('hello.txt', '你好'), 'saved/hello.txt')
})
