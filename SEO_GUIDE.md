# Guide SEO - i.fleur - Site de fleurs à Antananarivo

## 📋 État actuel du SEO

Ce site est configuré pour apparaître dans les résultats de recherche Google. Voici ce qui est déjà en place :

### ✅ Configurations SEO déjà effectuées

#### 1. Balises meta automatiques (via Vite plugin)
À chaque `pnpm build`, ces balises sont injectées automatiquement dans le `<head>` :

- **Title** : `i.fleur — Boutique de fleurs à Antananarivo`
- **Meta description** : `Bouquets d'anthuriums et de fleurs de saison composées à Antananarivo. Livraison du lundi au samedi, abonnements et créations sur mesure.`
- **Meta robots** : `index=true, follow=true` (Google peut indexer le site)
- **Langue** : `fr` (français)
- **Open Graph** : Titre, description et image pour les partages sur les réseaux sociaux
- **Twitter Cards** : Format summary_large_image

#### 2. Fichier `.figma/make/site.json`
Ce fichier configurer les métadonnées SEO qui sont injectées dans le HTML lors du build.

#### 3. Fichier `frontend/index.html`
Déjà configuré avec :
- `<meta charset="UTF-8" />`
- `<meta name="viewport" content="width=device-width, initial-scale=1.0" />`

---

## 🚀 Étapes pour apparaître sur Google

### Étape 1 : Générer le build de production

```bash
cd /home/herirand/Documents/PERSO/FrontSiteDeFleur/FinalBoutique
pnpm build
```

Cela créera les fichiers de production dans le dossier `dist/`.

### Étape 2 : Héberger le site

Déposez les fichiers du dossier `dist/` sur votre hébergement (Vercel, Netlify, AWS, etc.).

### Étape 3 : Soumettre à Google Search Console

1. Allez sur [Google Search Console](https://search.google.com/search-console/)
2. Cliquez sur "Ajouter un site"
3. Entrez votre URL (ex: `http://votre-domaine.com` ou `https://votre-domaine.com`)
4. Choisissez la méthode de vérification :
   - **Méthode recommandée** : Ajouter la balise meta dans `frontend/index.html` (déjà présente)
   - **Méthode DNS** : Ajouter une enregistrement TXT chez votre hébergeur
5. Cliquez sur "Vérifier"

### Étape 3 : Soumettre le sitemap

1. Dans Google Search Console, allez dans "Sitemaps" dans le menu de gauche
2. Cliquez sur "Ajouter un sitemap"
3. Entrez : `http://votre-domaine.com/sitemap.xml`
4. Cliquez sur "Soumettre"

**Note** : Si vous n'avez pas de sitemap.xml, vous pouvez en créer un ou commencer sans (Google va quand même explorer votre site).

### Étape 4 : Attendre l'indexation

Google va commencer à explorer votre site. Cela peut prendre de quelques heures à quelques jours. Vous verrez ensuite :

- Combien de pages sont indexées
- Les mots-clés pour lesquels votre site apparaît
- Le taux de clics (CTR)
- Les éventuelles erreurs de crawl

## 📝 Contenu du guide à garder à jour

### Informations SEO du site

| Élément | Valeur |
|---------|--------|
| **Nom du site** | i.fleur |
| **Description** | Bouquets d'anthuriums et de fleurs de saison composées à Antananarivo. Livraison du lundi au samedi, abonnements et créations sur mesure. |
| **Titre de la page d'accueil** | i.fleur — Boutique de fleurs à Antananarivo |
| **Langue** | français (fr) |
| **Mots-clés principaux** | fleurs à Antananarivo, fleuriste Antananarivo, bouquet Antananarivo, livraison fleurs, fleuriste Antananarivo |
| **Emplacement** | Antananarivo, Madagascar |

### Pages importantes à indexer

1. **Page d'accueil** (`/`) - Page principale avec les coordonnées
2. **Page Contact** (`/contact`) - Formulaire de devis et coordonnées
3. **Page About** (`/about`) - À propos de l'atelier
4. **Pages produits** - Chaque produit a sa propre page
5. **Page News/Actualité** - Contenu régulièrement mis à jour

### Mots-clés à cibler

- "fleuriste Antananarivo"
- "bouquet à Antananarivo"
- "livraison fleurs Antananarivo"
- "composition florale Antananarivo"
- "abonnement fleurs Antananarivo"
- "fleurs pour mariage Antananarivo"

## ⚠️ Points d'attention

### ⚠️ Ce qui a été configuré mais nécessite validation

- **Image Open Graph** : `https://i.fleur/meta-image.jpg` estplaceholder. Remplacez par une vraie image de 1200×630 px.
- **Sitemap.xml** : Non généré automatiquement. À créer manuellement ou via un plugin.
- **Google Search Console** : Doit être configuré après le déploiement.
- **Backlinks** : Aucun lien entrant extérieur pour l'instant. Considérez des partenariats ou des annonces locales.

### ⚠️ Après le déploiement

1. Exécutez `pnpm build` depuis le dossier racine
2. Déposez les fichiers du dossier `dist/` sur votre hébergement
3. Ajoutez votre site à Google Search Console
4. Soumettez le sitemap
5. Vérifiez que Google peut crawler votre site (fichier robots.txt, si existant)

## 📅 Calendrier recommandé

- **Jour 1** : Lancer `pnpm build`, héberger le site
- **Jour 1-3** : Ajouter au Google Search Console, soumettre le sitemap
- **Jour 3-7** : Vérifier l'indexation, vérifier les erreurs
- **Semaine 2-4** : Affiner les mots-clés, ajouter du contenu régulier

---

*Guide créé le : 7 décembre 2026*
*Site : i.fleur - Boutique de fleurs à Antananarivo*