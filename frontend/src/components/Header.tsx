// en-tête et navigation extraits de App.tsx
import { useState } from "react"
import type { Page } from "@/types"

export default function Header({
  go,
  goSection,
  cartCount,
  menu,
  onToggleMenu,
}: {
  go: (p: Page) => void
  goSection: (id: string) => void
  cartCount: number
  menu: boolean
  onToggleMenu: () => void
}) {
  const [prodOpen, setProdOpen] = useState(false)
  return (
    <header className="header">
      <button className="wordmark" onClick={() => go("home")}>
        <span>IFLEUR</span>
      </button>
      <button
        className={menu ? "menuButton open selectedBold" : "menuButton selectedBold"}
        onClick={onToggleMenu}
        aria-label={menu ? "Fermer le menu" : "Ouvrir le menu"}
        aria-expanded={menu}
      >
        {menu ? "Fermer" : "Menu"}
      </button>
      <nav className={menu ? "nav open" : "nav"}>
        <button className="selectedBold" onClick={() => go("home")}>
          Accueil
        </button>
        <div
          className={prodOpen ? "navItem open" : "navItem"}
          onMouseEnter={() => setProdOpen(true)}
          onMouseLeave={() => setProdOpen(false)}
          onFocus={() => setProdOpen(true)}
          onBlur={() => setProdOpen(false)}
        >
          <button className="selectedBold" onClick={() => go("produits")}>
            Produits
          </button>
          <div className="prodDrop" aria-label="Catégories de produits">
            <button onClick={() => { setProdOpen(false); goSection("bouquets") }}>Bouquets</button>
            <button onClick={() => { setProdOpen(false); goSection("tiges") }}>Tiges</button>
            <button onClick={() => { setProdOpen(false); goSection("plantes") }}>Plantes</button>
          </div>
        </div>
        <button className="selectedBold" onClick={() => go("nouveautes")}>
          Nouveautés
        </button>
        <button className="selectedBold" onClick={() => go("about")}>
          À propos
        </button>
        <button className="selectedBold" onClick={() => go("gallery")}>
          Galerie
        </button>
        <button className="selectedBold" onClick={() => go("contact")}>
          Contact
        </button>
      </nav>
      <button
        className="cartButton selectedBold"
        onClick={() => go("checkout")}
        aria-label={`Panier, ${cartCount} articles`}
      >
        Panier <span>{cartCount}</span>
      </button>
    </header>
  )
}
