// MODIFIÉ : pied de page alimenté par les réglages de l'API.
import type { Page } from "@/types"
import { useShop } from "@/context/ShopContext"

export default function Footer({ go }: { go: (p: Page) => void }) {
  const { data } = useShop()
  const goToHomeSection = (id: string) => {
    go("home")
    window.setTimeout(
      () => document.querySelector(id)?.scrollIntoView({ behavior: "smooth" }),
      80,
    )
  }

  const whatsappNumber = data?.settings.whatsappNumber?.replace(/[^\d+]/g, "") || "261382559129"
  const whatsappLink = `https://wa.me/${whatsappNumber}`

  return (
    <footer>
      <div>
        <button className="wordmark light" onClick={() => go("home")}>
          <span>IFLEUR</span>
        </button>
        <p>
          <span className="block">Atelier floral contemporain</span>
          <span className="block">{data?.settings.address ?? "Coordonnées à compléter"}</span>
        </p>
        <p>
          <span className="block">
            Téléphone :{" "}
            <a href={`tel:${whatsappNumber}`}>
              +261 38 25 591 29
            </a>
          </span>
        </p>
        <p>
          <span className="block">
            WhatsApp :{" "}
            <a href={whatsappLink}>
              +33 7 83 54 34 41
            </a>
          </span>
        </p>
        {data?.settings.email && (
          <p>
            <span className="block">email : {data.settings.email}</span>
          </p>
        )}
      </div>
      <div>
        <b>Explorer</b>
        <button onClick={() => go("home")}>Boutique</button>
        {/* MODIFIÉ : accès direct à la page Actualité depuis le pied de page */}
        <button onClick={() => go("nouveautes")}>Actualité</button>
        <button onClick={() => go("about")}>À propos</button>
        <button onClick={() => go("gallery")}>Galerie</button>
        <button onClick={() => go("contact")}>Contact & devis</button>
      </div>
      <div>
        <b>Collections</b>
        <button onClick={() => goToHomeSection("#bouquets")}>Bouquets</button>
        <button onClick={() => goToHomeSection("#abonnements")}>
          Abonnements
        </button>
      </div>
      <div>
        <b>Informations</b>
        <button onClick={() => goToHomeSection("#faq")}>FAQ</button>
        {/* NOUVEAU : accès au suivi de commande par référence et e-mail. */}
        <button onClick={() => go("confirmation")}>Suivre ma commande</button>
        <button onClick={() => go("delivery")}>Livraison & retrait</button>
        <button onClick={() => go("legal")}>Mentions légales</button>
        <button onClick={() => go("privacy")}>Confidentialité</button>
        <button onClick={() => go("login")}>Administration</button>
      </div>
      <small>
        <span>© Ifleur 2026</span>
      </small>
    </footer>
  )
}