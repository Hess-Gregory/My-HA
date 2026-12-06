#!/usr/bin/env python3
"""Pilotage local (LAN API Govee) d'un appareil Govee par son IP, sans découverte multicast.
Usage : govee_lan.py IP status | on | off | brightness N | rgb R G B | kelvin K
Créé le 06/12/2026 pour la guirlande H70C5 (VLAN IoT, la découverte officielle ne traverse pas les VLANs)."""
import json, socket, sys, time

def send(ip, cmd, data):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.sendto(json.dumps({"msg": {"cmd": cmd, "data": data}}).encode(), (ip, 4003))
    s.close()

def status(ip):
    r = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    r.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    r.bind(("", 4002)); r.settimeout(0.5)
    for _ in range(3):
        send(ip, "devStatus", {})
        t = time.time()
        while time.time() - t < 1.5:
            try:
                d, a = r.recvfrom(4096)
            except socket.timeout:
                continue
            if a[0] != ip:
                continue
            m = json.loads(d.decode()).get("msg", {})
            if m.get("cmd") == "devStatus":
                return m.get("data", {})
    return {}

ip, cmd, args = sys.argv[1], sys.argv[2], sys.argv[3:]
if cmd == "status":
    st = status(ip)
    c = st.get("color") or {}
    print(json.dumps({"state": "on" if st.get("onOff") == 1 else ("off" if st else "unavailable"),
                      "brightness": st.get("brightness", 0), "r": c.get("r", 255), "g": c.get("g", 255),
                      "b": c.get("b", 255), "kelvin": st.get("colorTemInKelvin", 0)}))
elif cmd == "on":
    send(ip, "turn", {"value": 1})
elif cmd == "off":
    send(ip, "turn", {"value": 0})
elif cmd == "brightness":
    send(ip, "brightness", {"value": max(1, min(100, int(float(args[0]))))})
elif cmd == "rgb":
    send(ip, "colorwc", {"color": {"r": int(args[0]), "g": int(args[1]), "b": int(args[2])}, "colorTemInKelvin": 0})
elif cmd == "kelvin":
    send(ip, "colorwc", {"color": {"r": 0, "g": 0, "b": 0}, "colorTemInKelvin": max(2000, min(9000, int(float(args[0]))))})
