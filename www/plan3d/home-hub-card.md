# home-hub-card.js — carte du dashboard Accueil

## Historique
- 13/12/2026 : suppression des boutons Sieste / Calme, Tout éteindre (scénarios) et Cinéma, Dîner (ambiances), inutilisés. Les scripts `script.sieste_calme` et `script.tout_eteindre` restent dans HA.
- 13/12/2026 : à la place, boutons **Douche** (SdB à 23,5 °C, `script.chauffage_sdb_douche_boost`) et **Fin douche** (retour au mode horaire, `script.chauffage_sdb_retour_planning`).
- 13/12/2026 : dock des actions en pleine largeur (colonnes égales selon le nombre de boutons, au lieu de 8 colonnes fixes).
