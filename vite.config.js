import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative paths, so the site also works from a folder such as GitHub Pages' /Skyvonyx1/.
export default defineConfig({ base: './', plugins: [react()] })
