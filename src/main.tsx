/**
 * Einstieg der App: lädt die Schriften und Stile, richtet TanStack Query (Wetter-/Ortsabfragen) ein
 * und rendert <App /> in #root.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@fontsource-variable/pixelify-sans'
import '@fontsource-variable/oswald'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource/chakra-petch/600.css'
import './styles/tokens.css'
import './styles/global.css'
import { App } from './App'

if (import.meta.env.DEV && location.search.includes('shot')) document.documentElement.dataset.shot = ''

const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
