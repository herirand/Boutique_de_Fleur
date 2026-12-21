// NOUVEAU : bouton de copie réutilisable avec retour visuel.
import { useEffect, useRef, useState } from "react"

export default function CopyButton({
  value,
  label = "Copier",
  copiedLabel = "Copié !",
  className = "copyButton",
}: {
  value: string
  label?: string
  copiedLabel?: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current)
    },
    [],
  )

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        const area = document.createElement("textarea")
        area.value = value
        area.style.position = "fixed"
        area.style.opacity = "0"
        document.body.appendChild(area)
        area.select()
        document.execCommand("copy")
        document.body.removeChild(area)
      }
      setCopied(true)
      if (timer.current) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Le presse-papiers peut être bloqué par le navigateur : on ne casse rien.
    }
  }

  return (
    <button
      type="button"
      className={className}
      onClick={() => void copy()}
      aria-live="polite"
    >
      {copied ? copiedLabel : label}
    </button>
  )
}
