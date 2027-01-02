// HarmonyOS (ArkWeb) single-window host: the electerm UI runs in one Web
// component pointed at the local backend, so an http(s) link must NEVER open
// a second in-app webview or navigate this one away from the app. When the
// native side injects window.harmonyNative (see
// entry/src/main/ets/pages/Index.ets), hand the url to it and let the OS
// default browser open it. In a plain browser (dev server / non-harmony
// hosts) nothing is injected and the regular window.open path is untouched.
function openExternalInSystem (url: string) {
  if (window.harmonyNative && typeof window.harmonyNative.openExternal === 'function') {
    try {
      window.harmonyNative.openExternal(url)
      return true
    } catch (err) {
      console.warn('harmonyNative.openExternal failed, fallback to window.open', err)
    }
  }
  return false
}

// Every window.open(<web url>) call from the app UI — e.g. <a target="_blank">
// clicks or direct window.open callers like window.openLink — funnels through
// the same OS-browser path on the HarmonyOS host. Other schemes (blob:, …)
// and non-harmony hosts keep the original behaviour.
const _nativeWindowOpen = window.open.bind(window)
// eslint-disable-next-line no-global-assign
window.open = (...args) => {
  const url = typeof args[0] === 'string' ? args[0] : ''
  if (/^(https?|mailto|tel):/i.test(url) && openExternalInSystem(url)) {
    return null
  }
  return _nativeWindowOpen(...args)
}
