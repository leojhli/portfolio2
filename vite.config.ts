import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

// Vercel answers any address the site does not have with dist/404.html and a
// 404 status. It is the same app as index.html, which shows the 404 page for
// such addresses, under its own title and kept out of search results.
const notFoundPage = (): Plugin => ({
  name: 'not-found-page',
  apply: 'build',
  enforce: 'post',
  writeBundle(options) {
    const dir = options.dir ?? 'dist'
    const html = readFileSync(join(dir, 'index.html'), 'utf8')
      .replace(/<title>[^<]*<\/title>/, '<title>Not found — Leo Li</title>')
      .replace(/\s*<link rel="canonical"[^>]*>/, '')
      .replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')
    writeFileSync(join(dir, '404.html'), html)
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), notFoundPage()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
})
