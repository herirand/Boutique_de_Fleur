// MODIFIÉ : nouveautés saisonnières issues de l'API, galerie sans achat.
import { useShop } from "@/context/ShopContext"
import { seasonLabels, seasonNotes } from "@/data/seasons"
import { primaryImage, primaryVariant, productCardTitle } from "@/lib/catalog"
import { mediaUrl } from "@/lib/media"

const galleryCardWrapperClasses = [
  "min-w-0",
  "md:[&_.productImage]:!h-[39vw] md:[&_.productImage]:!max-h-[600px]",
  "[&_.productImage]:!min-h-0 [&_.productImage]:bg-[#262620]",
  "[&_.productImage_img]:brightness-[.62] [&_.productImage_img]:saturate-[.72]",
  "[&_.productInfo]:!pt-5",
  "md:[&_.productInfo_h3]:!text-[25px]",
  "h-full [&_.productCard]:flex [&_.productCard]:h-full [&_.productCard]:flex-col [&_.productInfo]:flex [&_.productInfo]:flex-col [&_.productInfo]:flex-1",
].join(" ")

export default function News() {
  const { data } = useShop()
  if (!data) return null
  const season = data.season
  const products = data.seasonal

  return (
    <main className="nouveautesPage">
      <section className="shopSection newsPageHero">
        <div className="newsPageHeroRow">
          <div className="sectionIntro newsPageIntro">
            <p className="eyebrow">Sélection de saison · {seasonLabels[season]}</p>
            <h2>Nouveautés</h2>
            <p>{seasonNotes[season]}</p>
          </div>
        </div>
      </section>

      <section
        className="shopSection shopAnchor newsPageSection"
        id="nouveautes-produits"
      >
        <div className="sectionIntro newsPageSectionIntro">
          <p className="eyebrow">En ce moment à l’atelier</p>
          <h2>Les nouveautés de {seasonLabels[season].toLowerCase()}</h2>
          <p>
            Une sélection choisie pour la saison, à parcourir comme un carnet de
            l’atelier.
          </p>
        </div>
        <div className="grid grid-cols-2 items-stretch gap-5 md:grid-cols-4">
          {products.map((product) => {
            const variant = primaryVariant(product)
            const image = primaryImage(product)
            return (
              <div className={galleryCardWrapperClasses} key={product.id}>
                <article className="productCard">
                  <div className="productImage">
                    {image ? (
                      <img
                        src={mediaUrl(image)}
                        alt={product.nameFr}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="productImageFallback" aria-hidden="true" />
                    )}
                  </div>
                  <div className="productInfo">
                    <div>
                      <h3>{productCardTitle(product, variant)}</h3>
                    </div>
                    <p>{product.descriptionFr}</p>
                  </div>
                </article>
              </div>
            )
          })}
        </div>
      </section>
    </main>
  )
}
