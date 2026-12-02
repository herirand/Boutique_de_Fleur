// NOUVEAU : sélections saisonnières par cases à cocher.
import { useEffect, useState } from 'react'
import type { ApiSeason, ApiSeasonalEntry } from '@/api/types'
import { useShop } from '@/context/ShopContext'
import { seasonLabels } from '@/data/seasons'
import { apiErrorMessage, apiFetch } from '@/lib/api'
import {
  AdminLoading,
  AdminNotice,
  useAdminList,
} from './shared'

const seasons: ApiSeason[] = ['printemps', 'ete', 'automne', 'hiver']

export function SeasonalPanel() {
  const { data } = useShop()
  const { items, loading, error, reload } = useAdminList<ApiSeasonalEntry>('/admin/seasonal')
  const [drafts, setDrafts] = useState<Partial<Record<ApiSeason, number[]>>>({})
  const [savingSeason, setSavingSeason] = useState<ApiSeason | null>(null)
  const [feedback, setFeedback] = useState('')
  const [failure, setFailure] = useState('')

  useEffect(() => {
    const next: Partial<Record<ApiSeason, number[]>> = {}
    for (const entry of items) {
      next[entry.season] = entry.products.map((product) => product.id)
    }
    setDrafts(next)
  }, [items])

  if (!data) return null

  const selected = (season: ApiSeason): number[] => {
    if (drafts[season]) return drafts[season]
    return items.find((entry) => entry.season === season)?.products.map((p) => p.id) ?? []
  }

  const toggle = (season: ApiSeason, productId: number) => {
    setDrafts((current) => {
      const values = current[season] ?? selected(season)
      return {
        ...current,
        [season]: values.includes(productId)
          ? values.filter((id) => id !== productId)
          : [...values, productId],
      }
    })
  }

  const save = async (season: ApiSeason) => {
    setSavingSeason(season)
    setFailure('')
    setFeedback('')
    try {
      await apiFetch<ApiSeasonalEntry>(`/admin/seasonal/${season}`, {
        method: 'PUT',
        body: { productIds: selected(season) },
      })
      setFeedback(`Sélection ${seasonLabels[season]} enregistrée.`)
      await reload()
    } catch (caught) {
      setFailure(apiErrorMessage(caught))
    } finally {
      setSavingSeason(null)
    }
  }

  return (
    <div className="adminStack">
      {feedback && <AdminNotice tone="success">{feedback}</AdminNotice>}
      {failure && <AdminNotice>{failure}</AdminNotice>}
      {error && <AdminNotice>{error}</AdminNotice>}
      {loading ? (
        <AdminLoading />
      ) : (
        <div className="adminSeasonGrid">
          {seasons.map((season) => (
            <section className="adminCard" key={season}>
              <div className="adminCardHead">
                <div>
                  <p className="eyebrow">Saison</p>
                  <h2>{seasonLabels[season]}</h2>
                </div>
                <button
                  className="button dark"
                  type="button"
                  disabled={savingSeason === season}
                  onClick={() => void save(season)}
                >
                  {savingSeason === season ? 'Enregistrement…' : 'Enregistrer'}
                </button>
              </div>
              <div className="adminCheckList">
                {data.products.map((product) => (
                  <label key={product.id}>
                    <input
                      type="checkbox"
                      checked={selected(season).includes(product.id)}
                      onChange={() => toggle(season, product.id)}
                    />
                    <span>{product.nameFr}</span>
                    <small>{product.category.labelFr}</small>
                  </label>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
