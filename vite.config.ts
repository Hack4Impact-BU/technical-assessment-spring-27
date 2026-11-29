import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { handleMbtaRequest } from './api/mbta.ts'
import { defineConfig, loadEnv, type Plugin } from 'vite'

function localMbtaApi(): Plugin {
  return {
    name: 'local-mbta-api',
    configureServer(server) {
      const { MBTA_API_KEY: apiKey } = loadEnv(
        server.config.mode,
        server.config.root,
        '',
      )

      server.middlewares.use('/api/mbta', (request, response, next) => {
        if (request.method !== 'GET') {
          next()
          return
        }

        const proxyRequest = new Request(
          new URL(request.url ?? '/', 'http://localhost'),
          { method: 'GET' },
        )

        void handleMbtaRequest(proxyRequest, apiKey)
          .then(async (proxyResponse) => {
            response.statusCode = proxyResponse.status
            proxyResponse.headers.forEach((value, name) => {
              response.setHeader(name, value)
            })
            response.end(Buffer.from(await proxyResponse.arrayBuffer()))
          })
          .catch(next)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), react(), localMbtaApi()],
})
