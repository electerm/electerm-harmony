import { useEffect, useState } from 'react'
import { GlobalOutlined } from '@ant-design/icons'
import langs from '@electerm/electerm-locales/locale-index.json'
import { dismissLoading } from '../electerm-react/common/dismiss-loading.js'
import './language-select.styl'

const STORAGE_KEY = 'locale'

export default function LanguageSelect ({ children }: React.PropsWithChildren) {
  const [selected, setSelected] = useState(() => !!window.localStorage.getItem(STORAGE_KEY))
  const [pending, setPending] = useState('')

  useEffect(() => {
    if (!selected) dismissLoading()
  }, [selected])

  const choose = async (langId: string) => {
    if (pending) return
    setPending(langId)
    try {
      await window.pre.runGlobalAsync('saveUserConfig', { language: langId })
      window.localStorage.setItem(STORAGE_KEY, langId)
    } catch (err) {
      console.error('[language-select] saveUserConfig failed', err)
    }
    // Main hasn't mounted yet. It will fetch the just-saved config and
    // dictionary on first mount, reusing the worker and open socket.
    setSelected(true)
  }

  if (selected) return children

  return (
    <div className='language-select-wrap'>
      <div className='language-select-card'>
        <GlobalOutlined className='language-select-icon' />
        <div className='language-select-title'>Select language / 选择语言</div>
        <div className='language-select-list' aria-busy={!!pending}>
          {langs.map(lang => (
            <button
              key={lang.id}
              type='button'
              className='language-select-item'
              disabled={!!pending}
              aria-pressed={pending === lang.id}
              onClick={() => choose(lang.id)}
            >
              {lang.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
