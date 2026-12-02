// MODIFIÉ : authentification admin réelle.
import { useState } from "react"
import type { Page } from "@/types"
import { useAuth } from "@/context/AuthContext"
import { apiErrorMessage } from "@/lib/api"

export default function Login({ go }: { go: (p: Page) => void }) {
  const { login } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSending(true)
    setError("")
    try {
      await login(email, password)
      go("admin")
    } catch (caught) {
      setError(apiErrorMessage(caught))
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="login">
      <div className="loginVisual">
        <div>
          <p className="eyebrow light">Espace privé</p>
          <h1>
            <span className="block">Maison</span>
            <span className="block">Ifleur.</span>
          </h1>
        </div>
      </div>
      <form onSubmit={submit}>
        <button
          className="textLink back"
          type="button"
          onClick={() => go("home")}
        >
          ← Retour à la boutique
        </button>
        <p className="eyebrow">Administration</p>
        <h2>Bienvenue.</h2>
        <p>Connectez-vous pour gérer l’activité de l’atelier.</p>
        <label>
          Adresse e-mail
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="admin@ifleur.mg"
          />
        </label>
        <label>
          Mot de passe
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
          />
        </label>
        {error && <p className="formError">{error}</p>}
        <button className="button dark full" disabled={sending}>
          {sending ? "Connexion…" : "Se connecter"}
        </button>
        <small>Accès réservé à l’équipe de l’atelier.</small>
      </form>
    </main>
  )
}
