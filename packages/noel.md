# Noël (v1.0.0 · 06/12/2026)

Package : `packages/noel.yaml`. Carte : `www/plan3d/noel-card.js`. Dashboard : **maison-noel** (validé d'abord dans la vue « noel » du dashboard test).

## Entités
- `light.guirlande_de_noel` : guirlande Govee H70C5 (voir `guirlande_govee.md`).
- `input_boolean.noel_programme` : allumage automatique 15 min avant le coucher du soleil.
- `input_datetime.noel_extinction` : heure d'extinction automatique (réglable dans le dashboard).

## Carte
- Compte à rebours jusqu'au réveillon et au Nouvel An.
- Gros bouton marche/arrêt, luminosité, 8 ambiances (blanc chaud, blanc neige, rouge, vert, or, bleu, violet, rose).
- Programme automatique, flocons animés (coupés si le système demande moins d'animations).
- Pied de page de versioning.
