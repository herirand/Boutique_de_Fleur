// MODIFIÉ : page À propos alimentée par l'image de galerie de l'API.
import type { Page } from "@/types"
import Arrow from "@/components/Arrow"
import { useShop } from "@/context/ShopContext"
import { mediaUrl } from "@/lib/media"

export default function About({ go }: { go: (p: Page) => void }) {
  const { data } = useShop()
  if (!data) return null
  const aboutImage =
    data.gallery.about[0] ?? data.gallery.hero[0] ?? data.gallery.home_preview[0]

  return (
    <main className="interior aboutPage">
      <div className="aboutHero">
        {aboutImage ? (
          <img
            src={mediaUrl(aboutImage.media.storagePath)}
            alt={aboutImage.media.altFr ?? "Fleuriste portant une composition"}
          />
        ) : (
          <div className="aboutImageFallback" aria-hidden="true" />
        )}
        <div>
          <p className="eyebrow light !text-[18px]">
            <span>Ifleur - Histoire</span>
          </p>
          <h1 style={{
            fontSize: 'clamp(30px, 3.5vw, 50px)',
            lineHeight: '1.12',
            fontFamily: 'var(--font-serif)',
            fontWeight: 400
          }}>
            <span>Un bonheur florissant</span>
          </h1>
        </div>
      </div>
      <section className="manifesto">
        <p className="eyebrow">Notre approche</p>
        <h2>
          Nous créons des compositions uniques, guidées par la saison et l’allure singulière des anthuriums
        </h2>
        <div>
          <p>
            <span>
              Ifleur est un atelier floral contemporain. Chaque création se
              construit comme un paysage : avec du rythme, des respirations et
              une part d’imprévu.
            </span>
          </p>
          <p>
            Né de la passion de Tiana pour les
            anthuriums, ifleur est une histoire
            de famille, née de la complicité entre
            une mère et sa fille. Son nom fait
            écho au prénom de sa fille, Irina, et
            incarne cette belle transmission
            entre deux générations.
            Chez ifleur, nous sélectionnons avec
            soin des fleurs raffinées et de
            qualité, pour composer des
            bouquets durables, dont vous
            pourrez profiter le plus longtemps
            possible.
          </p>
        </div>
      </section>
      <section className="values">
        <article>
          <span>01</span>
          <h3>Durabilité</h3>
          <p>
            Privilégier des fleurs de qualité
            pour prolonger le plaisir d'en
            profiter.
            Les tiges d’anthuriums vivent en
            moyenne 10 jours, voir plus pour
            certaines variétés.
          </p>
        </article>
        <article>
          <span>02</span>
          <h3>Savoir-faire</h3>
          <p>
            Valoriser le travail artisanal, la
            précision du geste et le soin
            apporté à chaque bouquet.
          </p>
        </article>
        <article>
          <span>03</span>
          <h3>Attention</h3>
          <p>
            Créer avec soin, du premier échange jusqu’à la remise des fleurs.
          </p>
        </article>
      </section>
      <div className="aboutActions">
        <button className="button dark" onClick={() => go("home")}>
          Voir les créations
        </button>
        <button className="textLink" onClick={() => go("contact")}>
          Nous contacter <Arrow />
        </button>
      </div>
    </main>
  )
}
