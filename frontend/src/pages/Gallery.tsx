// MODIFIÉ : galerie alimentée par les médias de l'API.
import type { Page } from "@/types"
import { useShop } from "@/context/ShopContext"
import { mediaUrl } from "@/lib/media"

export default function Gallery({ go }: { go: (p: Page) => void }) {
  const { data } = useShop()
  if (!data) return null

  const photos =
    data.gallery.gallery.length > 0
      ? data.gallery.gallery
      : [...data.gallery.hero, ...data.gallery.home_preview, ...data.gallery.about]

  return (
    <main className="interior galleryPage">
      <div className="editorialHead">
        <p className="eyebrow">Galerie</p>
        <h1>
          <span className="block">Fleurs, espaces</span>
          <span className="block">et célébrations.</span>
        </h1>
        <p>
          Une sélection de créations de l’atelier, entre gestes spontanés et
          décors sur mesure.
        </p>
      </div>
      <div className="galleryGrid">
        {photos.map((image, index) => (
          <figure key={image.id}>
            <img
              src={mediaUrl(image.media.storagePath)}
              alt={
                image.media.altFr ??
                image.media.captionFr ??
                `Composition florale ${index + 1}`
              }
              loading="lazy"
              decoding="async"
            />
            {image.media.captionFr && (
              <figcaption>{image.media.captionFr}</figcaption>
            )}
          </figure>
        ))}
      </div>
      <section className="galleryCta">
        <h2>Imaginons votre décor floral.</h2>
        <button className="button pale" onClick={() => go("contact")}>
          Demander un devis
        </button>
      </section>
    </main>
  )
}
