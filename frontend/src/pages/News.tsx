// MODIFIÉ : page Actualité — sélection de créations issues de l'API, sans saison.
import { useShop } from "@/context/ShopContext"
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
  const products = data.seasonal

  return (
    <main className="nouveautesPage">
      <section className="shopSection newsPageHero">
        <div className="newsPageHeroRow">
          <div className="sectionIntro newsPageIntro">
            <p className="eyebrow">En ce moment à l’atelier</p>
            <h2>Actualité</h2>
            <p>
              Une sélection de créations à parcourir comme un carnet de
              l’atelier.
            </p>
          </div>
        </div>
      </section>

      <section
        className="shopSection shopAnchor newsPageSection"
        id="nouveautes-produits"
      >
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
