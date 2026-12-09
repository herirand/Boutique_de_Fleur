import type { ApiOrder } from "@/api/types"
import type { Page } from "@/types"
import { formatPrice } from "@/data/format"
import { useShop } from "@/context/ShopContext"
import CopyButton from "@/components/CopyButton"
import MvolaPaymentInfo from "@/components/MvolaPaymentInfo"
import {
  orderStatusLabels,
  paymentMethodLabel,
  paymentStatusLabels,
} from "@/lib/orders"

export default function Confirmation({
  order,
  go,
}: {
  order: ApiOrder | null
  go: (p: Page) => void
}) {
  const { data } = useShop()

  if (!order) {
    return (
      <main className="confirmation">
        <div className="check">✓</div>
        <p className="eyebrow">Suivi de commande</p>
        <h1>
          <span className="block">Aucune commande</span>
          <span className="block">récente.</span>
        </h1>
        <p>
          Retrouvez vos commandes en cours avec l’adresse e-mail utilisée lors
          de votre achat, sans avoir besoin de la référence.
        </p>
        <button className="button dark" onClick={() => go("suivi")}>
          Suivre mes commandes
        </button>
      </main>
    )
  }

  return (
    <main className="confirmation">
      <div className="check">✓</div>
      <p className="eyebrow">Commande enregistrée</p>
      <h1>
        <span className="block">Merci, votre commande</span>
        <span className="block">est bien reçue.</span>
      </h1>
      <p>
        Une confirmation est préparée pour {order.customerEmail}. L’atelier
        vous contacte pour la suite.
      </p>
      <div className="orderRef">
        <span>Référence</span>
        <strong className="orderRefValue">
          {order.orderNumber}
          <CopyButton value={order.orderNumber} label="Copier" />
        </strong>
        <span>Statut</span>
        <strong>{orderStatusLabels[order.status]}</strong>
        <span>Paiement</span>
        <strong>
          {paymentMethodLabel(order.paymentMethod)} ·{" "}
          {paymentStatusLabels[order.paymentStatus]}
        </strong>
        <span>Total</span>
        <strong>{formatPrice(order.totalAriary)}</strong>
      </div>

      {/* NOUVEAU : bloc de conservation et de copie rapide de la référence. */}
      <div className="keepReference">
        <b>Conservez cette référence</b>
        <p>
          Elle vous permet de retrouver votre commande si vous nous contactez.
          Copiez-la ou notez-la dès maintenant.
        </p>
        <CopyButton
          value={order.orderNumber}
          label="Copier la référence"
          className="button dark copyReferenceButton"
        />
      </div>

      {order.paymentMethod === "mvola" && order.paymentStatus !== "paid" && (
        <MvolaPaymentInfo
          number={data?.settings.mvolaNumber}
          name={data?.settings.mvolaName}
          whatsappNumber={data?.settings.whatsappNumber}
          reference={order.orderNumber}
          badge="À régler"
        />
      )}

      {order.items.length > 0 && (
        <div className="orderItems">
          {order.items.map((item) => (
            <div key={item.id} className="orderItem">
              <strong>{item.productName}</strong>
              <small>
                {item.variantLabel}
                {item.colorChoice ? ` · ${item.colorChoice}` : ""}
                {item.shapeChoice ? ` · ${item.shapeChoice}` : ""}
                {` · ${item.quantity} × ${formatPrice(item.unitPriceAriary)}`}
              </small>
              {item.cardMessage && (
                <small className="orderItemCard">
                  Carte : « {item.cardMessage} »
                </small>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="actions">
        <button className="button dark" onClick={() => go("home")}>
          Retourner à la boutique
        </button>
        <button className="textLink" onClick={() => go("suivi")}>
          Suivre mes commandes
        </button>
      </div>
    </main>
  )
}
