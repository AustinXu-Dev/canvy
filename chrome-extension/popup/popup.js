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

function sendMsg(msg) {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(msg, (response) => {
        if (chrome.runtime.lastError) {
          resolve({ error: 'extension_error' })
        } else {
          resolve(response ?? { error: 'no_response' })
        }
      })
    } catch {
      resolve({ error: 'extension_error' })
    }
  })
}

// Init
async function init() {
  showState('loading')

  try {
    // Get current tab info
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    currentTab = tab

    // Load boards — this also checks auth
    const response = await sendMsg({ type: 'GET_BOARDS' })

    if (!response || response.error) {
      showState('auth')
      return
    }

  // Populate form
  inputTitle.value = tab.title || ''

  if (tab.favIconUrl && !tab.favIconUrl.startsWith('chrome')) {
    previewImg.src = tab.favIconUrl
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
  chrome.storage.local.get('last_board_id', ({ last_board_id }) => {
    if (last_board_id) selectBoard.value = last_board_id
  })

    showState('main')
    inputTitle.focus()
  } catch {
    showState('auth')
  }
}

// Save button
btnSave.addEventListener('click', async () => {
  const title = inputTitle.value.trim()
  if (!title && !currentTab?.url) return

  btnSave.disabled = true
  btnSave.textContent = 'Saving…'

  const boardId = selectBoard.value || null
  if (boardId) chrome.storage.local.set({ last_board_id: boardId })

  const response = await sendMsg({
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
  const { host } = await sendMsg({ type: 'GET_HOST' })
  chrome.tabs.create({ url: host })
  window.close()
})

document.getElementById('btn-settings').addEventListener('click', () => openSettings())

// Settings
document.getElementById('btn-settings-icon').addEventListener('click', () => openSettings())
document.getElementById('btn-back').addEventListener('click', () => showState('main'))

document.getElementById('btn-save-settings').addEventListener('click', async () => {
  const host = inputHost.value.trim().replace(/\/$/, '')
  if (!host) return
  await sendMsg({ type: 'SET_HOST', host })
  showState('loading')
  await init()
})

async function openSettings() {
  const { host } = await sendMsg({ type: 'GET_HOST' })
  inputHost.value = host
  showState('settings')
}

// Save another
document.getElementById('btn-save-another').addEventListener('click', () => {
  inputNote.value = ''
  selectedType = 'link'
  document.querySelectorAll('.type-btn').forEach((b, i) => b.classList.toggle('active', i === 0))
  showState('main')
})

init()
