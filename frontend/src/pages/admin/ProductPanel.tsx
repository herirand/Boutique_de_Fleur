// NOUVEAU : CRUD produits, variantes et images connecté à l'API.
import { useMemo, useState } from 'react'
import type {
  ApiCategory,
  ApiMedia,
  ApiProduct,
  ApiProductChoiceConfig,
  ApiProductChoiceConfigEntry,
  ApiProductChoiceKind,
  ApiVariant,
} from '@/api/types'
import { useShop } from '@/context/ShopContext'
import { formatPrice } from '@/data/format'
import { apiErrorMessage, apiFetch } from '@/lib/api'
import { mediaUrl } from '@/lib/media'
import { primaryImage, primaryVariant } from '@/lib/catalog'
import {
  AdminEmpty,
  AdminLoading,
  AdminModal,
  AdminNotice,
  adminMoney,
  useAdminList,
} from './shared'

type ProductForm = {
  categoryId: string
  slug: string
  nameFr: string
  nameEn: string
  descriptionFr: string
  descriptionEn: string
  isActive: boolean
  isFeatured: boolean
  sortOrder: string
}

type VariantForm = {
  code: string
  labelFr: string
  labelEn: string
  priceAriary: string
  stockQuantity: string
  sortOrder: string
  isActive: boolean
}

const emptyProduct: ProductForm = {
  categoryId: '',
  slug: '',
  nameFr: '',
  nameEn: '',
  descriptionFr: '',
  descriptionEn: '',
  isActive: true,
  isFeatured: false,
  sortOrder: '0',
}

const emptyVariant: VariantForm = {
  code: '',
  labelFr: '',
  labelEn: '',
  priceAriary: '',
  stockQuantity: '',
  sortOrder: '0',
  isActive: true,
}

function toProductForm(product: ApiProduct): ProductForm {
  return {
    categoryId: String(product.category.id),
    slug: product.slug,
    nameFr: product.nameFr,
    nameEn: product.nameEn ?? '',
    descriptionFr: product.descriptionFr ?? '',
    descriptionEn: product.descriptionEn ?? '',
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    sortOrder: String(product.sortOrder),
  }
}

function toVariantForm(variant: ApiVariant): VariantForm {
  return {
    code: variant.code,
    labelFr: variant.labelFr,
    labelEn: variant.labelEn ?? '',
    priceAriary: String(variant.priceAriary),
    stockQuantity: variant.stockQuantity === null ? '' : String(variant.stockQuantity),
    sortOrder: String(variant.sortOrder),
    isActive: variant.isActive,
  }
}

export function ProductPanel() {
  const products = useAdminList<ApiProduct>('/admin/products')
  const categories = useAdminList<ApiCategory>('/admin/categories')
  const media = useAdminList<ApiMedia>('/admin/media')
  const [search, setSearch] = useState('')
  const [filterCategory, setFilterCategory] = useState('all')
  const [productOpen, setProductOpen] = useState(false)
  const [editing, setEditing] = useState<ApiProduct | null>(null)
  const [productForm, setProductForm] = useState<ProductForm>(emptyProduct)
  const [initialVariant, setInitialVariant] = useState<VariantForm>(emptyVariant)
  const [manage, setManage] = useState<ApiProduct | null>(null)
  const [variantOpen, setVariantOpen] = useState(false)
  const [editingVariant, setEditingVariant] = useState<ApiVariant | null>(null)
  const [variantForm, setVariantForm] = useState<VariantForm>(emptyVariant)
  const [mediaId, setMediaId] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [failure, setFailure] = useState('')
  // NOUVEAU : options Couleur/Forme du produit dans le modal Gérer.
  const { reload: reloadShop } = useShop()
  const [choices, setChoices] = useState<ApiProductChoiceConfig | null>(null)
  const [choicesLoading, setChoicesLoading] = useState(false)
  const [choicesSaving, setChoicesSaving] = useState(false)
  const [newColor, setNewColor] = useState('')
  const [newShape, setNewShape] = useState('')

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return products.items.filter((product) => {
      if (filterCategory !== 'all' && String(product.category.id) !== filterCategory) {
        return false
      }
      if (!term) return true
      return `${product.nameFr} ${product.slug}`.toLowerCase().includes(term)
    })
  }, [products.items, search, filterCategory])

  const refreshManage = async (id: number) => {
    const product = await apiFetch<ApiProduct>(`/admin/products/${id}`)
    setManage(product)
    return product
  }

  const startCreate = () => {
    setEditing(null)
    setProductForm({
      ...emptyProduct,
      categoryId: categories.items[0] ? String(categories.items[0].id) : '',
    })
    setInitialVariant(emptyVariant)
    setProductOpen(true)
    setFeedback('')
    setFailure('')
  }

  const startEdit = (product: ApiProduct) => {
    setEditing(product)
    setProductForm(toProductForm(product))
    setProductOpen(true)
    setFeedback('')
    setFailure('')
  }

  const saveProduct = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setFailure('')
    try {
      const body = {
        categoryId: Number(productForm.categoryId),
        slug: productForm.slug,
        nameFr: productForm.nameFr,
        nameEn: productForm.nameEn || null,
        descriptionFr: productForm.descriptionFr || null,
        descriptionEn: productForm.descriptionEn || null,
        isActive: productForm.isActive,
        isFeatured: productForm.isFeatured,
        sortOrder: Number(productForm.sortOrder || 0),
      }
      if (editing) {
        await apiFetch<ApiProduct>(`/admin/products/${editing.id}`, {
          method: 'PATCH',
          body,
        })
      } else {
        await apiFetch<ApiProduct>('/admin/products', {
          method: 'POST',
          body: {
            ...body,
            variants: [
              {
                code: initialVariant.code,
                labelFr: initialVariant.labelFr,
                labelEn: initialVariant.labelEn || null,
                priceAriary: Number(initialVariant.priceAriary),
                stockQuantity:
                  initialVariant.stockQuantity === ''
                    ? null
                    : Number(initialVariant.stockQuantity),
                sortOrder: Number(initialVariant.sortOrder || 0),
                isActive: initialVariant.isActive,
              },
            ],
          },
        })
      }
      setProductOpen(false)
      setFeedback(editing ? 'Produit mis à jour.' : 'Produit créé.')
      await products.reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const removeProduct = async (product: ApiProduct) => {
    if (!window.confirm(`Désactiver le produit « ${product.nameFr} » ?`)) return
    setFailure('')
    try {
      await apiFetch<void>(`/admin/products/${product.id}`, { method: 'DELETE' })
      setFeedback('Produit désactivé.')
      await products.reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  const openManage = (product: ApiProduct) => {
    setManage(product)
    setFeedback('')
    setFailure('')
    setMediaId(media.items[0] ? String(media.items[0].id) : '')
    // NOUVEAU : charge les options effectives du produit à l'ouverture.
    setChoices(null)
    setChoicesLoading(true)
    setNewColor('')
    setNewShape('')
    void loadChoices(product.id)
  }

  const startCreateVariant = () => {
    setEditingVariant(null)
    setVariantForm(emptyVariant)
    setVariantOpen(true)
    setFailure('')
  }

  const startEditVariant = (variant: ApiVariant) => {
    setEditingVariant(variant)
    setVariantForm(toVariantForm(variant))
    setVariantOpen(true)
    setFailure('')
  }

  const saveVariant = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!manage) return
    setSaving(true)
    setFailure('')
    try {
      const body = {
        code: variantForm.code,
        labelFr: variantForm.labelFr,
        labelEn: variantForm.labelEn || null,
        priceAriary: Number(variantForm.priceAriary),
        stockQuantity:
          variantForm.stockQuantity === '' ? null : Number(variantForm.stockQuantity),
        sortOrder: Number(variantForm.sortOrder || 0),
        isActive: variantForm.isActive,
      }
      if (editingVariant) {
        await apiFetch<ApiVariant>(
          `/admin/products/${manage.id}/variants/${editingVariant.id}`,
          { method: 'PATCH', body },
        )
      } else {
        await apiFetch<ApiVariant>(`/admin/products/${manage.id}/variants`, {
          method: 'POST',
          body,
        })
      }
      setVariantOpen(false)
      await refreshManage(manage.id)
      await products.reload()
      setFeedback(editingVariant ? 'Variante mise à jour.' : 'Variante ajoutée.')
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const removeVariant = async (variant: ApiVariant) => {
    if (!manage) return
    if (!window.confirm(`Désactiver la variante « ${variant.labelFr} » ?`)) return
    setFailure('')
    try {
      await apiFetch<void>(`/admin/products/${manage.id}/variants/${variant.id}`, {
        method: 'DELETE',
      })
      await refreshManage(manage.id)
      await products.reload()
      setFeedback('Variante désactivée.')
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  const addImage = async () => {
    if (!manage || !mediaId) return
    setFailure('')
    try {
      await apiFetch<void>(`/admin/products/${manage.id}/images`, {
        method: 'POST',
        body: { mediaId: Number(mediaId), isPrimary: manage.images.length === 0 },
      })
      await refreshManage(manage.id)
      await products.reload()
      setFeedback('Image ajoutée.')
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  const setPrimary = async (imageId: number) => {
    if (!manage) return
    setFailure('')
    try {
      const product = await apiFetch<ApiProduct>(
        `/admin/products/${manage.id}/images/${imageId}`,
        { method: 'PATCH', body: { isPrimary: true } },
      )
      setManage(product)
      await products.reload()
      setFeedback('Image principale mise à jour.')
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  const removeImage = async (imageId: number) => {
    if (!manage) return
    if (!window.confirm('Retirer cette image du produit ?')) return
    setFailure('')
    try {
      await apiFetch<void>(`/admin/products/${manage.id}/images/${imageId}`, {
        method: 'DELETE',
      })
      await refreshManage(manage.id)
      await products.reload()
      setFeedback('Image retirée.')
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    }
  }

  // NOUVEAU : gestion locale des options Couleur/Forme avant un PUT unique par type.
  const loadChoices = async (id: number) => {
    setFailure('')
    try {
      const config = await apiFetch<ApiProductChoiceConfig>(
        `/admin/products/${id}/choices`,
      )
      setChoices(config)
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setChoicesLoading(false)
    }
  }

  const updateChoiceEntries = (
    kind: ApiProductChoiceKind,
    updater: (entries: ApiProductChoiceConfigEntry[]) => ApiProductChoiceConfigEntry[],
  ) => {
    setChoices((current) => {
      if (!current) return current
      const key = kind === 'color' ? 'colors' : 'shapes'
      return {
        ...current,
        [key]: updater(current[key]),
        inherited: { ...current.inherited, [key]: false },
      }
    })
  }

  const addChoice = (kind: ApiProductChoiceKind) => {
    if (!choices) return
    const value = (kind === 'color' ? newColor : newShape).trim()
    if (!value) return
    const key = kind === 'color' ? 'colors' : 'shapes'
    if (choices[key].some((entry) => entry.labelFr.toLowerCase() === value.toLowerCase())) {
      return
    }
    updateChoiceEntries(kind, (entries) => [
      ...entries,
      {
        id: null,
        labelFr: value,
        labelEn: null,
        sortOrder: entries.length,
        isActive: true,
      },
    ])
    if (kind === 'color') setNewColor('')
    else setNewShape('')
  }

  const removeChoice = (kind: ApiProductChoiceKind, labelFr: string) => {
    updateChoiceEntries(kind, (entries) => entries.filter((entry) => entry.labelFr !== labelFr))
  }

  const moveChoice = (kind: ApiProductChoiceKind, index: number, delta: number) => {
    updateChoiceEntries(kind, (entries) => {
      const target = index + delta
      if (target < 0 || target >= entries.length) return entries
      const next = [...entries]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
  }

  const saveChoices = async (kind: ApiProductChoiceKind) => {
    if (!manage || !choices) return
    const key = kind === 'color' ? 'colors' : 'shapes'
    setChoicesSaving(true)
    setFailure('')
    try {
      const config = await apiFetch<ApiProductChoiceConfig>(
        `/admin/products/${manage.id}/choices/${kind}`,
        {
          method: 'PUT',
          body: {
            options: choices[key].map((entry, index) => ({
              labelFr: entry.labelFr,
              labelEn: entry.labelEn || null,
              sortOrder: index,
              isActive: true,
            })),
          },
        },
      )
      setChoices(config)
      await refreshManage(manage.id)
      await products.reload()
      await reloadShop()
      setFeedback('Options enregistrées.')
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setChoicesSaving(false)
    }
  }

  const resetChoices = async (kind: ApiProductChoiceKind) => {
    if (!manage) return
    const label = kind === 'color' ? 'Variété' : 'Forme'
    if (!window.confirm(`Réinitialiser les options ${label} aux valeurs globales ?`)) return
    setChoicesSaving(true)
    setFailure('')
    try {
      await apiFetch<void>(`/admin/products/${manage.id}/choices/${kind}`, {
        method: 'DELETE',
      })
      const config = await apiFetch<ApiProductChoiceConfig>(
        `/admin/products/${manage.id}/choices`,
      )
      setChoices(config)
      await refreshManage(manage.id)
      await products.reload()
      await reloadShop()
      setFeedback(`Options ${label} réinitialisées aux globales.`)
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setChoicesSaving(false)
    }
  }

  const renderChoiceEditor = (
    kind: ApiProductChoiceKind,
    title: string,
    placeholder: string,
  ) => {
    if (choicesLoading) {
      return (
        <section className="adminSubCard">
          <div className="adminCardHead">
            <h3>{title}</h3>
          </div>
          <AdminLoading />
        </section>
      )
    }
    if (!choices) {
      return (
        <section className="adminSubCard">
          <div className="adminCardHead">
            <h3>{title}</h3>
          </div>
          <AdminEmpty>Options indisponibles.</AdminEmpty>
        </section>
      )
    }
    const key = kind === 'color' ? 'colors' : 'shapes'
    const entries = choices[key]
    const inherited = choices.inherited[key]
    const inputValue = kind === 'color' ? newColor : newShape
    const setInputValue = kind === 'color' ? setNewColor : setNewShape

    return (
      <section className="adminSubCard">
        <div className="adminCardHead">
          <h3>{title}</h3>
          <span className={inherited ? 'status muted' : 'status'}>
            {inherited ? 'Hérité des globales' : 'Personnalisé'}
          </span>
        </div>
        <div className="adminInlineForm">
          <div className="adminInlineActions">
            <input
              placeholder={placeholder}
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  addChoice(kind)
                }
              }}
            />
            <button
              className="button dark"
              type="button"
              onClick={() => addChoice(kind)}
              disabled={!inputValue.trim()}
            >
              + Ajouter
            </button>
          </div>
          {entries.length === 0 ? (
            <AdminEmpty>Aucune option : les sélecteurs seront masqués.</AdminEmpty>
          ) : (
            <div className="adminDataTable adminChoiceTable">
              <div className="adminDataTableHead">
                <span>Libellé</span>
                <span>Position</span>
                <span>Actions</span>
              </div>
              {entries.map((entry, index) => (
                <article key={`${kind}-${entry.labelFr}`}>
                  <span>{entry.labelFr}</span>
                  <span>{index + 1}</span>
                  <span className="adminRowActions">
                    <button
                      type="button"
                      onClick={() => moveChoice(kind, index, -1)}
                      disabled={index === 0}
                    >
                      Monter
                    </button>
                    <button
                      type="button"
                      onClick={() => moveChoice(kind, index, 1)}
                      disabled={index === entries.length - 1}
                    >
                      Descendre
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => removeChoice(kind, entry.labelFr)}
                    >
                      Retirer
                    </button>
                  </span>
                </article>
              ))}
            </div>
          )}
          <div className="adminInlineActions">
            <button
              className="button ghost"
              type="button"
              onClick={() => void resetChoices(kind)}
              disabled={inherited || choicesSaving}
            >
              Réinitialiser aux globales
            </button>
            <button
              className="button dark"
              type="button"
              onClick={() => void saveChoices(kind)}
              disabled={inherited || choicesSaving}
            >
              {choicesSaving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="adminCard">
      <div className="adminCardHead">
        <div>
          <p className="eyebrow">Catalogue</p>
          <h2>Produits</h2>
        </div>
        <button className="button dark" type="button" onClick={startCreate}>
          + Nouveau produit
        </button>
      </div>
      <div className="adminFilters">
        <input
          placeholder="Rechercher un produit…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          value={filterCategory}
          onChange={(event) => setFilterCategory(event.target.value)}
        >
          <option value="all">Toutes les catégories</option>
          {categories.items.map((category) => (
            <option key={category.id} value={category.id}>
              {category.labelFr}
            </option>
          ))}
        </select>
      </div>
      {feedback && <AdminNotice tone="success">{feedback}</AdminNotice>}
      {failure && <AdminNotice>{failure}</AdminNotice>}
      {products.error && <AdminNotice>{products.error}</AdminNotice>}
      {products.loading ? (
        <AdminLoading />
      ) : filtered.length === 0 ? (
        <AdminEmpty>Aucun produit.</AdminEmpty>
      ) : (
        <div className="adminDataTable">
          <div className="adminDataTableHead">
            <span>Produit</span>
            <span>Catégorie</span>
            <span>Prix</span>
            <span>Statut</span>
            <span>Actions</span>
          </div>
          {filtered.map((product) => {
            const image = primaryImage(product)
            const variant = primaryVariant(product)
            return (
              <article key={product.id}>
                <span className="adminProductCell">
                  {image ? (
                    <img src={mediaUrl(image)} alt="" />
                  ) : (
                    <span className="adminImageFallback" aria-hidden="true" />
                  )}
                  <span>
                    {product.nameFr}
                    <small className="adminSubline">{product.slug}</small>
                  </span>
                </span>
                <span>{product.category.labelFr}</span>
                <span>{adminMoney(variant?.priceAriary ?? null)}</span>
                <span>
                  <span className={product.isActive ? 'status' : 'status muted'}>
                    {product.isActive ? 'Publié' : 'Masqué'}
                  </span>
                </span>
                <span className="adminRowActions">
                  <button type="button" onClick={() => openManage(product)}>
                    Gérer
                  </button>
                  <button type="button" onClick={() => startEdit(product)}>
                    Modifier
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => void removeProduct(product)}
                  >
                    Désactiver
                  </button>
                </span>
              </article>
            )
          })}
        </div>
      )}

      {productOpen && (
        <AdminModal
          title={editing ? 'Modifier le produit' : 'Nouveau produit'}
          onClose={() => setProductOpen(false)}
          wide
        >
          <form className="adminFormGrid" onSubmit={saveProduct}>
            <label>
              Nom (français)
              <input
                required
                value={productForm.nameFr}
                onChange={(event) =>
                  setProductForm((current) => ({ ...current, nameFr: event.target.value }))
                }
              />
            </label>
            <label>
              Slug
              <input
                required
                value={productForm.slug}
                onChange={(event) =>
                  setProductForm((current) => ({ ...current, slug: event.target.value }))
                }
              />
            </label>
            <label>
              Catégorie
              <select
                required
                value={productForm.categoryId}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    categoryId: event.target.value,
                  }))
                }
              >
                <option value="" disabled>
                  Choisir une catégorie
                </option>
                {categories.items.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.labelFr}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nom (anglais)
              <input
                value={productForm.nameEn}
                onChange={(event) =>
                  setProductForm((current) => ({ ...current, nameEn: event.target.value }))
                }
              />
            </label>
            <label className="wide">
              Description (français)
              <textarea
                rows={4}
                value={productForm.descriptionFr}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    descriptionFr: event.target.value,
                  }))
                }
              />
            </label>
            <label className="wide">
              Description (anglais)
              <textarea
                rows={4}
                value={productForm.descriptionEn}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    descriptionEn: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              Ordre
              <input
                type="number"
                value={productForm.sortOrder}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    sortOrder: event.target.value,
                  }))
                }
              />
            </label>
            <label className="checkboxLabel">
              <input
                type="checkbox"
                checked={productForm.isActive}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    isActive: event.target.checked,
                  }))
                }
              />
              Produit publié
            </label>
            <label className="checkboxLabel">
              <input
                type="checkbox"
                checked={productForm.isFeatured}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    isFeatured: event.target.checked,
                  }))
                }
              />
              Produit mis en avant
            </label>
            {!editing && (
              <>
                <h3 className="wide adminFormSection">Première variante</h3>
                <label>
                  Code
                  <input
                    required
                    value={initialVariant.code}
                    onChange={(event) =>
                      setInitialVariant((current) => ({
                        ...current,
                        code: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Libellé
                  <input
                    required
                    value={initialVariant.labelFr}
                    onChange={(event) =>
                      setInitialVariant((current) => ({
                        ...current,
                        labelFr: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Prix (Ar)
                  <input
                    type="number"
                    min={0}
                    required
                    value={initialVariant.priceAriary}
                    onChange={(event) =>
                      setInitialVariant((current) => ({
                        ...current,
                        priceAriary: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Stock <small>vide = illimité</small>
                  <input
                    type="number"
                    min={0}
                    value={initialVariant.stockQuantity}
                    onChange={(event) =>
                      setInitialVariant((current) => ({
                        ...current,
                        stockQuantity: event.target.value,
                      }))
                    }
                  />
                </label>
              </>
            )}
            {failure && <AdminNotice>{failure}</AdminNotice>}
            <div className="adminFormActions">
              <button
                type="button"
                className="button ghost"
                onClick={() => setProductOpen(false)}
              >
                Annuler
              </button>
              <button className="button dark" disabled={saving}>
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {manage && (
        <AdminModal
          title={`Gérer · ${manage.nameFr}`}
          onClose={() => setManage(null)}
          wide
        >
          <div className="adminStack">
            {feedback && <AdminNotice tone="success">{feedback}</AdminNotice>}
            {failure && <AdminNotice>{failure}</AdminNotice>}
            <section className="adminSubCard">
              <div className="adminCardHead">
                <h3>Variantes</h3>
                <button className="button dark" type="button" onClick={startCreateVariant}>
                  + Variante
                </button>
              </div>
              {manage.variants.length === 0 ? (
                <AdminEmpty>Aucune variante.</AdminEmpty>
              ) : (
                <div className="adminDataTable">
                  <div className="adminDataTableHead">
                    <span>Libellé</span>
                    <span>Code</span>
                    <span>Prix</span>
                    <span>Stock</span>
                    <span>Statut</span>
                    <span>Actions</span>
                  </div>
                  {manage.variants.map((variant) => (
                    <article key={variant.id}>
                      <span>{variant.labelFr}</span>
                      <span>{variant.code}</span>
                      <span>{formatPrice(variant.priceAriary)}</span>
                      <span>{variant.stockQuantity ?? '∞'}</span>
                      <span>
                        <span className={variant.isActive ? 'status' : 'status muted'}>
                          {variant.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </span>
                      <span className="adminRowActions">
                        <button type="button" onClick={() => startEditVariant(variant)}>
                          Modifier
                        </button>
                        <button
                          type="button"
                          className="danger"
                          onClick={() => void removeVariant(variant)}
                        >
                          Retirer
                        </button>
                      </span>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="adminSubCard">
              <div className="adminCardHead">
                <h3>Images</h3>
                <div className="adminInlineActions">
                  <select value={mediaId} onChange={(event) => setMediaId(event.target.value)}>
                    <option value="">Choisir un média</option>
                    {media.items.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.originalFilename ?? entry.storagePath}
                      </option>
                    ))}
                  </select>
                  <button
                    className="button dark"
                    type="button"
                    onClick={() => void addImage()}
                    disabled={!mediaId}
                  >
                    Ajouter
                  </button>
                </div>
              </div>
              {manage.images.length === 0 ? (
                <AdminEmpty>Aucune image associée.</AdminEmpty>
              ) : (
                <div className="adminProductImages">
                  {manage.images.map((image) => (
                    <article key={image.mediaId}>
                      <img src={mediaUrl(image.url)} alt={image.altFr ?? ''} />
                      {image.isPrimary && <span className="status">Principale</span>}
                      <div className="adminRowActions">
                        {!image.isPrimary && (
                          <button type="button" onClick={() => void setPrimary(image.mediaId)}>
                            Définir principale
                          </button>
                        )}
                        <button
                          type="button"
                          className="danger"
                          onClick={() => void removeImage(image.mediaId)}
                        >
                          Retirer
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* NOUVEAU : options Couleur/Forme propres au produit. */}
            {renderChoiceEditor('color', 'Options Variété', 'Nouvelle variété…')}
            {renderChoiceEditor('shape', 'Options Forme', 'Nouvelle forme…')}
          </div>
        </AdminModal>
      )}

      {variantOpen && (
        <AdminModal
          title={editingVariant ? 'Modifier la variante' : 'Nouvelle variante'}
          onClose={() => setVariantOpen(false)}
        >
          <form className="adminFormGrid" onSubmit={saveVariant}>
            <label>
              Code
              <input
                required
                value={variantForm.code}
                onChange={(event) =>
                  setVariantForm((current) => ({ ...current, code: event.target.value }))
                }
              />
            </label>
            <label>
              Libellé (français)
              <input
                required
                value={variantForm.labelFr}
                onChange={(event) =>
                  setVariantForm((current) => ({ ...current, labelFr: event.target.value }))
                }
              />
            </label>
            <label>
              Libellé (anglais)
              <input
                value={variantForm.labelEn}
                onChange={(event) =>
                  setVariantForm((current) => ({ ...current, labelEn: event.target.value }))
                }
              />
            </label>
            <label>
              Prix (Ar)
              <input
                type="number"
                min={0}
                required
                value={variantForm.priceAriary}
                onChange={(event) =>
                  setVariantForm((current) => ({
                    ...current,
                    priceAriary: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              Stock <small>vide = illimité</small>
              <input
                type="number"
                min={0}
                value={variantForm.stockQuantity}
                onChange={(event) =>
                  setVariantForm((current) => ({
                    ...current,
                    stockQuantity: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              Ordre
              <input
                type="number"
                value={variantForm.sortOrder}
                onChange={(event) =>
                  setVariantForm((current) => ({
                    ...current,
                    sortOrder: event.target.value,
                  }))
                }
              />
            </label>
            <label className="checkboxLabel wide">
              <input
                type="checkbox"
                checked={variantForm.isActive}
                onChange={(event) =>
                  setVariantForm((current) => ({
                    ...current,
                    isActive: event.target.checked,
                  }))
                }
              />
              Variante active
            </label>
            {failure && <AdminNotice>{failure}</AdminNotice>}
            <div className="adminFormActions">
              <button type="button" className="button ghost" onClick={() => setVariantOpen(false)}>
                Annuler
              </button>
              <button className="button dark" disabled={saving}>
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}
    </section>
  )
}
