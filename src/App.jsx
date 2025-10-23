import { useState, useRef, useEffect } from 'react'
import './App.css'

function setFavicon(href) {
  const link = document.getElementById('app-favicon') || (() => {
    const l = document.createElement('link')
    l.id = 'app-favicon'
    l.rel = 'icon'
    document.head.appendChild(l)
    return l
  })()
  link.type = 'image/png'
  link.href = href
}

function App() {
  const [uploading, setUploading] = useState(false)
  const [currentUrl, setCurrentUrl] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    // Attempt to use existing custom favicon if present
    fetch('/api/favicon-url')
      .then(r => r.ok ? r.json() : { url: '' })
      .then(data => {
        if (data && data.url) {
          const url = `${data.url}?v=${Date.now()}`
          setFavicon(url)
          setCurrentUrl(url)
        }
      })
      .catch(() => {})
  }, [])

  const onSelect = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!/^image\/(png|jpeg)$/.test(file.type)) {
      alert('Please upload a PNG or JPG image')
      return
    }
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const resp = await fetch('/api/upload-favicon', { method: 'POST', body: fd })
      if (!resp.ok) throw new Error('Upload failed')
      const { url } = await resp.json()
      const cacheBusted = `${url}?v=${Date.now()}`
      setFavicon(cacheBusted)
      setCurrentUrl(cacheBusted)
    } catch (e) {
      console.error(e)
      alert('Failed to upload favicon')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const onReset = async () => {
    try {
      await fetch('/api/reset-favicon', { method: 'POST' })
      setCurrentUrl('')
      // Revert to fallback from index.html
      setFavicon('/vite.svg')
    } catch {}
  }

  return (
    <main style={{ maxWidth: 560, margin: '40px auto', fontFamily: 'system-ui' }}>
      <h1>Dynamic Favicon (POC)</h1>
      <p>Upload a square PNG or JPG to set your site favicon. We will resize it to 32x32 PNG.</p>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 16 }}>
        <input ref={inputRef} type="file" accept="image/png,image/jpeg" onChange={onSelect} disabled={uploading} />
        <button onClick={onReset} disabled={uploading}>Reset to fallback</button>
      </div>
      <div style={{ marginTop: 24 }}>
        <strong>Current favicon URL:</strong>
        <div style={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{currentUrl || '(fallback /vite.svg)'}</div>
      </div>
    </main>
  )
}

export default App
