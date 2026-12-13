# chambre_enfants.yaml — Plafonnier du ventilateur (chambre enfants)

`switch.plafonnier_chambre_enfants` envoie les codes appris « True » (allumer) et « False » (éteindre) du device Broadlink `ventillateur_plafond_chambre` via `remote.cellule_remonte_salon`.

- Pas de retour d'état (infrarouge / radio) : l'interrupteur est **optimiste**, il affiche le dernier ordre envoyé. Si quelqu'un utilise la télécommande physique, l'état affiché peut être faux : un appui remet tout d'accord.
- Les autres fonctions (blanc chaud / froid, intensité, RGB, ventilation) restent des boutons d'action dans les dashboards Éclairage et Ma maison › Chambre enfants.

## Veilleuse d'Hugo (provisoire, depuis le 13/12/2026)
La lampe Hue « Chevet » (`light.salle_a_manger_chevet`, rangée dans la salle à manger dans HA) est installée provisoirement dans la chambre enfants comme veilleuse.

- Tous les jours de **20h00 à 6h30** : rouge, **40 %**.
- **Bonne nuit** l'éteint (elle fait toujours partie de son extinction) : l'automatisation la rallume 5 s après. Même chose si quelqu'un l'éteint à la main pendant la nuit.
- **Personne à la maison** = alarme Ajax groupe Maison armée en total (`armed_away`) : elle reste éteinte ; elle se rallume au désarmement si on est encore dans la plage.
- À **6h30** elle s'éteint.
- Interrupteur `input_boolean.veilleuse_hugo` : le couper suspend la veilleuse. Quand la lampe retourne au salon : supprimer le bloc « Veilleuse d'Hugo » de `chambre_enfants.yaml`.
