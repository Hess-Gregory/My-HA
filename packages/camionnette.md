# Camionette S30 – batterie BLUETTI Elite 30 V2 (v1.2.0 · 07/12/2026)

Dashboard **Camionette S30** (`/maison-camionnette/camionnette`), visible par toute la famille sauf Matteo.
Carte : `/config/www/plan3d/camionnette-card.js` · package : `packages/camionnette.yaml`.

## Ce que montre le dashboard
- Camionnette dessinée avec le niveau de batterie, état (en charge / en décharge / au repos / hors ligne), autonomie ou temps avant la charge complète, énergie restante (288 Wh).
- Flux d'énergie en direct : secteur et solaire → batterie → sorties AC et DC.
- Commandes : sortie AC, sortie DC, ECO AC/DC, veille, mode de fonctionnement (bloquées hors ligne).
- Indicateurs : en ligne (Wi-Fi maison), Bluetooth, heure de la dernière mise à jour.
- Historique de charge 24 h / 7 jours (min, max).
- Réglage des alertes et liste de toutes les mesures.

## Intégration
- Intégration officielle BLUETTI v1.0.6 copiée dans `custom_components/bluetti` (HACS n'est pas installé sur ce HA).
- Connexion par le compte Bluetti (OAuth) : c'est Grégory qui se connecte.
- Les entités sont trouvées automatiquement (plateforme `bluetti`) ; aucune entité codée en dur.
- La batterie n'envoie ses données que sur le Wi-Fi de la maison : loin de la maison, le dashboard garde la dernière valeur connue.

## Entités du package
- `sensor.camionnette_batterie` : niveau de batterie, dernière valeur connue.
- `binary_sensor.camionnette_connectee` : la batterie envoie des données en direct.
- `input_boolean.camionnette_alertes`, `input_number.camionnette_seuil_bas` (20 % par défaut).

## Alertes (téléphone de Greg)
- Retour à la maison avec une batterie sous le seuil (2 min après reconnexion).
- Charge terminée (100 %).
- Batterie sous 10 % depuis plus de 2 jours (contrôle aussi chaque jour à 18:47).

## Historique
- 1.2.0 (07/12/2026) : visuel « montage » (camionnette détourée sur un décor de ville de nuit aux couleurs du dashboard, ardoise et orange) ; consignes de connexion retirées de la carte ; correctif de l'intégration BLUETTI (l'appareil n'est plus retiré sur une réponse « non lié » isolée du cloud, il faut 20 réponses consécutives).
- 1.1.0 (06/12/2026) : photo réelle de la camionnette de Greg (image téléversée dans HA, traits bleus retirés) avec la jauge de batterie en dessous ; dessin conservé en secours ; couleurs ardoise/orange.
- 1.0.0 (06/12/2026) : création du dashboard, du package et installation de l'intégration.
- v1.2.2 (07/12/2026) : logo S30 fusionné dans le titre (fond transparent, S clair, sans bordure) ; montage camionnette nettoyé (blanc + pneus, contraste)
- v1.2.3 (07/12/2026) : flux d energie, entree Solaire remplacee par Allume-cigare (entree DC/PV alimentee contact mis), couleur orange
- 07/12/2026 : patch bluetti __init__.py, reactivation auto de l appareil lie (options.devices vide) au demarrage
- v2.0.0 (07/12/2026) : refonte complete - flux d energie anime style app BLUETTI (particules, anneau SOC, appareil Elite 30), tous les reglages exposes par l integration (switch/select/number/button, groupes, etat envoi), historique avec survol + seuil, more-info HA au clic, retour haptique
- 07/12/2026 : patch bluetti __init__.py, sondage cloud REST toutes les 60 s (websocket coupe -> appareil vu hors ligne)
- 07/12/2026 : diagnostic cloud - /ha/v2/devices dit en ligne+lie (valeurs a 0), /ha/v1/deviceStates dit hors ligne+non lie meme apres bindDevices OK -> probleme cote cloud BLUETTI ; sondage ramene a 15 min (BLUETTI deconseille le sondage)
- v2.0.3 (07/12/2026) : nouvelle photo de profil (camionnette propre) detouree sur fond ville nuit/orange ; 0 % hors ligne masque (valeur vide du cloud)

## Coupure des sorties quand Greg est à la maison (18/12/2026)
- **But** : économiser la batterie BLUETTI quand la camionnette est à l'arrêt à la maison.
- **Règle** : si `person.greg` est à la maison et que `input_boolean.camionnette_coupure_maison` est activé, les sorties **AC** et **DC** sont coupées — nuits (20h → 6h), week-end (vendredi 20h → lundi 6h) et journées en semaine.
- **Recharge du routeur 4G** : la sortie **DC/USB** est rallumée **10h → 11h** et **15h → 16h** (tous les jours, pour que le routeur ne se vide pas pendant le week-end et que la batterie reste joignable).
- **Départ** : dès que Greg quitte la maison, AC et DC sont rallumées.
- **Mécanique** : `binary_sensor.camionnette_sortie_ac_voulue` / `…_dc_voulue` calculent l'état voulu ; l'automatisation `camionnette_sorties_selon_presence` aligne les interrupteurs (au changement, au retour de la batterie en ligne, et toutes les 10 min pour réessayer).
- **Désactiver** : éteindre `input_boolean.camionnette_coupure_maison`.

- **24/12/2026 – 12 V forcé (réveillons)** : nouvel `input_datetime.camionnette_12v_forcee_jusqua`. Tant que cette date/heure n'est pas passée, `binary_sensor.camionnette_sortie_dc_voulue` reste vrai → la sortie 12 V/USB du BLUETTI n'est plus coupée quand Greg est à la maison (frigo allume-cigare). Réglé au 27/12/2026 03:30 (72 h). Pour prolonger (ex. Nouvel An) : changer la date du helper ; à l'échéance, la règle normale reprend toute seule. La sortie AC reste gérée comme avant.

- **24/12/2026 – dashboard v2.1.0, panneau « Coupure des sorties à la maison »** : état de la règle (automatique / suspendue jusqu'au… / désactivée, + 12 V forcé) et 3 boutons : *Actualiser les données BLUETTI* (`script.camionnette_actualiser_bluetti` = recharge l'intégration, utile quand le cloud décroche), *Pas de coupure pendant 24 h* (`script.camionnette_suspendre_coupure_24h` → `input_datetime.camionnette_coupure_suspendue_jusqua` ; devient *Reprendre la coupure*), *Désactiver la coupure* (coupe `input_boolean.camionnette_coupure_maison`) qui devient *Remettre en automatique*.

- **24/12/2026 – dashboard v2.2.0, flux d'énergie** : chaque liaison active montre le sens du courant (tirets qui défilent + points, du secteur/allume-cigare vers la batterie, de la batterie vers les sorties AC/DC ; vitesse selon la puissance). Sous chaque watt : ampères et tension. ⚠️ L'intégration BLUETTI ne fournit **que les watts** : la tension affichée est la tension nominale de la prise (230 V secteur/AC, 12 V allume-cigare/DC) et les ampères sont calculés (≈ W ÷ V). Une liaison ne s'anime que si la batterie annonce plus de 1 W.

- **24/12/2026 – dashboard v2.3.0** : sous la batterie, 4 cases : *Autonomie · X W* (selon la consommation actuelle : valeur BLUETTI en décharge, sinon calcul ≈ 85 % de l'énergie restante ÷ watts consommés), *Charge à 100 %* (valeur BLUETTI ou calcul énergie manquante ÷ watts nets entrants ; « Pleine » / « pas en charge »), *Énergie restante*, *Bilan*.

- **24/12/2026 – relève des données BLUETTI toutes les 2 min** (au lieu de 15) : `custom_components/bluetti/__init__.py` (sondage REST du cloud). Si le cloud BLUETTI se met à refuser (erreurs 429 / limite), revenir à 5 ou 15 min. Nécessite un redémarrage de HA.
