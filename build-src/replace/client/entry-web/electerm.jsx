import { createRoot } from 'react-dom/client'
import '../../../node_modules/antd/dist/reset.css'
import '@fontsource/maple-mono/index.css'
import LanguageSelect from '../harmony/language-select.jsx'
import Main from '../web-components/web-main'
import message from '../electerm-react/components/common/message.jsx'
import { startupPalette } from '../web-components/startup-theme.js'
import { installDownloadFromBrowserHook } from '../web-components/native-file-save.js'
import '../web-components/sftp-touch.js'

// The renderer reads window.pre at import time. Bind the toast here so
// the bridge can load first without pulling in shared React components.
window.et.showErrorMessage = text => message.error(text)
// The file saver uses React to show messages. Keep it with the renderer,
// so the separately built basic.js doesn't ship a second copy of React.
installDownloadFromBrowserHook()

// Keep just the last palette in this tab for the next pre-authentication paint.
window.addEventListener('pagehide', () => {
  try {
    if (!window.store?.configLoaded) return
    const palette = startupPalette(window.store.getUiThemeConfig())
    window.sessionStorage.setItem('electermWebTheme:' + (window.et.basePath || ''), JSON.stringify(palette))
  } catch { /* Browser storage can be disabled. */ }
})

const rootElement = document.getElementById('container')
const root = createRoot(rootElement)

root.render(
  <LanguageSelect>
    <Main />
  </LanguageSelect>
)
