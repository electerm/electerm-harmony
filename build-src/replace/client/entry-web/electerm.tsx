import { mount } from './mount.tsx'
import { installDownloadFromBrowserHook } from '../web-components/native-file-save.ts'
import '../web-components/sftp-touch.js'
import '../web-components/sftp-touch.styl'
import LanguageSelect from '../harmony/language-select.tsx'

installDownloadFromBrowserHook()
mount(app => <LanguageSelect>{app}</LanguageSelect>)
