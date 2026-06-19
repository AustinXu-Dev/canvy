async function getHost() {
  return new Promise((resolve) => {
    chrome.storage.local.get('canvy_host', (result) => {
      resolve(result.canvy_host || 'http://localhost:3000')
    })
  })
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  handleMessage(message).then(sendResponse)
  return true // keep message channel open for async response
})

async function handleMessage(message) {
  const host = await getHost()

  if (message.type === 'GET_BOARDS') {
    try {
      const res = await fetch(`${host}/api/boards`, { credentials: 'include' })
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
            { credentials: 'include' }
          )
          if (unfurlRes.ok) meta = await unfurlRes.json()
        } catch {}
      }

      const body = {
        type: message.url ? 'link' : 'note',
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
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      })

      if (!res.ok) return { error: res.status === 401 ? 'not_logged_in' : 'save_failed' }

      const item = await res.json()
      if (item.id) {
        const embedText = [item.title, item.description, item.url].filter(Boolean).join(' ')
        fetch(`${host}/api/ai/embed`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ item_id: item.id, text: embedText }),
        }).catch(() => {})
      }
      return { ok: true, item }
    } catch {
      return { error: 'network_error' }
    }
  }

  if (message.type === 'SET_HOST') {
    chrome.storage.local.set({ canvy_host: message.host })
    return { ok: true }
  }

  if (message.type === 'GET_HOST') {
    return { host: await getHost() }
  }

  return { error: 'unknown_message' }
}
