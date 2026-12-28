import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './context/AuthContext.tsx'
import { CategoriasProvider } from './context/CategoriasContext.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <CategoriasProvider>
        <App />
      </CategoriasProvider>
    </AuthProvider>
  </StrictMode>,
)