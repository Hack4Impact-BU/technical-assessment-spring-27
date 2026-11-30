// Vite is the tool that runs the dev server (npm run dev) and builds the
// final site (npm run build). The React plugin lets it understand JSX.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
})
