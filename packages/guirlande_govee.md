# Guirlande de Noël Govee H70C5 (v1.0.0 · 06/12/2026)

Package : `packages/guirlande_govee.yaml`. Script : `scripts/govee_lan.py`.

## Pourquoi pas l'intégration officielle
La guirlande est sur le Wi-Fi IoT (VLAN 192.168.20.x, IP **192.168.20.20**, MAC d0:c9:07:7a:d2:bc). L'intégration « Govee lights local » la cherche par un message multicast, qui ne traverse pas les VLANs (« aucun appareil trouvé »). Les ordres envoyés directement à son IP passent : test du 06/12/2026, réponse H70C5, contrôle LAN actif.

## Fonctionnement
- `sensor.guirlande_govee_etat` : lit l'état toutes les 30 s (marche/arrêt, luminosité, couleur, température de blanc).
- `light.guirlande_de_noel` : marche/arrêt, luminosité, couleur RGB, blanc (2000–9000 K).
- `shell_command.govee_guirlande` : envoie l'ordre en UDP (port 4003), sans passer par le cloud.

## À savoir
- Réserver l'IP 192.168.20.20 dans Omada (sinon tout casse si elle change).
- Les scènes et effets de l'app Govee ne sont pas disponibles en local.
- Ajout de `shell_command` : un redémarrage de HA est nécessaire une fois.

- 12/12/2026 : `command_timeout` du capteur d'état passé de 10 à 20 s : quand la guirlande est débranchée, la lecture d'état dépassait 10 s et remplissait le journal (« Timeout for command », « Empty reply »).
- 2.2.1 (13/12/2026) : les scènes sont lancées par le cloud Govee (lightScene, cache id/paramId dans www/plan3d/govee_h70c5_cloudscenes.json) ; l envoi local ptReal était ignoré par la guirlande. Repli en local si le cloud est indisponible.
