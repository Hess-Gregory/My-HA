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

## Historique
- 1.0.0 (06/12/2026) : première version.
- 2.1.0 (06/12/2026) : cloud Govee — la carte détecte seule la clé ajoutée dans secrets.yaml, les erreurs du cloud (clé refusée, quota, réseau) s'affichent à l'écran ; le script vérifie le code de réponse Govee.
- 2.0.0 (06/12/2026) : refonte complète (sapin dessiné, scènes, musique, zones, minuterie, infos).
