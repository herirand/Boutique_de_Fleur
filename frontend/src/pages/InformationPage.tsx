// MODIFIÉ : informations livraison et pages de contenu alimentées par l'API.
import { useEffect, useState } from "react"
import type { ApiContentPage } from "@/api/types"
import type { Page } from "@/types"
import { useShop } from "@/context/ShopContext"
import { formatPrice } from "@/data/format"
import { apiFetch } from "@/lib/api"

type Section = { title: string; text: string }

export default function InformationPage({
  type,
  go,
}: {
  type: "delivery" | "legal" | "privacy"
  go: (p: Page) => void
}) {
  const { data } = useShop()
  const [pageContent, setPageContent] = useState<ApiContentPage | null>(null)

  useEffect(() => {
    if (type === "delivery") return
    let cancelled = false
    const load = async () => {
      try {
        const page = await apiFetch<ApiContentPage>(`/content-pages/${type}`, {
          auth: false,
        })
        if (!cancelled) setPageContent(page)
      } catch {
        if (!cancelled) setPageContent(null)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [type])

  if (!data) return null

  let eyebrow = "Informations pratiques"
  let title = "Livraison & retrait"
  let intro =
    "Retrouvez les zones desservies, les frais de livraison et les modalités de retrait."
  let sections: Section[] = []

  if (type === "delivery") {
    sections = [
      ...data.delivery.map((zone) => ({
        title: zone.nameFr,
        text: [
          zone.neighborhoods.length > 0
            ? zone.neighborhoods.map((entry) => entry.name).join(", ")
            : null,
          zone.feeAriary === null
            ? "Frais à confirmer."
            : zone.feeAriary === 0
              ? "Livraison offerte."
              : `${formatPrice(zone.feeAriary)}.`,
        ]
          .filter(Boolean)
          .join(" "),
      })),
      {
        title: "Retrait",
        text: `${data.settings.pickupFree ? "Retrait gratuit" : "Retrait"} à l’atelier, ${data.settings.address}. ${data.settings.hoursFr ?? "Créneaux à confirmer."}`,
      },
    ]
  } else {
    eyebrow = type === "legal" ? "Informations légales" : "Vos données"
    title = type === "legal" ? "Mentions légales" : "Politique de confidentialité"
    intro = pageContent?.bodyFr
      ? ""
      : "Cette page est une maquette. Les informations définitives restent à compléter."
    sections = pageContent
      ? pageContent.bodyFr
          .split(/\n{2,}/)
          .filter(Boolean)
          .map((paragraph, index) => ({
            title: index === 0 ? pageContent.titleFr : "Informations",
            text: paragraph,
          }))
      : type === "legal"
        ? [
            {
              title: "Éditeur du site",
              text: "Raison sociale, adresse, immatriculation et coordonnées : à compléter.",
            },
            {
              title: "Hébergement",
              text: "Prestataire, adresse et coordonnées : à compléter.",
            },
          ]
        : [
            {
              title: "Données collectées",
              text: "Les données utiles à la commande ou à une demande de devis sont limitées aux informations saisies dans les formulaires.",
            },
            {
              title: "Vos droits",
              text: "Les coordonnées du responsable de traitement et la procédure d’exercice des droits restent à compléter.",
            },
          ]
  }

  return (
    <main className="interior">
      <div className="editorialHead">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{pageContent?.titleFr ?? title}</h1>
        {intro && <p>{intro}</p>}
      </div>
      <section className="manifesto">
        <p className="eyebrow">Informations</p>
        <h2>{pageContent?.titleFr ?? title}</h2>
        <div>
          {sections.map((section, index) => (
            <article key={`${section.title}-${index}`}>
              <h3>{section.title}</h3>
              <p>{section.text}</p>
            </article>
          ))}
        </div>
        <button className="button dark" onClick={() => go("home")}>
          Retour à la boutique
        </button>
      </section>
    </main>
  )
}
