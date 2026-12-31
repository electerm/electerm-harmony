// Match the .env used by the web build when selecting a local renderer.
import 'dotenv/config'
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

// The native and web builds have separate Vite configs. Apply Electerm Web's
// viewer hooks once when installing the shared renderer, before either build.
// Apply hooks to a copy, never to the source renderer.
const changes = [
  ['bookmark-form/config/electerm-remote.js', ['desktopOnly: true', 'desktopOnly: false']],
  // An external invitation is invisible to the synchronous in-app cache.
  // The menu's Paste action reads the clipboard only when the user clicks.
  ['common/input-context-menu.jsx', [
    'disabled: !hasClipboard || isReadOnly',
    "disabled: isReadOnly || !(hasClipboard || (element.closest('.quick-connect-input') && navigator.clipboard?.readText))"
  ]],
  // The WebRTC data channel bypasses the app's authenticated sockets.
  ['electerm-remote/peer.js', [
    'channel.send(JSON.stringify(message))',
    "channel.send(JSON.stringify(message))\n    if (message.type !== 'release') window.api.remoteViewerActivity(id)"
  ]],
  ['session/session.jsx', [
    `if (type === terminalRemoteType && window.et.isWebApp) {
        return <div className='pd2' role='alert'>{e('openBookmarkInDesktop')}</div>`,
    `if (type === terminalRemoteType && window.api.remoteViewerError()) {
        return <div className='pd2' role='alert'>{window.api.remoteViewerError()}</div>`
  ]],
  // The keyboard belongs to the browser computer, not the Node server.
  ['electerm-remote/viewer-input.js', ["import { isMac } from '../../common/platform.js'", "import { isMacJs as isMac } from '../../common/platform.js'"]],
  ['vnc/vnc-session.jsx', ["from './clipboard-sync.js'", "from '../../../web-components/vnc-clipboard.js'"]]
]

function prepareViewer (sourceDir, target) {
  for (const [file, [anchor, replacement]] of changes) {
    const source = readFileSync(`${sourceDir}/components/${file}`, 'utf8')
    if (source.split(anchor).length !== 2) throw new Error(`Electerm Web hook did not match ${file}`)
    writeFileSync(`${target}/components/${file}`, source.replace(anchor, replacement))
  }
}

prepareViewer('node_modules/@electerm/electerm-react/client', 'src/client/electerm-react')

const local = process.env.ELECTERM_CLIENT_DIR
if (local) {
  // Keep local web builds separate from the pinned client used by CI and dev.
  const sourceDir = resolve(local)
  const target = resolve('src/client/electerm-react-local')
  if (sourceDir === target) throw new Error('ELECTERM_CLIENT_DIR must point to the Electerm source tree')
  rmSync(target, { recursive: true, force: true })
  cpSync(sourceDir, target, { recursive: true })
  prepareViewer(sourceDir, target)
}
