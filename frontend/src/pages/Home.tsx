import { useEffect, useRef } from "react"
// MODIFIÉ : accueil alimenté par l'API et le panier à variantes.
import type { Page } from "@/types"
import type { ApiProduct } from "@/api/types"
import type { NewCartLine } from "@/context/CartContext"
import { useShop } from "@/context/ShopContext"
import { seasonLabels, seasonNotes } from "@/data/seasons"
import { mediaUrl } from "@/lib/media"
import Arrow from "@/components/Arrow"
import FAQ from "@/components/FAQ"
import ProductCard from "@/components/ProductCard"

export default function Home({
  add,
  go,
  openDetail,
}: {
  add: (item: NewCartLine, quantity: number) => void
  go: (p: Page, intent?: string) => void
  openDetail: (product: ApiProduct) => void
}) {
  const { data } = useShop()
  const logoRef = useRef<HTMLParagraphElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  //  : déplace le titre logo dans la barre de nav, à la place du logo actuel
  useEffect(() => {
    const logo = logoRef.current
    const wordmark = document.querySelector<HTMLElement>(".header .wordmark")
    if (!logo) return

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches
    const header = document.querySelector(".header")
    const logoBaseSize = parseFloat(getComputedStyle(logo).fontSize) || 60
    const wordmarkSize = wordmark
      ? parseFloat(getComputedStyle(wordmark).fontSize) || 17
      : 17

    //  : le logo de la navbar est masqué tant qu'on est sur l'écran logo
    if (wordmark) {
      wordmark.style.opacity = "0"
      wordmark.style.pointerEvents = "none"
    }

    let ticking = false
    const update = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const scrollY = window.scrollY
        //  : progression plus lente (110vh au lieu de 60vh)
        const p = Math.min(Math.max(scrollY / (window.innerHeight * 1.1), 0), 1)
        // easing ease-in-out
        const ep = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
        //  : le grand logo s'estompe en s'approchant, le logo navbar apparaît à la fin du trajet
        const fadeStart = 0.55
        const arrived = ep > 0.9

        const startTop = window.innerHeight / 2
        const startLeft = window.innerWidth / 2

        let endTop = startTop
        let endLeft = startLeft
        if (wordmark) {
          const rect = wordmark.getBoundingClientRect()
          endTop = rect.top + rect.height / 2
          endLeft = rect.left + rect.width / 2
        } else if (header) {
          const rect = header.getBoundingClientRect()
          endTop = rect.top + rect.height / 2
          endLeft = rect.left + rect.width / 2
        } else {
          endTop = 116
          endLeft = window.innerWidth / 2
        }

        const top = startTop + (endTop - startTop) * ep
        const left = startLeft + (endLeft - startLeft) * ep
        //  : interpolation de la taille de police pour tomber exactement sur celle de la navbar
        const fontSize = logoBaseSize + (wordmarkSize - logoBaseSize) * ep

        logo.style.position = "fixed"
        logo.style.left = `${left}px`
        logo.style.top = `${top}px`
        logo.style.fontSize = `${fontSize}px`
        logo.style.transform = "translate(-50%, -50%)"
        logo.style.willChange = "transform"
        logo.style.pointerEvents = "none"
        logo.style.zIndex = ep > 0.4 ? "50" : "20"

        //  : fondu progressif du grand logo, sans jamais le poser dans la navbar
        const fade = Math.min(
          Math.max((ep - fadeStart) / (0.9 - fadeStart), 0),
          1,
        )
        logo.classList.toggle("logo-scrolled", ep > fadeStart)
        logo.style.opacity = String(1 - fade)
        logo.style.visibility = arrived ? "hidden" : "visible"
        if (wordmark) {
          wordmark.style.opacity = arrived ? "1" : "0"
          wordmark.style.pointerEvents = arrived ? "" : "none"
        }

        ticking = false
      })
    }

    if (reduced) {
      update()
      return
    }

    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      logo.classList.remove("logo-scrolled")
      logo.style.opacity = ""
      logo.style.visibility = ""
      if (wordmark) {
        wordmark.style.opacity = ""
        wordmark.style.pointerEvents = ""
      }
    }
  }, [])

  //  : apparition en fondu des titres d'accueil uniquement
  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible")
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.25 },
    )
    const elements = rootRef.current?.querySelectorAll(".homeReveal")
    elements?.forEach((el) => {
      if (reduced) {
        el.classList.add("is-visible")
      } else {
        observer.observe(el)
      }
    })
    return () => observer.disconnect()
  }, [])

  if (!data) return null
  const bouquets = data.products.filter(
    (product) => product.isActive && product.category.slug === "bouquets",
  )
  const hero =
    data.gallery.hero[0] ?? data.gallery.home_preview[0] ?? data.gallery.gallery[0]
  const heroImage = hero ? mediaUrl(hero.media.storagePath) : ""
  const homePreview =
    data.gallery.home_preview.length > 0
      ? data.gallery.home_preview
      : data.gallery.gallery
  const newsPhoto =
    data.gallery.home_preview[2] ?? data.gallery.hero[1] ?? homePreview[0]
  const activeSeason = data.season

  return (
    <div className="homePage" ref={rootRef}>
      {/*  : fond photo fixe partagé par l’écran logo et l’accueil */}
      {heroImage && (
        <img
          src={heroImage}
          alt=""
          className="homeFixedBg"
          aria-hidden="true"
          decoding="async"
        />
      )}
      <div className="homeFixedShade" aria-hidden="true" />

      {/*  : section logo en tête de page d'accueil, rien d'autre ne change */}
      <section className="logoSection" aria-label="Logo Ifleur">
        <p ref={logoRef} className="logoSectionMark">
          IFLEUR
        </p>
      </section>

      <section className="hero" id="home">
        <div className="heroShade" />
        <div className="heroCopy">
          <p className="eyebrow light heroEyebrowEdited">
            Atelier floral · créations de saison
          </p>
          <h1 className="homeReveal">
            <span className="block">Des fleurs pour</span>
            <span className="block">les moments qui comptent.</span>
          </h1>
          <p className="heroDescriptionEdited">
            Des compositions singulières, sublimées par nosanthuriums.
          </p>
          <div className="actions">
            <a className="button pale" href="#boutique">
              Découvrir nos fleurs
            </a>
            <button className="button ghost" onClick={() => go("contact")}>
              Demander un devis
            </button>
          </div>
        </div>
      </section>

      <main id="boutique">
        {/* MODIFIÉ : padding imposé seulement à partir de md, le CSS mobile reprend la main */}
        <section
          className="shopSection !bg-[#eee8dc] md:!px-[3.25vw] md:!pt-28 md:!pb-32"
          id="bouquets"
        >
          <div className="sectionIntro !mb-16">
            <p className="eyebrow">La boutique</p>
            <h2 className="homeReveal">Bouquets</h2>
            <p>
              Composés librement à partir des plus belles fleurs disponibles ce
              matin.
            </p>
          </div>
          {/*  : items-stretch pour que toutes les cartes bouquet aient la même hauteur (uniformité globale) */}
          <div className="grid grid-cols-2 items-stretch gap-5 md:grid-cols-4">
            {bouquets.map((product, index) => (
              <ProductCard
                product={product}
                index={index}
                add={add}
                onOpen={openDetail}
                key={product.id}
              />
            ))}
          </div>
        </section>

        <section className="subscriptions" id="abonnements">
          <div className="sectionIntro inverse">
            <p className="eyebrow light">Fleurs récurrentes</p>
            <h2 className="homeReveal">Les abonnements</h2>
            <p>
              Un rendez-vous floral régulier, pensé pour votre intérieur ou
              votre lieu professionnel.
            </p>
          </div>
          <div className="subscriptionCards">
            <article>
              <span>Pour soi</span>
              <h3>La maison fleurie</h3>
              <p>
                Une composition de saison livrée ou retirée à l’atelier, chaque
                semaine ou chaque mois.
              </p>
              {/* MODIFIÉ : menu supprimé — le type est choisi dans le formulaire, avec présélection « Abonnement » */}
              <strong>Sur devis personnalisé</strong>
              <button
                type="button"
                className="button outlineDark"
                onClick={() => go("contact", "Abonnement")}
              >
                Demander un devis <Arrow />
              </button>
            </article>
            <article className="business">
              <span>Professionnels</span>
              <h3>Des fleurs pour vos espaces</h3>
              <p>
                Hôtels, bureaux et restaurants : une proposition sur mesure,
                ajustée à votre rythme et à votre identité.
              </p>
              <strong>Sur devis personnalisé</strong>
              <button className="button ghost" onClick={() => go("contact")}>
                Demander une offre <Arrow />
              </button>
            </article>
          </div>
        </section>

        {/* MODIFIÉ : bande Nouveautés — une seule grande carte éditoriale, sans achat */}
        <section className="news" id="nouveautes">
          <div className="sectionIntro newsIntro">
            <p className="eyebrow">Nouveautés · {seasonLabels[activeSeason]}</p>
            <h2 className="homeReveal">Les fleurs de la saison</h2>
            <p>{seasonNotes[activeSeason]}</p>
            <button className="button dark" onClick={() => go("nouveautes")}>
              Voir toutes les nouveautés <Arrow />
            </button>
          </div>
          {/* MODIFIÉ : une grande carte cliquable remplace les deux planches produits */}
          <button
            type="button"
            className="newsFeature"
            onClick={() => go("nouveautes")}
            aria-label="Voir toutes les nouveautés"
          >
            {newsPhoto && (
              <img
                src={mediaUrl(newsPhoto.media.storagePath)}
                alt={newsPhoto.media.altFr ?? "Création florale de l'atelier"}
                loading="lazy"
                decoding="async"
              />
            )}
          </button>
        </section>

        <section className="preview">
          <div className="sectionIntro">
            <p className="eyebrow">Journal visuel</p>
            <h2 className="homeReveal">Quelques histoires en fleurs</h2>
          </div>
          <div className="masonry">
            {homePreview.map((image, i) => (
              <img
                key={image.id}
                src={mediaUrl(image.media.storagePath)}
                alt={image.media.altFr ?? `Création florale, aperçu ${i + 1}`}
                loading="lazy"
                decoding="async"
              />
            ))}
          </div>
          <button className="button dark" onClick={() => go("gallery")}>
            Voir toute la galerie
          </button>
        </section>
        <FAQ />
      </main>
    </div>
  )
}
