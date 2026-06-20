// State elements
const states = {
  loading: document.getElementById('state-loading'),
  auth: document.getElementById('state-auth'),
  main: document.getElementById('state-main'),
  success: document.getElementById('state-success'),
  settings: document.getElementById('state-settings'),
}

function showState(name) {
  Object.entries(states).forEach(([key, el]) => {
    el.classList.toggle('hidden', key !== name)
  })
}

// Type selector
let selectedType = 'link'
document.querySelectorAll('.type-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'))
    btn.classList.add('active')
    selectedType = btn.dataset.type
  })
})

// Elements
const inputTitle = document.getElementById('input-title')
const inputNote = document.getElementById('input-note')
const selectBoard = document.getElementById('select-board')
const btnSave = document.getElementById('btn-save')
const previewWrap = document.getElementById('preview-image-wrap')
const previewImg = document.getElementById('preview-image')
const successTitle = document.getElementById('success-title')
const inputHost = document.getElementById('input-host')

let currentTab = null

// Init
async function init() {
  showState('loading')

  // Get current tab info
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  currentTab = tab

  // Load boards — this also checks auth
  const response = await browser.runtime.sendMessage({ type: 'GET_BOARDS' })

  if (response.error === 'not_logged_in' || response.error === 'network_error') {
    showState('auth')
    return
  }

  if (response.error) {
    showState('auth')
    return
  }

  // Populate form
  inputTitle.value = tab.title || ''

  if (tab.favIconUrl && !tab.favIconUrl.startsWith('chrome')) {
    // Try to show favicon as a small preview hint — actual OG image comes from unfurl
    previewImg.src = `/api/proxy-image?url=${encodeURIComponent(tab.favIconUrl)}`
  }

  // Populate boards
  const { boards } = response
  selectBoard.innerHTML = '<option value="">No board (all items)</option>'
  boards.forEach((board) => {
    const opt = document.createElement('option')
    opt.value = board.id
    opt.textContent = board.name
    selectBoard.appendChild(opt)
  })

  // Restore last used board
  browser.storage.local.get('last_board_id', ({ last_board_id }) => {
    if (last_board_id) selectBoard.value = last_board_id
  })

  showState('main')
  inputTitle.focus()
}

// Save button
btnSave.addEventListener('click', async () => {
  const title = inputTitle.value.trim()
  if (!title && !currentTab?.url) return

  btnSave.disabled = true
  btnSave.textContent = 'Saving…'

  const boardId = selectBoard.value || null
  if (boardId) browser.storage.local.set({ last_board_id: boardId })

  const response = await browser.runtime.sendMessage({
    type: 'SAVE_ITEM',
    url: currentTab?.url || null,
    title: title || currentTab?.url,
    note: inputNote.value.trim() || null,
    board_id: boardId,
    item_type: selectedType,
  })

  if (response.error === 'not_logged_in') {
    showState('auth')
    return
  }

  if (response.error) {
    btnSave.disabled = false
    btnSave.textContent = 'Save to canvas'
    alert('Save failed. Please try again.')
    return
  }

  successTitle.textContent = response.item?.title || title || currentTab?.url
  showState('success')
})

// Enter key submits
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.metaKey) btnSave.click()
})

// Auth state buttons
document.getElementById('btn-open-app').addEventListener('click', async () => {
  const { host } = await browser.runtime.sendMessage({ type: 'GET_HOST' })
  browser.tabs.create({ url: host })
  window.close()
})

document.getElementById('btn-settings').addEventListener('click', () => openSettings())

// Settings
document.getElementById('btn-settings-icon').addEventListener('click', () => openSettings())
document.getElementById('btn-back').addEventListener('click', () => showState('main'))

document.getElementById('btn-save-settings').addEventListener('click', async () => {
  const host = inputHost.value.trim().replace(/\/$/, '')
  if (!host) return
  await browser.runtime.sendMessage({ type: 'SET_HOST', host })
  showState('loading')
  await init()
})

async function openSettings() {
  const { host } = await browser.runtime.sendMessage({ type: 'GET_HOST' })
  inputHost.value = host
  showState('settings')
}

// Save another
document.getElementById('btn-save-another').addEventListener('click', () => {
  inputNote.value = ''
  showState('main')
})

init()
