import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import App from './App'
import { AuthProvider } from './portal/auth'
import { LangProvider } from './portal/lang'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <LangProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </LangProvider>
      <Toaster position="top-center" toastOptions={{ style: { fontSize: 14, borderRadius: 14 } }} />
    </BrowserRouter>
  </React.StrictMode>,
)
