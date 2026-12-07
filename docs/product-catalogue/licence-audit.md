# Audit de licence — catalogue pilote photo

Relevé du **3 décembre 2026**. Sources consultées publiquement, sans compte, sans contournement
de captcha, de paywall ou de restriction d'accès. Les pages citées ont été lues telles quelles ;
les extraits sont reproduits mot pour mot, dans leur langue d'origine, parce qu'une reformulation
changerait leur portée.

## Conclusion

**Pilote annulé le 3 décembre 2026.** Les 18 images ont été supprimées de `public/products/`, les
cinq produits retirés des aperçus, et ce document ne vaut plus que comme trace de recherche. Les
produits et les photos seront ajoutés manuellement par le propriétaire, à partir de ses propres
articles et prises de vue. Ce qui suit conserve l'état de la vérification menée avant ce retrait.

Aucun des cinq fournisseurs ne concède publiquement de droit de réutilisation commerciale de ses
photos produit : AS Colour renvoie à un Brand Guideline illisible, Hypland et Algerian Touch
revendiquent la propriété de leurs visuels, Azteca Soccer interdit explicitement la reproduction,
et Nike ne distribue ses photos que par ses revendeurs officiels.

Le propriétaire de DZ WEAR a déclaré le **3 décembre 2026** qu'il prend personnellement en charge
les autorisations et les démarches liées aux droits d'utilisation. Le travail de catalogue est donc
autorisé sur cette base, chaque produit portant le statut `PROPRIÉTAIRE AUTORISÉ`. Aucune
autorisation écrite de fournisseur n'est encore au dossier, et **aucune image n'est publiable en
production avant l'accord explicite du propriétaire**.

---

## A1 — AS Colour, page « Assets / Downloads »

<https://ascolour.com/downloads> — HTTP 200, consulté le 2026-12-03.

> **Product Images**
> View and download all of our product imagery, sorted into folders by product name and code.
> Please refer to our Brand Guideline below for specific information on use.

Lecture : la page autorise le téléchargement, mais **subordonne explicitement l'usage** au Brand
Guideline. Elle ne concède aucun droit de réutilisation commerciale.

## A2 — AS Colour, Conditions générales

<https://ascolour.com/terms-conditions/> — HTTP 200, consulté le 2026-12-03 (40 438 caractères
de texte extraits, recherche sur `copyright`, `intellectual property`, `imagery`, `photograph`,
`licen`, `reproduce`, `trademark`).

> This Agreement does not transfer to you any intellectual property owned by AS Colour or third
> parties, and all rights, titles, and interests in and to such property will remain (as between
> the parties) solely with AS Colour.

> Your use of the Website and Services grants you no right or license to reproduce or otherwise
> use any of AS Colour or third party trademarks.

Lecture, avec la précision qui s'impose : la seconde phrase vise les **marques**, pas les photos.
Mais aucune clause ne concède de licence sur les images produit ; la seule mention d'un droit de
reproduction est celle qui le **nie**.

## A3 — AS Colour, Brand Guideline (Box)

Lien publié depuis la page A1 : <https://ascolour.box.com/s/q62hmayrt7b3dayf66539loiqk41mswj>
(fichier `ASC_BRAND_GUIDELINES_26.pdf`, 12 pages).

- La prévisualisation publique s'ouvre sans compte (HTTP 200) mais n'expose le **texte que des
  pages 1 et 2** ; les pages 3 à 12 sont rendues en images non textuelles.
- Le téléchargement direct du fichier répond **HTTP 403**.
- Aucune tentative de contournement n'a été faite.

Seul extrait lisible, page 2 :

> Brand Book — They contain all the logos and other graphic assets that have been developed for
> use by AS Colour. These brand identity guidelines have been created for users of the AS Colour
> brand assets.

Lecture : le document encadre l'usage des **logos et éléments graphiques**. Les règles applicables
aux **photographies produit** figurent vraisemblablement dans les pages illisibles. La permission
ne peut donc pas être établie par ce document.

## A4 — Fournisseurs écartés pendant la recherche

| Source | Constat | Statut |
| --- | --- | --- |
| Stanley/Stella | Conditions générales : les photos et textes servent « exclusively to promote the STANLEY/STELLA brand, and no other use is permitted » (§10.2 relevé lors de la recherche ; page non ré-archivée depuis, le lien consulté répond désormais 404). | Refus explicite |
| Blankstyle | Conditions générales parcourues : aucune clause concédant un droit de réutilisation des visuels. | Pas de licence |
| Printful | Conditions d'utilisation parcourues : aucune licence de réutilisation des photos produit ou des mockups. | Pas de licence |
| Gildan, AWDis, Uneek | Bibliothèques d'images derrière compte revendeur. | Accès restreint |
| Wikimedia Commons | Recherches sur les cinq univers : photos d'événements, de rue, de supporters ; quelques ensembles de marques déposés en CC BY-SA (Hoodype, Culture Japan Apparel) sans vue studio multiple ni fiche produit vérifiable. | Inadapté |
| Openverse | Même constat : aucun ensemble produit multi-vues sous CC0/BY/BY-SA. | Inadapté |

## A5 — Décision du propriétaire (3 décembre 2026)

Instruction reçue, citée telle quelle :

> « Je confirme que je prends personnellement en charge les autorisations et les démarches liées
> aux droits d'utilisation des images. Tu es donc autorisé à utiliser les 8 photos AS Colour déjà
> téléchargées pour préparer le catalogue DZ WEAR […] Je prends en charge les démarches et
> autorisations nécessaires avant publication. […] Attends mon autorisation explicite avant
> publication en production. »

Conséquences enregistrées dans le manifeste :

- statut par produit : `PROPRIÉTAIRE AUTORISÉ — RIGHTS CLEARANCE HANDLED BY THE DZ WEAR OWNER` ;
- `written_permission_on_file: false` — aucune autorisation écrite de fournisseur n'est encore au
  dossier, et le manifeste le dit ;
- `production_publication: awaiting explicit owner approval` ;
- interdiction maintenue de modifier le vêtement, sa couleur ou son design.

## A6 — Position des trois nouveaux fournisseurs

| Fournisseur | Produit retenu | Clause relevée le 2026-12-03 | Portée |
| --- | --- | --- | --- |
| Hypland | Demon Slayer Checkered Gradient Hoodie (Green) | Conditions générales : « …images, illustrations, designs, icons, photographs, video clips, written, and other materials that appear as part of this site … are owned, controlled, and/or used under license or with other legal authority by Hypland. » | Propriété revendiquée, aucune concession de réutilisation. |
| Nike / Azteca Soccer | Chivas de Guadalajara Men's Stadium SE 2026/27 Jersey | Conditions générales d'Azteca Soccer : « You agree not to reproduce, duplicate, copy, sell, resell or exploit any portion of the Service… » | Reproduction explicitement interdite. |
| Algerian Touch | Jersey Collector « 58 » | Conditions générales : « …de licence. Vous ne pouvez les utiliser sans l'autorisation écrite préalable de ALGERIAN TOUCH. » | Autorisation écrite préalable exigée. |

Lecture commune : aucune de ces boutiques ne concède de licence de réutilisation. Les photos sont
donc préparées sous la seule responsabilité du propriétaire, qui a déclaré s'occuper des
autorisations.

## A7 — Retrait des images (3 décembre 2026)

Instruction reçue, citée telle quelle :

> « Annule complètement l'utilisation des 5 produits et des 18 photos du pilote. […] Garde
> pilot-manifest.json, licence-audit.md et les rapports comme archives de recherche, sans les
> considérer comme un catalogue publiable. […] Désormais, les produits et les photos seront
> ajoutés manuellement par moi, à partir de mes propres produits et photos réelles. »

Conséquences appliquées :

- les 18 fichiers WebP ont été supprimés de `public/products/` — le dossier n'existe plus ;
- les aperçus `_preview` ont été régénérés sans aucun produit ni chemin `/products/…` ;
- ce document et le manifeste restent, marqués **archive de recherche, non publiable** ;
- les vignettes de travail `_review/` et le dossier `evaluation/` ont été supprimés : plus aucune
  copie d'image du pilote ne subsiste, ni dans le dépôt, ni dans le dossier de travail ;

---

## Ce qui n'a pas été fait — et ne le sera pas

- Aucune image générée par IA, aucun mockup inventé : les candidats qui n'en proposaient pas moins
  ont été rejetés (voir la note « algeria-design » du manifeste).
- Aucune vue fabriquée : chaque vue écrite provient de la galerie de la fiche officielle, et les
  vues absentes sont déclarées absentes.
- Aucune retouche du vêtement, de sa couleur ou de son design : décodage puis ré-encodage WebP q82
  uniquement.
- Aucune photo de concurrent utilisée sans autorisation.
- Aucun contournement de captcha, de paywall, de login ou de restriction d'accès ; le 403 de Box
  a été constaté et respecté.
- Aucune écriture Supabase, aucun produit créé, aucun prix, stock ou variante modifié.
- Aucun commit, push, merge ni déploiement ; `origin` n'a pas été touché.

## Et maintenant

La question de la publication ne se pose plus pour ces images : elles sont retirées. Le storefront
recevra les produits et les photos du propriétaire, pris sur ses propres articles — la seule source
dont les droits sont établis sans dépendre d'un tiers. Les modèles de demande d'autorisation
(`permission-request-fr.md`, `permission-request-en.md`) restent au dossier au cas où le
propriétaire voudrait un jour réutiliser un visuel de marque.
