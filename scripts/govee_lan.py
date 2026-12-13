#!/usr/bin/env python3
"""Pilotage d'un appareil Govee (guirlande H70C5) — v2.1.0 · 06/12/2026
LOCAL (LAN API, UDP, sans cloud) :
  status | on | off | brightness N | rgb R G B | kelvin K | catalog
  scene SCENE_ID : par le cloud (clé présente), sinon en local (13/12/2026)
CLOUD (API officielle Govee, clé dans secrets.yaml « govee_api_key ») :
  caps | music MODE_ID SENSIBILITE | seg RGBINT SEG,SEG,.. | segbr N SEG,SEG,.. | diy DIY_ID
Les fichiers publics générés (sans aucun secret) sont dans /config/www/plan3d/ :
  govee_h70c5_scenes.json (catalogue des scènes) et govee_h70c5_caps.json (capacités cloud)."""
import base64, json, re, socket, sys, time, urllib.request, uuid

SKU = "H70C5"
DEVICE = "0B:B9:C4:75:4D:E6:55:74"
WWW = "/config/www/plan3d/"
CAT = WWW + "govee_h70c5_scenes.json"
CAPS = WWW + "govee_h70c5_caps.json"
CLOUD = "https://openapi.api.govee.com/router/api/v1"
UA = {"AppVersion": "6.5.02", "User-Agent": "GoveeHome/6.5.02 (com.ihoment.GoVeeSensor; build:2; iOS 16.5.0) Alamofire/5.6.4"}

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

# --- paquets BLE encapsulés (ptReal) : XOR sur 19 octets + 1 octet de contrôle
def finish(b):
    c = 0
    for x in b:
        c ^= x
    return bytes(b) + bytes(19 - len(b)) + bytes([c])

def scene_packets(code, param_b64):
    out = []
    if param_b64:
        raw = base64.b64decode(param_b64)
        data = [0xA3, 0x00, 0x01, 0x00, 0x02]
        lines, last = 0, 1
        for b in raw:
            if len(data) % 19 == 0:
                lines += 1
                data.append(0xA3); last = len(data); data.append(lines)
            data.append(b)
        data[last] = 0xFF
        data[3] = lines + 1
        for i in range(0, len(data), 19):
            out.append(finish(data[i:i + 19]))
    out.append(finish([0x33, 0x05, 0x04, code & 0xFF, (code >> 8) & 0xFF]))
    return [base64.b64encode(p).decode() for p in out]

def catalog():
    req = urllib.request.Request(f"https://app2.govee.com/appsku/v1/light-effect-libraries?sku={SKU}", headers={**UA, "Accept-Language": "fr-FR"})
    j = json.loads(urllib.request.urlopen(req, timeout=20).read())
    cats = []
    for c in j["data"]["categories"]:
        sc = []
        for s in c.get("scenes", []):
            le = (s.get("lightEffects") or [{}])[0]
            sc.append({"id": s["sceneId"], "name": s.get("sceneName", ""), "code": le.get("sceneCode") or s.get("sceneCode", 0),
                       "param": le.get("scenceParam", ""), "icon": (s.get("iconUrls") or [""])[0]})
        cats.append({"name": c.get("categoryName", ""), "scenes": sc})
    json.dump({"sku": SKU, "updated": time.strftime("%d/%m/%Y %H:%M"), "categories": cats}, open(CAT, "w"))
    print(sum(len(c["scenes"]) for c in cats))

def play_scene(ip, sid):
    for c in json.load(open(CAT))["categories"]:
        for s in c["scenes"]:
            if str(s["id"]) == str(sid):
                send(ip, "ptReal", {"command": scene_packets(int(s["code"]), s["param"])})
                return
    raise SystemExit("scène inconnue")

# --- cloud
def key():
    try:
        for line in open("/config/secrets.yaml"):
            m = re.match(r"\s*govee_api_key\s*:\s*['\"]?([^'\"\s#]+)", line)
            if m:
                return m.group(1)
    except OSError:
        pass
    return None

def api(path, payload=None, method="POST"):
    k = key()
    if not k:
        raise RuntimeError("no_key")
    body = None if payload is None else json.dumps({"requestId": str(uuid.uuid4()), "payload": payload}).encode()
    req = urllib.request.Request(CLOUD + path, data=body, method=method, headers={"Govee-API-Key": k, "Content-Type": "application/json"})
    try:
        r = json.loads(urllib.request.urlopen(req, timeout=20).read())
    except urllib.error.HTTPError as e:
        try:
            r = json.loads(e.read())
        except Exception:
            raise RuntimeError("HTTP %s" % e.code)
    if r.get("code", 200) != 200:
        raise RuntimeError("Govee %s : %s" % (r.get("code"), r.get("msg") or r.get("message") or "erreur"))
    return r

def control(ctype, inst, value):
    return api("/device/control", {"sku": SKU, "device": DEVICE, "capability": {"type": ctype, "instance": inst, "value": value}})

def cloud_scene(sid):
    """Lance une scène par l'API cloud officielle (fiable sur la H70C5 ; l'envoi local ptReal est ignoré par l'appareil).
    Les couples id/paramId sont mis en cache dans govee_h70c5_cloudscenes.json (sans secret)."""
    path = WWW + "govee_h70c5_cloudscenes.json"
    try:
        m = json.load(open(path))
    except Exception:
        m = {}
    if str(sid) not in m:
        r = api("/device/scenes", {"sku": SKU, "device": DEVICE})
        opts = (r.get("payload", {}).get("capabilities") or [{}])[0].get("parameters", {}).get("options", [])
        m = {str(o["value"]["id"]): o["value"] for o in opts if isinstance(o.get("value"), dict) and "id" in o["value"]}
        json.dump(m, open(path, "w"))
    v = m.get(str(sid))
    if not v:
        raise RuntimeError("scène absente du catalogue cloud")
    control("devices.capabilities.dynamic_scene", "lightScene", v)

def caps():
    out = {"updated": time.strftime("%d/%m/%Y %H:%M"), "cloud": "ok"}
    try:
        devs = api("/user/devices", method="GET").get("data", [])
        d = next((x for x in devs if x.get("device") == DEVICE), None) or next((x for x in devs if x.get("sku") == SKU), {})
        capl = d.get("capabilities", [])
        out["capabilities"] = [c.get("instance") for c in capl]
        for c in capl:
            p = c.get("parameters", {})
            if c.get("instance") == "musicMode":
                for f in p.get("fields", []):
                    if f.get("fieldName") == "musicMode":
                        out["music"] = [{"name": o["name"], "id": o["value"]} for o in f.get("options", [])]
            if c.get("instance") == "segmentedColorRgb":
                for f in p.get("fields", []):
                    if f.get("fieldName") == "segment":
                        er = f.get("elementRange", {})
                        out["segments"] = int(er.get("max", 0)) - int(er.get("min", 0)) + 1
        try:
            dj = api("/device/diy-scenes", {"sku": SKU, "device": DEVICE})
            opts = (dj.get("payload", {}).get("capabilities") or [{}])[0].get("parameters", {}).get("options", [])
            out["diy"] = [{"name": o["name"], "id": o["value"]} for o in opts]
        except Exception:
            out["diy"] = []
    except RuntimeError as e:
        out = {"updated": out["updated"], "cloud": "no_key"} if str(e) == "no_key" else {"updated": out["updated"], "cloud": "error", "error": str(e)[:120]}
    except Exception as e:
        out = {"updated": out["updated"], "cloud": "error", "error": str(e)[:120]}
    json.dump(out, open(CAPS, "w"))
    print(out.get("cloud"))

def main(ip, cmd, args):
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
    elif cmd == "scene":
        try:
            cloud_scene(args[0])
        except Exception as e:
            sys.stderr.write("cloud indisponible (%s), envoi local\n" % e)
            play_scene(ip, args[0])
    elif cmd == "catalog":
        catalog()
    elif cmd == "caps":
        caps()
    elif cmd == "music":
        control("devices.capabilities.music_setting", "musicMode", {"musicMode": int(args[0]), "sensitivity": int(args[1]) if len(args) > 1 else 60, "autoColor": 1})
    elif cmd == "seg":
        control("devices.capabilities.segment_color_setting", "segmentedColorRgb", {"segment": [int(x) for x in args[1].split(",")], "rgb": int(args[0])})
    elif cmd == "segbr":
        control("devices.capabilities.segment_color_setting", "segmentedBrightness", {"segment": [int(x) for x in args[1].split(",")], "brightness": int(args[0])})
    elif cmd == "diy":
        control("devices.capabilities.dynamic_scene", "diyScene", int(args[0]))

if __name__ == "__main__":
    try:
        main(sys.argv[1], sys.argv[2], sys.argv[3:])
    except RuntimeError as e:
        msg = "Clé API Govee absente de secrets.yaml" if str(e) == "no_key" else str(e)
        sys.stderr.write(msg + "\n")
        sys.exit(2)
    except (urllib.error.URLError, OSError) as e:
        sys.stderr.write("Réseau : %s\n" % e)
        sys.exit(3)
