// NOUVEAU : libellés et textes éditoriaux des saisons (le contenu produits vient de l'API).
import type { ApiSeason } from '@/api/types'

export const seasonLabels: Record<ApiSeason, string> = {
  printemps: 'Printemps',
  ete: 'Été',
  automne: 'Automne',
  hiver: 'Hiver',
}

export const seasonNotes: Record<ApiSeason, string> = {
  printemps:
    'Premières fleurs de saison, roses de jardin et orchidées parfumées arrivent à l’atelier.',
  ete:
    'Compositions fraîches, anthuriums laqués et plantes qui aiment la lumière.',
  automne:
    'Palettes plus profondes, roses serrées et feuillages qui tiennent longtemps.',
  hiver:
    'Orchidées durables et compositions généreuses prennent le relais à l’atelier.',
}
