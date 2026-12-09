// NOUVEAU : bloc d'instructions MVola réutilisable (checkout, confirmation, suivi).
import CopyButton from "@/components/CopyButton"
import { whatsappHref } from "@/lib/orders"

export default function MvolaPaymentInfo({
  number,
  name,
  whatsappNumber,
  reference,
  badge = "Mobile Money",
}: {
  number: string | null | undefined
  name: string | null | undefined
  whatsappNumber: string | null | undefined
  reference?: string | null
  badge?: string
}) {
  const mvolaNumber = number?.trim() || ""
  const message = reference
    ? `Bonjour, voici la capture de mon paiement MVola pour la commande ${reference}.`
    : "Bonjour, voici la capture de mon paiement MVola pour ma commande."
  const link = whatsappHref(whatsappNumber, message)

  return (
    <div className="paymentInfo">
      <div className="paymentInfoHead">
        <b>Paiement MVola</b>
        <span className="paymentBadge">{badge}</span>
      </div>
      <p>Envoyez le montant total par MVola au numéro suivant :</p>
      {mvolaNumber ? (
        <div className="paymentNumberRow">
          <strong>{mvolaNumber}</strong>
          <CopyButton value={mvolaNumber} label="Copier le numéro" />
        </div>
      ) : (
        <p className="paymentHint">
          Le numéro MVola sera communiqué par l’atelier. Contactez-nous sur
          WhatsApp pour l’obtenir.
        </p>
      )}
      {name && <small>Au nom de {name}</small>}
      <p>
        {reference ? (
          <>
            Envoyez le montant total par MVola, puis transmettez la capture de
            votre paiement par WhatsApp en précisant la référence{" "}
            <b>{reference}</b>.
          </>
        ) : (
          <>
            Après validation de la commande, envoyez la capture de votre
            paiement par WhatsApp en indiquant la référence affichée sur la page
            de confirmation.
          </>
        )}
      </p>
      {link ? (
        <a
          className="button paymentWhatsApp"
          href={link}
          target="_blank"
          rel="noreferrer"
        >
          Envoyer la capture sur WhatsApp
        </a>
      ) : (
        <p className="paymentHint">
          Ajoutez le numéro WhatsApp de l’atelier pour envoyer votre capture.
        </p>
      )}
    </div>
  )
}
