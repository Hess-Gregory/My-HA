# Noël – sapin de la salle à manger (v2.1.0 · 06/12/2026)

Package : `packages/noel.yaml` · Carte : `www/plan3d/noel-card.js` · Dashboard : **maison-noel** (menu « Noël », invisible pour Matteo).
Guirlande : Govee Christmas String Lights 2 **H70C5** (30 m, RGBWIC), voir `guirlande_govee.md`.

## Ce que fait le dashboard
| Onglet | Fonction | Liaison |
|---|---|---|
| Sapin | Dessin du sapin : la guirlande en spirale reprend la couleur réelle, anime les scènes, pulse en mode musique, montre les zones | – |
| Marche / luminosité | Bouton, curseur 1–100 % | Local |
| 🎨 Couleurs | 8 couleurs unies + couleur libre (16 M) | Local |
| 🕯️ Blancs | 6 blancs (2000–9000 K) + curseur | Local |
| ✨ Scènes | Catalogue Govee complet (130+), par catégorie, recherche, favoris ★ (mémorisés dans le navigateur) | Local (paquets « ptReal ») |
| 🎵 Musique | Modes musique avec le micro du contrôleur, sensibilité | Cloud Govee |
| 🧩 Zones | Couleur par zone en touchant les ampoules du sapin, 6 motifs (Noël, sucre d'orge…) | Cloud Govee |
| ⏰ Programme | Allumage au coucher du soleil ou à heure fixe, extinction à heure fixe, minuterie 15 min–2 h | HA |
| ℹ️ Infos | État local/cloud, mise à jour du catalogue, effets DIY de l'app | – |

## Activer le cloud (musique, zones, DIY)
Ajouter dans `secrets.yaml` : `govee_api_key: <ta clé>`, puis onglet Infos → « Mettre à jour ». Le script lit la clé dans secrets.yaml ; elle n'est jamais copiée ailleurs.

## Uniquement dans l'app Govee
Shape Mapping (vidéo), création d'effets DIY, bot IA, DreamView, Matter/Alexa/Google, firmware.

## Entités
`light.guirlande_de_noel`, `sensor.guirlande_govee_etat`, `input_boolean.noel_programme`, `input_select.noel_allumage_mode`, `input_datetime.noel_allumage` / `noel_extinction`, `input_text.noel_ambiance`, `timer.noel_minuterie`.

## Planning automatique (depuis le 13/12/2026)
Remplace l'ancien programme « coucher du soleil / heure fixe » : les réglages Programme de la carte (mode, heures) ne pilotent plus rien ; seul l'interrupteur **Programme automatique** (`input_boolean.noel_programme`) sert à couper tout le planning. La minuterie reste active.

Période : **du 6 décembre au 15 janvier inclus**, chaque année (`binary_sensor.noel_periode_du_sapin`).

| Jours | Horaire |
|---|---|
| Semaine (lun → ven) | 16h30 → 0h00 |
| Week-end (sam, dim) | 8h00 → 1h00 |
| Vacances de Noël (19/12 → 03/01) | 8h00 → 1h00 |
| Réveillons 24/12 et 31/12 | 8h00 → 4h00 |

`binary_sensor.noel_sapin_programme_allume` calcule l'état voulu (fenêtre du jour + débordement de la veille après minuit) ; l'automatisation `noel_sapin_planning` suit ce capteur et se recale au démarrage de HA. Le planning allume la guirlande sans imposer de couleur : la scène reste celle choisie dans Govee.

### Vitrine, panneau mural et barres LED sono
Automatisation `noel_hue_suivent_sapin`, active seulement pendant la période : `light.vitrine`, `light.salon_panneau_mural` et `light.lumieres_sono` s'allument et s'éteignent avec la guirlande et copient sa couleur (`rgb_color`, ou blanc en kelvins) et sa luminosité, 2 s après chaque changement. Une lampe éteinte à la main ou par « Bonne nuit » n'est pas rallumée par un changement de couleur ; elle le sera au prochain allumage du sapin.

## Lumières synchronisées et scènes (v3.0.0, 13/12/2026)
- `input_boolean.noel_harmonie` : active / coupe la synchronisation de la vitrine, du panneau mural et des barres sono.
- Une scène lancée depuis le dashboard écrit sa palette (2 à 4 couleurs, hex sans #, la **couleur dominante en premier**) dans `input_text.noel_palette` ; les 3 groupes de lampes prennent cette couleur dominante. Couleur unie : cette couleur ; blanc, musique : palette vide, couleur transmise par la guirlande.
- Palettes et noms français des 163 scènes : `www/plan3d/govee_h70c5_fr.json` (palette extraite de l'icône de chaque scène, corrigée à la main pour les scènes de Noël). Icônes locales : `www/plan3d/govee_icons/<id>.png`.
- Scène lancée depuis l'app Govee : Govee ne communique pas la scène (vérifié en local et dans le cloud, `lightScene` vide). L'automatisation `noel_palette_app_govee` efface alors la palette quand la couleur change (plus de 90 s après le dernier choix du dashboard) et les lampes reprennent la couleur unique transmise.

## Historique
- 3.0.0 (13/12/2026) : refonte complète du dashboard (design aligné sur Accueil, scènes en français avec palettes, lumières synchronisées sur la couleur dominante de la scène, planning affiché).
- 2.2.0 (13/12/2026) : planning saisonnier (semaine / week-end / vacances / réveillons) et synchronisation vitrine, panneau mural et sono sur les couleurs du sapin ; anciennes automatisations allumage / extinction supprimées.
- 1.0.0 (06/12/2026) : première version.
- 2.1.0 (06/12/2026) : cloud Govee — la carte détecte seule la clé ajoutée dans secrets.yaml, les erreurs du cloud (clé refusée, quota, réseau) s'affichent à l'écran ; le script vérifie le code de réponse Govee.
- 2.0.0 (06/12/2026) : refonte complète (sapin dessiné, scènes, musique, zones, minuterie, infos).

- **22/12/2026 – noel-card v3.1.0** : l'aperçu du sapin du dashboard s'anime comme le vrai : couleurs de la palette de la scène (`input_text.noel_palette`) + effet déduit du nom/catégorie de la scène Govee — *flux* (couleurs qui défilent le long de la guirlande, par défaut), *vague* (océan, aurore, arc-en-ciel), *respiration* (relaxation, émotion, doux), *scintillement* (étoiles, neige, feux d'artifice), *flamme* (feu, bougie), *fête* (disco, party, mode musique). Couleur/blanc fixe et zones restent statiques. Animation ~7 images/s, en pause quand l'écran est masqué.

- **22/12/2026 – correctif « tout passe en rose »** : quand le cloud Govee décroche quelques secondes (guirlande `unavailable` puis `on`), l'automatisation « Réglage depuis l'app Govee » croyait à un changement fait dans l'app et effaçait la palette. Tout retombait alors sur la dernière couleur unique connue de la guirlande (violet-rose 150,40,255) : sapin du dashboard, vitrine, panneau mural et barres sono. Elle ignore maintenant les retours d'indisponibilité (seul un vrai changement de couleur, guirlande allumée avant et après, compte).
