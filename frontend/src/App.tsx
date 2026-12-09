import { useState } from "react"
import type { ApiOrder, ApiProduct } from "@/api/types"
import type { Page } from "@/types"
import { AuthProvider } from "@/context/AuthContext"
import { CartProvider, useCart } from "@/context/CartContext"
import { ShopProvider, useShop } from "@/context/ShopContext"
import Footer from "@/components/Footer"
import Header from "@/components/Header"
import Toast from "@/components/Toast"
import About from "@/pages/About"
import Admin from "@/pages/Admin"
import Checkout from "@/pages/Checkout"
import Confirmation from "@/pages/Confirmation"
import Contact from "@/pages/Contact"
import Gallery from "@/pages/Gallery"
import Home from "@/pages/Home"
import InformationPage from "@/pages/InformationPage"
import Login from "@/pages/Login"
import News from "@/pages/News"
import ProductDetail from "@/pages/ProductDetail"
import Products from "@/pages/Products"
import TrackOrder from "@/pages/TrackOrder"

function AppContent() {
  const { loading, error, reload } = useShop()
  const cart = useCart()
  const [page, setPage] = useState<Page>("home")
  const [toast, setToast] = useState("")
  const [menu, setMenu] = useState(false)
  const [detail, setDetail] = useState<ApiProduct | null>(null)
  const [contactIntent, setContactIntent] = useState<string | undefined>()
  const [lastOrder, setLastOrder] = useState<ApiOrder | null>(null)

  const go = (next: Page, intent?: string) => {
    setPage(next)
    setContactIntent(next === "contact" ? intent : undefined)
    setMenu(false)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const openDetail = (product: ApiProduct) => {
    setDetail(product)
    go("produit")
  }

  const goSection = (id: string) => {
    setMenu(false)
    if (page === "produits") {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })
    } else {
      setPage("produits")
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })
      }, 60)
    }
  }

  const add = (item: Parameters<typeof cart.addItem>[0], quantity: number) => {
    cart.addItem(item, quantity)
    setToast(`${item.name} a été ajouté au panier`)
    window.setTimeout(() => setToast(""), 2600)
  }

  if (page === "login") return <Login go={go} />
  if (page === "admin") return <Admin go={go} />
  if (page === "confirmation") {
    return <Confirmation order={lastOrder} go={go} />
  }

  if (loading) {
    return (
      <main className="empty">
        <p className="eyebrow">L’atelier</p>
        <h1>Chargement des fleurs…</h1>
      </main>
    )
  }

  if (error) {
    return (
      <main className="empty">
        <p className="eyebrow">Connexion</p>
        <h1>La boutique est momentanément indisponible.</h1>
        <p>{error}</p>
        <button className="button dark" onClick={() => void reload()}>
          Réessayer
        </button>
      </main>
    )
  }

  return (
    <div className="site">
      <Header
        go={go}
        goSection={goSection}
        cartCount={cart.count}
        menu={menu}
        onToggleMenu={() => setMenu(!menu)}
      />
      {page === "home" && (
        <Home add={add} go={go} openDetail={openDetail} />
      )}
      {page === "produits" && (
        <Products add={add} go={go} openDetail={openDetail} />
      )}
      {page === "nouveautes" && <News />}
      {page === "produit" && detail && (
        <ProductDetail key={detail.id} product={detail} add={add} go={go} />
      )}
      {page === "checkout" && (
        <Checkout go={go} onOrderCreated={setLastOrder} />
      )}
      {page === "suivi" && <TrackOrder go={go} />}
      {page === "contact" && <Contact initialEventType={contactIntent} />}
      {page === "gallery" && <Gallery go={go} />}
      {page === "about" && <About go={go} />}
      {page === "delivery" && <InformationPage type="delivery" go={go} />}
      {page === "legal" && <InformationPage type="legal" go={go} />}
      {page === "privacy" && <InformationPage type="privacy" go={go} />}
      <Footer go={go} />
      {toast && <Toast message={toast} onCheckout={() => go("checkout")} />}
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ShopProvider>
        <CartProvider>
          <AppContent />
        </CartProvider>
      </ShopProvider>
    </AuthProvider>
  )
}
