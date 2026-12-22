// A swipe scrolls. After the row lifts, release for its menu or slide to
// a destination. WebViews do not reliably produce HTML drag/drop events.
const rowSelector = '.sftp-wrap .sftp-table-content .sftp-item[data-id][data-type]'
const holdMs = 400
const slop = 10
let press

// The renderer registers mounted rows by DOM id. Check the element too:
// paging or refreshing a directory can replace a row during a gesture.
function fileRef (row) {
  const ref = window.filesRef?.get(row.id)
  return ref?.domRef?.current === row ? ref : null
}

function cancel () {
  if (!press) return
  const { row, timer, target, preview } = press
  press = null
  clearTimeout(timer)
  row.classList.remove('sftp-touch-held')
  target?.classList.remove('sftp-touch-target')
  preview?.remove()
  window.removeEventListener('touchmove', move, true)
  window.removeEventListener('touchend', end, true)
}

function start (event) {
  cancel()
  if (event.touches.length !== 1) return
  const row = event.target.closest?.(rowSelector)
  if (!row || event.target.closest('input,textarea,select,button,[contenteditable]')) return
  const { clientX: x, clientY: y, identifier } = event.touches[0]
  const timer = setTimeout(() => {
    const ref = fileRef(row)
    if (!row.isConnected || !ref) return cancel()
    press.held = true
    row.classList.add('sftp-touch-held')
    ref.cancelClickRename()
  }, holdMs)
  press = { row, x, y, identifier, timer }
  // Keep non-passive listeners off the terminal and other touch surfaces.
  window.addEventListener('touchmove', move, { capture: true, passive: false })
  window.addEventListener('touchend', end, { capture: true, passive: false })
}

function moved ({ clientX, clientY }) {
  return Math.hypot(clientX - press.x, clientY - press.y) > slop
}

function destination ({ clientX, clientY }) {
  const row = document.elementFromPoint(clientX, clientY)?.closest(rowSelector)
  if (!row || row.closest('.sftp-wrap') !== press.row.closest('.sftp-wrap')) return
  const dest = fileRef(row)
  if (!dest || dest.file.isEditing) return
  // A same-pane drop moves into a folder. Across panes a file or blank
  // row means the open directory, just like a desktop drop.
  if (row.dataset.type === press.row.dataset.type &&
    (!dest.file.isDirectory || dest.file.isEmpty || press.files.some(f => f.id === dest.file.id))) return
  return row
}

function move (event) {
  if (!press) return
  const touch = event.touches[0]
  if (event.touches.length !== 1 || touch.identifier !== press.identifier || !press.row.isConnected) return cancel()
  if (!press.held) {
    if (moved(touch)) cancel()
    return
  }
  if (!event.cancelable) return cancel()
  event.preventDefault()
  if (!press.preview) {
    if (!moved(touch)) return
    const ref = fileRef(press.row)
    if (!ref || ref.file.isParent || ref.file.isEmpty || ref.file.isEditing) return cancel()
    press.files = ref.isSelected(ref.file.id) ? ref.props.getSelectedFiles() : [ref.file]
    if (!press.files.length) return cancel()
    const preview = document.createElement('div')
    preview.className = 'sftp-touch-preview'
    preview.textContent = ref.file.name + (press.files.length > 1 ? ' +' + (press.files.length - 1) : '')
    document.body.appendChild(preview)
    press.preview = preview
  }
  const { clientX, clientY } = touch
  press.preview.style.transform = `translate(${clientX}px, ${clientY}px) translate(-50%, -150%)`
  const target = destination(touch)
  if (target !== press.target) {
    press.target?.classList.remove('sftp-touch-target')
    target?.classList.add('sftp-touch-target')
    press.target = target
  }
}

function end (event) {
  if (!press) return
  const { row, held, identifier, files, target } = press
  const touch = event.changedTouches[0]
  if (!held || event.touches.length || touch?.identifier !== identifier || !row.isConnected) return cancel()
  // Suppress the compatibility click that would immediately close the menu.
  event.preventDefault()
  const drop = target && target === destination(touch) && fileRef(target)
  const menu = !files && !moved(touch)
  cancel()
  if (drop) {
    // Reuse the renderer's normal move/upload/download and conflict handling.
    drop.onDropFile(files, drop.file, false)
  } else if (menu) {
    row.dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: touch.clientX,
      clientY: touch.clientY
    }))
  }
}

function preventNative (event) {
  if (press && press.row.contains(event.target)) {
    event.preventDefault()
    event.stopPropagation()
  }
}

window.addEventListener('touchstart', start, { capture: true, passive: true })
window.addEventListener('touchcancel', cancel, true)
window.addEventListener('contextmenu', preventNative, true)
window.addEventListener('dragstart', preventNative, true)
window.addEventListener('scroll', event => {
  if (press && event.target.contains?.(press.row)) cancel()
}, true)
window.addEventListener('blur', cancel)
window.addEventListener('pagehide', cancel)
