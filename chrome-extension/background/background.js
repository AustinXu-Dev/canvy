async function getHost() {
  return new Promise((resolve) => {
    chrome.storage.local.get('canvy_host', (result) => {
      resolve(result.canvy_host || 'http://localhost:3000')
    })
  })
}

async function getToken() {
  return new Promise((resolve) => {
    chrome.storage.local.get('canvy_token', (result) => {
      resolve(result.canvy_token || null)
    })
  })
}

function authHeaders(token) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`
  return headers
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'SET_TOKEN') {
    chrome.storage.local.set({ canvy_token: message.token })
    sendResponse({ ok: true })
    return
  }

  handleMessage(message).then(sendResponse).catch(() => sendResponse({ error: 'internal_error' }))
  return true
})

async function handleMessage(message) {
  const host = await getHost()
  const token = await getToken()

  if (message.type === 'GET_BOARDS') {
    try {
      const res = await fetch(`${host}/api/boards`, { headers: authHeaders(token) })
      if (!res.ok) return { error: res.status === 401 ? 'not_logged_in' : 'fetch_failed' }
      return { boards: await res.json() }
    } catch {
      return { error: 'network_error' }
    }
  }

  if (message.type === 'SAVE_ITEM') {
    try {
      let meta = {}
      if (message.url) {
        try {
          const unfurlRes = await fetch(
            `${host}/api/unfurl?url=${encodeURIComponent(message.url)}`,
            { headers: authHeaders(token) }
          )
          if (unfurlRes.ok) meta = await unfurlRes.json()
        } catch {}
      }

      const body = {
        type: message.item_type || (message.url ? 'link' : 'note'),
        title: meta.title || message.title,
        description: message.note || meta.description || null,
        url: message.url || null,
        image_url: meta.image_url || null,
        favicon_url: meta.favicon_url || null,
        source_domain: meta.source_domain || null,
        raw_metadata: meta.raw_metadata || null,
        board_id: message.board_id || null,
        position_x: 100 + Math.random() * 400,
        position_y: 100 + Math.random() * 300,
      }

      const res = await fetch(`${host}/api/items`, {
        method: 'POST',
        headers: authHeaders(token),
        body: JSON.stringify(body),
      })

      if (!res.ok) return { error: res.status === 401 ? 'not_logged_in' : 'save_failed' }

      const item = await res.json()
      if (item.id) {
        const embedText = [item.title, item.description, item.url].filter(Boolean).join(' ')
        fetch(`${host}/api/ai/embed`, {
          method: 'POST',
          headers: authHeaders(token),
          body: JSON.stringify({ item_id: item.id, text: embedText }),
        }).catch(() => {})
      }
      return { ok: true, item }
    } catch {
      return { error: 'network_error' }
    }
  }

  if (message.type === 'SET_HOST') {
    chrome.storage.local.remove('canvy_token')
    chrome.storage.local.set({ canvy_host: message.host })
    return { ok: true }
  }

  if (message.type === 'GET_HOST') {
    return { host }
  }

  return { error: 'unknown_message' }
}
