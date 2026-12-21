export default function Toast({
  message,
  onCheckout,
}: {
  message: string
  onCheckout: () => void
}) {
  return (
    <div className="toast" role="status" aria-live="polite">
      <span>Ajout confirmé</span>
      {message}
      <button onClick={onCheckout}>Voir le panier</button>
    </div>
  )
}
