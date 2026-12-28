import { useEffect } from 'react'
import { GlobalOutlined } from '@ant-design/icons'
import langs from '@electerm/electerm-locales/locale-index.json'
import { dismissLoading } from '../electerm-react/common/dismiss-loading.js'
import './language-select.styl'

const STORAGE_KEY = 'locale'

export default function LanguageSelect ({ children }) {
  const selected = !!window.localStorage.getItem(STORAGE_KEY)

  useEffect(() => {
    if (!selected) dismissLoading()
  }, [selected])

  const choose = async langId => {
    window.localStorage.setItem(STORAGE_KEY, langId)
    try {
      await window.pre.runGlobalAsync('saveUserConfig', { language: langId })
    } catch (err) {
      console.error('[language-select] saveUserConfig failed', err)
    }
    window.location.reload()
  }

  if (selected) return children

  return (
    <div className='language-select-wrap'>
      <div className='language-select-card'>
        <GlobalOutlined className='language-select-icon' />
        <div className='language-select-title'>Select language / 选择语言</div>
        <div className='language-select-list'>
          {langs.map(lang => (
            <button
              key={lang.id}
              type='button'
              className='language-select-item'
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
