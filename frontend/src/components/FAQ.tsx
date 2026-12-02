// MODIFIÉ : FAQ alimentée par l'API.
import { useState } from "react"
import { useShop } from "@/context/ShopContext"

export default function FAQ() {
  const { data } = useShop()
  const [open, setOpen] = useState(0)
  if (!data) return null
  const questions = data.faqs.filter((item) => item.isPublished)

  return (
    <section className="faq" id="faq">
      <div>
        <p className="eyebrow">Questions fréquentes</p>
        <h2>Tout savoir avant de commander.</h2>
      </div>
      <div>
        {questions.map((item, index) => (
          <article key={item.id}>
            <button onClick={() => setOpen(open === index ? -1 : index)}>
              <span>{item.questionFr}</span>
              <b>{open === index ? "−" : "+"}</b>
            </button>
            {open === index && <p>{item.answerFr}</p>}
          </article>
        ))}
      </div>
    </section>
  )
}
