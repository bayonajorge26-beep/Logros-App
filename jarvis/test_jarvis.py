"""Pruebas con un Google simulado: ningún dato de aquí es real."""
import datetime as dt
import http.client
import json
import os
import re
import socket
import tempfile
import threading
import unittest
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest import mock

os.environ["JARVIS_HOME"] = tempfile.mkdtemp()
import jarvis as j  # noqa: E402

HOY = dt.date.today()


def hace(n):
    return (HOY - dt.timedelta(n)).isoformat()


def leidas():
    return j.estado()["tareas"]


def video(i, dias, titulo, estado="public", **st):
    return {"id": i, "snippet": {"title": titulo, "tags": ["egipto"] if i == "prog" else [],
                                 "publishedAt": hace(dias) + "T16:00:00Z"},
            "contentDetails": {"duration": "PT10M5S"}, "statistics": {"viewCount": "1000", "likeCount": "9"},
            "status": dict({"privacyStatus": estado}, **st)}


VIDEOS = [video("a", 50, "Uno"), video("b", 45, "Dos"), video("c", 40, "Tres"), video("n", 6, "Nuevo"),
          video("prog", 0, "Las PIRÁMIDES…", "private", publishAt=hace(-1) + "T23:00:00Z")]
CSV = "date,channel_id,video_id,video_thumbnail_impressions,video_thumbnail_impressions_ctr\nx,C,n,%s,%s\nx,C,n,100,0.10\n"


class Google:
    def __init__(self, monetizado=False):
        self.a_cero = False
        self.monetizado, self.llamadas = monetizado, []

    def __call__(self, url, metodo="GET", cabeceras=None, cuerpo=None):
        self.llamadas.append((metodo, url, cuerpo))
        u = urllib.parse.urlparse(url)
        q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
        r = self.responder(u, q, metodo)
        return r if isinstance(r, bytes) else json.dumps(r).encode()

    def responder(self, u, q, metodo):
        p = u.path
        if p == "/token":
            return {"access_token": "t", "expires_in": 3600}
        if p.endswith("/channels"):
            return {"items": [{"id": "C", "snippet": {"title": "Canal", "publishedAt": hace(90) + "T00:00:00Z"},
                               "statistics": {"subscriberCount": "10", "viewCount": "5000"},
                               "contentDetails": {"relatedPlaylists": {"uploads": "U"}}}]}
        if p.endswith("/playlistItems"):
            return {"items": [{"contentDetails": {"videoId": v["id"]}} for v in VIDEOS]}
        if p.endswith("/videos"):
            return {"items": VIDEOS}
        if p.endswith("/jobs"):
            return {"jobs": [{"id": "J", "reportTypeId": "channel_reach_basic_a1"}]}
        if p.endswith("/J/reports"):
            return {"reports": [
                {"createTime": "2", "startTime": "2026-01-01T", "downloadUrl": "https://x/nuevo"},
                {"createTime": "1", "startTime": "2026-01-01T", "downloadUrl": "https://x/viejo"}]}
        if p == "/nuevo":
            return (CSV % (300, "0.02")).encode()
        if p == "/viejo":
            return (CSV % (9999, "0.5")).encode()
        if p.endswith("/profile"):
            return {"emailAddress": "yo@ejemplo.com"}
        if p.endswith("/messages"):
            return {"messages": [{"id": "m1"}, {"id": "m2"}]}
        if "/messages/" in p:
            n = int(p[-1])
            return {"threadId": "h%d" % n, "internalDate": str(n * 10 ** 12), "snippet": "Hola &amp; adiós", "payload": {"headers": [
                {"name": "From", "value": '"Marca %d" <a@b.com>' % n}, {"name": "Subject", "value": "Propuesta %d" % n}]}}
        if "calendar" in p:
            return {"timeZone": "Europe/Madrid", "items": [
                {"id": "ev", "summary": "Grabar", "start": {"dateTime": "2026-12-28T10:00:00+01:00"},
                 "end": {"dateTime": "2026-12-28T11:30:00+01:00"}}]} if metodo != "DELETE" else b""
        m, d = q["metrics"].split(","), q.get("dimensions")
        if "estimatedRevenue" in m and self.a_cero:
            return {"columnHeaders": [{"name": n} for n in [d] + m], "rows": [[v["id"]] + [0] * len(m) for v in VIDEOS[:4]]}
        if "estimatedRevenue" in m and not self.monetizado:
            raise j.Fallo("Insufficient permission", 403)
        if d == "day":
            ini = dt.date.fromisoformat(q["startDate"])
            claves = [(ini + dt.timedelta(i)).isoformat() for i in range((HOY - ini).days - 1)]
            por = 20 if q.get("filters") == "video==n" else 100
        elif d == "insightTrafficSourceDetail" and "EXT_URL" in q["filters"]:
            raise j.Fallo("no soportado", 400)
        elif d == "ageGroup,gender":
            return {"columnHeaders": [{"name": n} for n in ("ageGroup", "gender", "viewerPercentage")],
                    "rows": [["age25-34", "male", 60], ["age25-34", "female", 30], ["age65-", "male", 10]]}
        elif d == "insightTrafficSourceType":
            claves, por = ["YT_SEARCH", "RARA"], 50
        elif d == "creatorContentType":
            claves, por = ["VIDEO_ON_DEMAND", "shorts"], 600
        elif not d:
            return {"columnHeaders": [{"name": n} for n in m], "rows": [[7] * len(m)]}
        else:
            claves, por = [v["id"] for v in VIDEOS[:4]], 50
        return {"columnHeaders": [{"name": n} for n in [d] + m], "rows": [[k] + [por] * len(m) for k in claves]}


class Pruebas(unittest.TestCase):
    def setUp(self):
        for f in j.CASA.glob("*"):
            f.unlink()
        j.guardar("cliente.json", {"client_id": "i", "client_secret": "s"})
        j.guardar("cuentas.json", {"C": {"tipo": "canal", "nombre": "Canal", "refresh_token": "r"},
                                   "calendario": {"tipo": "calendario", "nombre": "Cal", "refresh_token": "r"}})
        j.accesos.clear()
        j.analizados.clear()
        self.g = Google()
        p = mock.patch.object(j, "pedir", self.g)
        p.start()
        self.addCleanup(p.stop)
        self.modelos = []  # Ollama simulado
        p = mock.patch.object(j, "ollama", self.ollama)
        p.start()
        self.addCleanup(p.stop)
        j.charla.clear()

    def ollama(self, ruta, cuerpo=None, espera=0):
        if ruta == "/api/tags":
            return {"models": self.modelos}
        self.enviado = cuerpo
        return {"message": {"content": self.contesta}}

    def videos(self):
        j.refrescar()
        self.assertEqual(j.estado()["errores"], {})
        return {v["id"]: v for v in j.estado()["canales"][0]["videos"]}

    def test_metricas_comparativa_y_prevision(self):
        v = self.videos()
        n = v["n"]
        self.assertEqual((n["comparativa"]["veredicto"], n["comparativa"]["razon"]), ("por debajo", .2))
        self.assertEqual([p["medio"] for p in n["prevision"]], [140, 600])
        # el informe rehecho sustituye al viejo: 300 al 2 % y 100 al 10 %
        self.assertEqual((n["impresiones"], n["ctr"]), (400, 4.0))
        # una impresión con dos clics (CTR 2) no cambia la escala del resto
        dias = j.leer("alcance-C.json", {})
        j.guardar("alcance-C.json", dict(dias, x={"creado": "", "videos": {"raro": [1, 2]}}))
        self.assertIn((400, 4.0), j.alcance_diario("C").values())
        j.guardar("alcance-C.json", dias)
        self.assertIsNone(n["cpm"])
        self.assertEqual(v["prog"]["estado"], "programado")
        self.assertEqual(v["prog"]["prevision"][0]["medio"], 700)

    def test_analisis_como_studio(self):
        self.videos()
        c = j.estado()["canales"][0]
        a = j.analisis(c, 7)
        self.assertEqual((len(a["dias"]), len(a["antes"]), a["dias"][-1]["day"]), (7, 7, c["datos_hasta"]))
        self.assertEqual([x["n"] for x in a["fuentes"]], ["Búsqueda de YouTube", "RARA"])
        self.assertEqual(a["edades"], [{"n": "25-34", "v": 90}, {"n": "65+", "v": 10}])
        self.assertEqual((list(a["fallos"]), a["externos"], a["sugeridos"][0]["n"]), (["externos"], [], "Uno"))
        self.assertEqual(c["socio"], {"horas": 3, "shorts": 0})
        self.assertNotIn("ingresos", a)
        self.assertIn("retencion", j.analisis(c, 0, "n"))
        for malo in ((c, 5), (c, 7, "a;country==ES"), (c, 0, "prog")):
            with self.assertRaises(j.Fallo):
                j.analisis(*malo)
        self.g.monetizado = True
        self.videos()
        self.assertEqual(j.analisis(j.estado()["canales"][0], 28)["ingresos"]["cpm"], 7)
        with mock.patch.object(j, "ruta_claude", return_value=None):
            self.assertIn("Búsqueda de YouTube (50", j.conversar("¿de dónde vienen las vistas?")["respuesta"])

    def test_ultimas_horas(self):
        self.videos()
        self.assertIsNone(j.estado()["canales"][0]["reciente"])
        t = j.time.time()
        j.guardar("muestras-C.json", [[t - 60 * 3600, {"a": 0}], [t - 36000, {"a": 900, "b": 1000}]])
        j.tomar_muestra()  # todos a 1000; «n» no estaba y es anterior: no se cuenta
        r = j.estado()["canales"][0]["reciente"]
        self.assertEqual((r["horas"], r["vistas"], r["videos"]), (10, 100, [{"id": "a", "vistas": 100}]))

    def test_ingresos(self):
        self.g.monetizado = True
        self.assertEqual(self.videos()["n"]["cpm"], 50)

    def test_sin_monetizar_youtube_responde_ceros(self):
        self.g.a_cero = True
        self.assertIsNone(self.videos()["n"]["ingresos"])
        c = j.estado()["canales"][0]
        self.assertEqual((c["socio"]["horas"], j.analisis(c, 28)["monetiza"]), (3, False))
        with mock.patch.object(j, "ruta_claude", return_value=None):
            self.assertIn("no está monetizado", j.conversar("¿cuánto he ganado?")["respuesta"])

    def test_los_videos_privados_no_cuentan_para_monetizar(self):
        privado = video("a", 50, "Uno", "private")
        with mock.patch.dict(globals(), {"VIDEOS": [privado] + VIDEOS[1:]}):
            self.videos()
        self.assertEqual(j.estado()["canales"][0]["socio"]["horas"], 2)

    def test_ultimo_video(self):
        self.videos()
        with mock.patch.object(j, "ruta_claude", return_value=None):
            self.assertEqual(j.conversar("¿cómo va el último vídeo?")["video"], "n")

    def test_hora_local_del_estreno(self):
        iso = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(1)).isoformat()
        self.assertTrue(j.cuando_sale(iso).startswith("mañana, el "))
        os.environ["TZ"] = "Europe/Madrid"
        j.time.tzset()
        self.addCleanup(lambda: (os.environ.pop("TZ"), j.time.tzset()))
        self.assertEqual(j.hora_local("2027-01-06T16:00:00Z"), "2027-01-06T17:00")

    def test_sin_referencias_no_hay_prevision(self):
        with mock.patch.dict(globals(), {"VIDEOS": VIDEOS[:2] + VIDEOS[3:]}):
            self.assertEqual(self.videos()["n"]["prevision"], [])

    def test_respuesta_sin_claude(self):
        self.videos()
        with mock.patch.object(j, "ruta_claude", return_value=None):
            r = j.conversar("Alfred, ¿cómo va el vídeo de Egipto?")
            self.assertEqual(r["video"], "prog")
            self.assertIn("aún no está publicado", r["respuesta"])
            self.assertIn("No hay datos de ingresos", j.conversar("¿cómo va el nuevo?")["respuesta"])
            self.assertIn("Grabar", j.conversar("¿qué tengo en la agenda?")["respuesta"])

    def test_claude_sin_claves_de_api_y_con_confirmacion(self):
        self.videos()
        dice = {"respuesta": "Te propongo moverlo.", "video": None, "acciones": [
            {"tipo": "mover_evento", "id": "ev", "inicio": "2026-12-29T17:00"}, {"tipo": "borrar_evento", "id": "falso"}]}
        salida = mock.Mock(stdout=json.dumps({"is_error": False, "result": "```json\n%s\n```" % json.dumps(dice)}), stderr="")
        with mock.patch.object(j, "ruta_claude", return_value="/x/claude"), \
                mock.patch.dict(os.environ, {"ANTHROPIC_API_KEY": "k"}), \
                mock.patch.object(j.subprocess, "run", return_value=salida) as run:
            r = j.conversar("mueve la grabación")
        self.assertNotIn("ANTHROPIC_API_KEY", run.call_args[1]["env"])
        self.assertEqual(len(r["acciones"]), 1)
        self.assertFalse([x for x in self.g.llamadas if x[0] == "PATCH"])
        j.ejecutar(r["acciones"][0]["id"])
        cuerpo = json.loads([x for x in self.g.llamadas if x[0] == "PATCH"][0][2])
        self.assertEqual(cuerpo["end"]["dateTime"], "2026-12-29T18:30:00")
        with self.assertRaises(j.Fallo):
            j.ejecutar(r["acciones"][0]["id"])

    def test_modelo_local(self):
        self.videos()
        self.modelos = [{"name": "x:cloud"}, {"name": "y", "remote_host": "https://ollama.com"}, {"name": "abierto:4b"}]
        self.contesta = json.dumps({"respuesta": "Sin publicar.", "acciones": []})
        with mock.patch.object(j, "ruta_claude", return_value="/x/claude"), \
                mock.patch.object(j, "preguntar_claude") as claude:
            self.assertEqual(j.modelos_locales(), ["abierto:4b"])
            r = j.conversar("¿cómo va el de Egipto?")
            self.assertEqual((r["respuesta"], r["video"], self.enviado["model"]), ("Sin publicar.", "prog", "abierto:4b"))
            self.assertIn("aún no está publicado", self.enviado["messages"][1]["content"])
            # elegido a propósito y estropeado: contesta con datos, nunca salta a Claude
            j.elegir_cerebro("local:abierto:4b")
            self.contesta, self.modelos = "roto", []
            r = j.conversar("¿cómo va el de Egipto?")
            self.assertIn("Contesto solo con los datos", r["aviso"])
            claude.assert_not_called()
            with self.assertRaises(j.Fallo):
                j.elegir_cerebro("local:x:cloud")

    def test_modelo_local_solo_propone_si_se_pide(self):
        self.videos()
        self.modelos = [{"name": "abierto:4b"}]
        self.contesta = json.dumps({"respuesta": "Ya he creado la tarea.", "acciones": [{"tipo": "crear_tarea", "titulo": "Marte"}]})
        self.assertEqual(j.conversar("¿cómo va el vídeo programado de Egipto?")["acciones"], [])
        r = j.conversar("Créame una tarea: Marte")
        self.assertEqual(len(r["acciones"]), 1)
        self.assertIn("Falta que lo confirmes", r["respuesta"])
        self.assertEqual(j.estado()["tareas"], [])

    def test_proyecto_sin_youtube(self):
        self.videos()
        p = j.cambiar_proyectos("crear", {"nombre": "Tienda"})
        a = j.preparar({"tipo": "anotar_cifra", "proyecto": p, "nombre": "Ventas", "valor": "340 €"})
        j.ejecutar(a["id"])
        j.ejecutar(j.preparar({"tipo": "crear_tarea", "titulo": "Hacer fotos", "proyecto": p})["id"])
        with mock.patch.object(j, "ruta_claude", return_value=None):
            r = j.conversar("¿cómo va la tienda?")["respuesta"]
        self.assertIn("340 €", r)
        self.assertIn("Hacer fotos", r)
        j.cambiar_proyectos("borrar", {"id": p})
        self.assertEqual((leidas(), j.estado()["proyectos"]), ([], []))

    def test_correo(self):
        self.videos()
        self.assertIsNone(j.estado()["correo"])
        j.guardar("cuentas.json", dict(j.leer("cuentas.json", {}), correo={"tipo": "correo", "nombre": "Gmail", "refresh_token": "r"}))
        antes = j.estado()["actualizado"]
        j.refrescar(solo_personal=True)
        c = j.estado()["correo"]
        self.assertEqual((c["sin_leer"], c["mensajes"][0]["de"], c["mensajes"][0]["inicio"]), (2, "Marca 2", "Hola & adiós"))
        self.assertEqual(j.estado()["actualizado"], antes)
        e = j.estado()
        self.assertIn("«Propuesta 2»", j.respuesta_local("¿tengo correos?", e)[0])
        self.assertIn("correo", j.contexto(e, "¿qué correos tengo?"))
        self.assertNotIn("correo", j.contexto(e, "¿cómo va el canal?"))
        self.assertFalse([x for x in self.g.llamadas if "gmail" in x[1] and x[0] != "GET"])
        j.desconectar("correo")
        self.assertIsNone(j.estado()["correo"])

    def test_permiso_personal(self):
        def entrar(permisos):
            j.guardar("cuentas.json", {})
            estado = urllib.parse.parse_qs(urllib.parse.urlparse(j.empezar_oauth("personal")).query)["state"][0]
            with mock.patch.object(j, "pedir_token", return_value={"access_token": "t", "refresh_token": "r", "scope": " ".join(permisos)}):
                return j.terminar_oauth(estado, "x"), sorted(j.leer("cuentas.json", {}))
        cal, correo = j.PERMISOS["personal"]
        self.assertEqual(entrar([cal, correo]), ("Google Calendar y Gmail", ["calendario", "correo"]))
        self.assertEqual(entrar([correo]), ("Gmail", ["correo"]))
        with self.assertRaises(j.Fallo):
            entrar([])

    def test_tareas_diarias_y_con_fecha(self):
        j.guardar("tareas.json", [{"id": "v", "titulo": "Vieja", "hecha": False, "proyecto": None}])
        j.cambiar_tareas("crear", {"titulo": "Estirar", "cada": "dia"})
        j.cambiar_tareas("crear", {"titulo": "Guion", "fecha": hace(-3)})
        vieja, estirar, guion = leidas()
        self.assertEqual((vieja["fecha"], vieja["cada"], guion["fecha"]), (None, None, hace(-3)))
        j.cambiar_tareas("hecha", {"id": estirar["id"]})
        self.assertTrue(leidas()[1]["hecha"])
        guardadas = j.leer("tareas.json", [])
        guardadas[1]["hecha_el"] = hace(1)
        j.guardar("tareas.json", guardadas)
        self.assertFalse(leidas()[1]["hecha"])
        self.assertEqual(j.respuesta_local("¿qué tareas tengo hoy?", j.estado())[0], "Tienes pendiente hoy: Estirar.")
        j.cambiar_tareas("fecha", {"id": guion["id"], "fecha": hace(0)})
        self.assertIn("Guion", j.respuesta_local("tareas de hoy", j.estado())[0])
        with self.assertRaises(j.Fallo):
            j.cambiar_tareas("crear", {"titulo": "Mal", "fecha": "ayer"})
        self.assertIn("para todos los días", j.preparar({"tipo": "crear_tarea", "titulo": "Leer", "cada": "dia"})["texto"])
        j.guardar("tareas.json", [])

    def test_apuntar_sin_ia(self):
        lunes = dt.date(2026, 12, 28)
        for frase, titulo, fecha, hora, cada in (
                ("dentista el martes a las 4", "Dentista", "2026-12-29", "16:00", None),
                ("- gimnasio cada lunes, miércoles y viernes a las 7 de la mañana", "Gimnasio", None, "07:00", "024"),
                ("comprar flores", "Comprar flores", None, None, None),
                ("Pasear todos los días a las seis y media", "Pasear", None, "18:30", "dia"),
                ("llamar a Ana mañana por la mañana", "Llamar a Ana por la mañana", "2026-12-29", None, None),
                ("Renovar el DNI el 3 de enero", "Renovar el DNI", "2027-01-03", None, None),
                ("Reunión 10:30", "Reunión", "2026-12-28", "10:30", None),
                ("Cine el lunes", "Cine", "2027-01-04", None, None),
                ("Fiesta los sábados a las 12 de la noche", "Fiesta", None, "00:00", "5"),
                ("Leer 31 de febrero", "Leer", None, None, None),
                ("Ver 3 vídeos de la competencia", "Ver 3 vídeos de la competencia", None, None, None)):
            self.assertEqual(j.interpretar(frase, lunes), {"titulo": titulo, "fecha": fecha, "hora": hora, "cada": cada}, frase)
        j.guardar("tareas.json", [])
        self.assertEqual(j.apuntar("Leer cada día\n\nComprar pan"), ["«Leer» para todos los días", "«Comprar pan», sin fecha"])
        leer = leidas()[0]
        j.cambiar_tareas("top", {"id": leer["id"], "top": True})
        self.assertTrue(leidas()[0]["top"])
        otro = str((HOY.weekday() + 1) % 7)
        j.cambiar_tareas("crear", {"titulo": "Otro día", "cada": otro})
        self.assertNotIn("Otro día", j.respuesta_local("tareas de hoy", j.estado())[0])
        j.guardar("tareas.json", [])

    def test_widget(self):
        nube = j.CASA / "nube"
        j.guardar("datos.json", {"canales": {}, "calendario": None, "correo": {"mensajes": [{"asunto": "SECRETO"}], "sin_leer": 1}})
        j.guardar("tareas.json", [])
        j.cambiar_tareas("crear", {"titulo": "Comprar pan", "fecha": hace(0), "hora": "10:00"})
        j.cambiar_tareas("crear", {"titulo": "Otro día", "fecha": hace(-3)})
        with mock.patch.object(j, "NUBE", nube):
            with self.assertRaises(j.Fallo):
                j.cambiar_widget(["tareas"])  # sin Scriptable
            j.actualizar_widget()
            nube.mkdir()
            j.actualizar_widget()
            self.assertEqual(list(nube.iterdir()), [])  # apagado: no se copia nada
            j.cambiar_widget(["tareas", "inventado"])
            d = json.loads((nube / "alfred.json").read_text("utf-8"))
            self.assertEqual((d["tareas"], d["cuantas"]), ([{"h": "10:00", "t": "Comprar pan"}], 1))
            self.assertEqual(set(d), {"dia", "url", "tareas", "cuantas"})  # solo lo marcado
            self.assertNotIn("SECRETO", (nube / "alfred.json").read_text("utf-8"))
            (nube / "Mío.js").write_text("x")
            (nube / "Alfred.js").write_text("versión vieja")
            j.nube_escrita = None  # como al arrancar tras actualizar
            j.actualizar_widget()
            self.assertEqual((nube / "Alfred.js").read_text("utf-8"), j.WIDGET)
            # «Quitar» mientras el bucle está escribiendo: no puede volver a aparecer
            dentro, sigue, real = threading.Event(), threading.Event(), j.datos_widget

            def lento(*a):
                dentro.set()
                sigue.wait(3)
                return real(*a)
            with mock.patch.object(j, "datos_widget", lento):
                escribe = threading.Thread(target=j.actualizar_widget)
                escribe.start()
                dentro.wait(3)
                quita = threading.Thread(target=j.cambiar_widget, args=([],))
                quita.start()
                sigue.set()
                escribe.join(3)
                quita.join(3)
            j.actualizar_widget()
            self.assertEqual([f.name for f in nube.iterdir()], ["Mío.js"])
            (nube / "Mío.js").unlink()
            nube.rmdir()
        for f in ("ajustes.json", "tareas.json"):
            (j.CASA / f).unlink()

    def test_secretario(self):
        for f in ("areas.json", "tareas.json", "proyectos.json", "decisiones.json", "secretario.json", "ajustes.json"):
            (j.CASA / f).unlink(missing_ok=True)
        j.guardar("datos.json", {"canales": {}, "calendario": None, "correo": {"mensajes": [{"asunto": "SECRETO"}]}, "actualizado": 1})
        p = j.cambiar_proyectos("crear", {"nombre": "Tienda"})
        buena = {"pregunta": "¿Llamar al proveedor?", "porque": "Va tarde", "tarea": "Llamar al proveedor", "proyecto": p, "area": None, "fecha": hace(-2)}
        respuesta = {"informe": "Todo en orden.", "propuestas": [buena, dict(buena, pregunta="¿Otra?", proyecto="inventado", fecha=hace(30)), {"pregunta": "coja"}, buena]}
        vistos = []

        def falso(instrucciones, datos, espera=0):
            vistos.append(datos)
            if isinstance(respuesta, Exception):
                raise respuesta
            return "Aquí va: " + json.dumps(respuesta)

        with mock.patch.object(j, "llamar_claude", falso), mock.patch.object(j, "ruta_claude", lambda: "/claude"), mock.patch.object(j, "DESDE_LAS", 0), mock.patch.object(j, "modelos_locales", lambda: []):
            self.assertFalse(j.toca_pensar())  # apagado hasta que la persona lo active
            with self.assertRaises(j.Fallo):
                j.pensar()
            j.activar_secretario(True)
            self.assertTrue(j.toca_pensar())
            j.pensar()
            self.assertFalse(j.toca_pensar())
            self.assertNotIn("SECRETO", json.dumps(vistos))
            ds = [d for d in j.estado()["decisiones"] if d.get("secretario")]
            self.assertEqual([(d["proyecto"], d["fecha"]) for d in ds], [(p, hace(-2)), (None, hace(0))])
            self.assertEqual(j.estado()["secretario"]["informe"], "Todo en orden.")
            self.assertEqual(leidas(), [])  # proponer no crea nada
            j.cambiar_decisiones("si", ds[0])
            j.cambiar_decisiones("no", ds[1])
            self.assertEqual([(t["titulo"], t["fecha"], t["proyecto"]) for t in leidas()], [("Llamar al proveedor", hace(-2), p)])
            self.assertEqual([h["respuesta"] for h in j.leer_secretario()["historial"]], ["sí", "no"])
            # la aplazada sobrevive al siguiente informe; el historial viaja
            j.pensar()
            d = next(d for d in j.estado()["decisiones"] if d.get("secretario"))
            j.cambiar_decisiones("manana", d)
            j.pensar()
            self.assertEqual(len(vistos[-1]["historial"]), 2)
            self.assertIn(d["id"], ["sec-" + x["id"] for x in j.leer_secretario()["propuestas"]])
            respuesta = j.Fallo("límite")  # un fallo no borra el informe y cuenta para el tope
            j.pensar()
            self.assertIn("límite", j.estado()["secretario"]["error"])
            self.assertEqual(j.estado()["secretario"]["informe"], "Todo en orden.")
            with self.assertRaises(j.Fallo):
                j.pensar()
            self.assertEqual(len(vistos), 4)
            j.elegir_cerebro("datos")  # con otro cerebro no se manda nada a Claude
            self.assertFalse(j.secretario_activo())
        for f in ("secretario.json", "ajustes.json", "tareas.json", "proyectos.json", "decisiones.json"):
            (j.CASA / f).unlink(missing_ok=True)

    def test_inicio_decisiones_y_negocios(self):
        for f in ("areas.json", "tareas.json", "proyectos.json", "decisiones.json"):
            (j.CASA / f).unlink(missing_ok=True)
        self.assertEqual([j.numero(x) for x in ("1.340,50 €", "340 €", "-5 %", "nada")], [1340.5, 340, -5, None])
        v = lambda i, estado, dias, consejos=(): {"id": i, "titulo": i, "estado": estado, "consejos": list(consejos),
                                                  "fecha": hace(dias) + "T10:00:00Z"}
        canal = {"id": "C", "nombre": "Canal", "reciente": None, "dias": [{"views": 10}] * 28 + [{"views": 5}] * 28,
                 "videos": [v("n", "público", 5, ["CTR 2 % frente a tu 4 % habitual: cambiaría miniatura."]),
                            v("viejo", "público", 50, ["CTR 1 % frente a tu 4 % habitual: cambiaría miniatura."])]}
        base = lambda: dict(j.estado_base(), canales=[canal], errores={}, calendario=None)
        p = j.cambiar_proyectos("crear", {"nombre": "Tienda"})
        for x in ("100 €", "150 €"):
            j.cambiar_proyectos("cifra", {"id": p, "nombre": "Ventas", "valor": x})
        filas = j.negocios(base())
        self.assertEqual([(f["estado"], f["cambio"], f["cifra"]) for f in filas],
                         [("mal", -50, "140 vistas"), ("bien", 50, "Ventas: 150 €")])
        ids = [d["id"] for d in j.decisiones(base())]
        self.assertEqual(ids, ["ctr-n", "prog-C-" + hace(5)])
        r = j.resumen(base(), filas, ids)
        self.assertEqual(r, {"bien": "Tienda sube un 50\u00a0%.", "mal": "Canal baja un 50\u00a0% en 28 días.", "hoy": "Hoy tienes 2 decisiones."})
        # las apuntadas: sí crea la tarea, mañana la esconde un día, no la quita
        j.guardar("datos.json", {"canales": {}, "calendario": None})
        j.cambiar_decisiones("crear", {"texto": "¿Abrir la tienda?"})
        d = j.estado()["decisiones"][0]
        j.cambiar_decisiones("manana", d)
        self.assertEqual(j.estado()["decisiones"], [])
        g = j.leer("decisiones.json", {})
        j.guardar("decisiones.json", dict(g, vistas={d["id"]: hace(0)}))
        j.cambiar_decisiones("si", d)
        self.assertEqual([(t["titulo"], t["fecha"]) for t in leidas()], [("Abrir la tienda", hace(0))])
        self.assertEqual((j.estado()["decisiones"], j.leer("decisiones.json", {})["vistas"]), ([], {}))
        with self.assertRaises(j.Fallo):
            j.cambiar_decisiones("si", d)
        # una tarea muy atrasada: no la borra, le quita la fecha
        j.cambiar_tareas("fecha", {"id": leidas()[0]["id"], "fecha": hace(4)})
        j.cambiar_decisiones("no", j.estado()["decisiones"][0])
        self.assertEqual((leidas()[0]["fecha"], j.estado()["decisiones"]), (None, []))
        for f in ("areas.json", "tareas.json", "proyectos.json", "decisiones.json", "datos.json"):
            (j.CASA / f).unlink(missing_ok=True)

    def test_carpetas(self):
        for f in ("areas.json", "tareas.json", "enlaces.json", "proyectos.json"):
            (j.CASA / f).unlink(missing_ok=True)
        carpeta = lambda n: next((c for c in j.estado()["carpetas"] if c["nombre"] == n), None)
        ruta = lambda n: j.camino(carpeta(n)["id"], j.leer_areas())
        p = j.cambiar_proyectos("crear", {"nombre": "Curso"})
        j.cambiar_areas("crear", {"nombre": "Inglés", "padre": "a-estudios"})
        j.cambiar_areas("crear", {"nombre": "Temas", "padre": carpeta("Inglés")["id"]})
        ingles, temas = carpeta("Inglés")["id"], carpeta("Temas")["id"]
        self.assertEqual(ruta("Temas"), ["a-estudios", ingles, temas])
        j.cambiar_areas("asignar", {"proyecto": p, "area": temas})
        j.cambiar_tareas("crear", {"titulo": "Repasar", "area": ingles})
        j.cambiar_tareas("crear", {"titulo": "Unidad 1", "proyecto": p})
        self.assertEqual([(t["sitio"], t["area"]) for t in leidas()], [(ingles, "a-estudios"), (temas, "a-estudios")])
        for mal in [("mover", {"id": ingles, "padre": temas}), ("crear", {"nombre": "ingles", "padre": "a-estudios"}),
                    ("crear", {"nombre": "X", "padre": "c-nada"}), ("mover", {"id": "a-gym", "padre": ingles})]:
            with self.assertRaises(j.Fallo):
                j.cambiar_areas(*mal)
        j.cambiar_areas("mover", {"id": temas, "padre": "a-personal"})
        self.assertEqual(j.estado()["proyectos"][0]["area"], "a-personal")
        j.cambiar_areas("mover", {"id": temas, "padre": ingles})
        j.cambiar_areas("borrar", {"id": ingles})  # lo de dentro sube un nivel
        self.assertEqual((ruta("Temas"), leidas()[0]["sitio"]), (["a-estudios", temas], "a-estudios"))
        j.cambiar_areas("borrar", {"id": "a-estudios"})
        self.assertEqual((ruta("Temas"), j.estado()["proyectos"][0]["sitio"]), (["a-business", temas], temas))
        for f in ("areas.json", "tareas.json", "proyectos.json"):
            (j.CASA / f).unlink(missing_ok=True)

    def test_sin_carpeta_youtube(self):
        """La carpeta «YouTube» desaparece una vez y lo que tenía dentro sube, sin perder nada."""
        viejas = {"lista": j.AREAS, "de": {"C": "c-youtube", "p-1": "c-mia"}, "carpetas": [
            {"id": "c-youtube", "nombre": "YouTube", "padre": "a-business"},
            {"id": "c-mia", "nombre": "Mía", "padre": "c-youtube"}]}
        j.guardar("areas.json", viejas)
        j.guardar("citas.json", {"s": "c-youtube"})
        j.guardar("tareas.json", [{"id": "t", "titulo": "X", "area": "c-youtube"}])
        j.quitar_carpeta_youtube()
        a = j.leer_areas()
        self.assertEqual(a["carpetas"], [{"id": "c-mia", "nombre": "Mía", "padre": "a-business"}])
        self.assertEqual(a["de"], {"C": "a-business", "p-1": "c-mia"})
        self.assertEqual((j.leer("citas.json", {}), j.leer("tareas.json", [])[0]["area"]), ({"s": "a-business"}, "a-business"))
        self.assertEqual(j.leer("areas-antes.json", {})["de"], viejas["de"])
        viejas["carpetas"][0]["nombre"] = "Mis canales"  # si la renombró, se respeta
        j.guardar("areas.json", viejas)
        j.quitar_carpeta_youtube()
        self.assertEqual(len(j.leer_areas()["carpetas"]), 2)
        (j.CASA / "areas.json").unlink()  # áreas sin tocar: la carpeta no estaba escrita, pero podía tener cosas
        j.guardar("citas.json", {"s": "c-youtube"})
        j.guardar("tareas.json", [{"id": "t", "titulo": "X", "area": "c-youtube"}])
        j.quitar_carpeta_youtube()
        self.assertEqual((j.leer("citas.json", {}), j.leer("tareas.json", [])[0]["area"], j.leer_areas()["carpetas"]), ({"s": "a-business"}, "a-business", []))
        for f in ("areas.json", "areas-antes.json", "citas.json", "tareas.json"):
            (j.CASA / f).unlink(missing_ok=True)

    def test_areas(self):
        for f in ("areas.json", "tareas.json", "enlaces.json", "proyectos.json"):
            (j.CASA / f).unlink(missing_ok=True)
        self.assertEqual([a["nombre"] for a in j.estado()["areas"]], ["Business", "Estudios", "Personal", "Finanzas", "Gym"])
        p = j.cambiar_proyectos("crear", {"nombre": "Tesis"})
        self.assertEqual(j.estado()["proyectos"][0]["area"], "a-business")
        j.cambiar_areas("asignar", {"proyecto": p, "area": "a-estudios"})
        j.cambiar_tareas("crear", {"titulo": "Leer capítulo", "proyecto": p})
        self.assertEqual(j.apuntar("Pierna cada lunes #gym\ncolor #fff")[0], "«Pierna» en Gym para cada lunes")
        self.assertEqual([(t["titulo"], t["area"]) for t in leidas()],
                         [("Leer capítulo", "a-estudios"), ("Pierna", "a-gym"), ("Color #fff", None)])
        j.cambiar_enlaces("crear", {"url": "banco.es", "area": "a-finanzas"})
        self.assertEqual(j.estado()["enlaces"][0]["area"], "a-finanzas")
        self.assertEqual(j.respuesta_local("¿qué tengo en estudios?", j.estado())[0], "Estudios. Proyectos: Tesis. Pendiente: Leer capítulo.")
        self.assertIn("en Gym", j.preparar({"tipo": "crear_tarea", "titulo": "Correr", "area": "a-gym"})["texto"])
        j.cambiar_areas("crear", {"nombre": "Viajes"})
        with self.assertRaises(j.Fallo):
            j.cambiar_areas("crear", {"nombre": "viajes"})
        j.cambiar_areas("borrar", {"id": "a-estudios"})
        e = j.estado()
        self.assertEqual((e["proyectos"][0]["area"], len(e["areas"])), ("a-business", 5))
        for f in ("areas.json", "tareas.json", "enlaces.json", "proyectos.json"):
            (j.CASA / f).unlink()

    def test_solo_entran_sus_dispositivos(self):
        m = j.Manejador.__new__(j.Manejador)
        m.path, m.enviar = "/api/estado", mock.Mock()

        def entra(ruta="/api/estado", **c):
            m.path, m.headers = ruta, {k.replace("_", "-"): v for k, v in c.items()}
            return m.propio(), m.remoto
        local, mio, yo = "127.0.0.1:%d" % j.PUERTO, "mac.red.ts.net", "yo@ejemplo.es"
        self.assertEqual(entra(Host=local), (True, False))
        self.assertFalse(entra(Host=mio, Tailscale_User_Login=yo)[0])  # sin activar
        j.guardar("movil.json", {"host": mio, "cuenta": yo})
        self.assertEqual(entra(Host=mio, Tailscale_User_Login=yo), (True, True))
        self.assertFalse(entra(Host=mio)[0])
        self.assertFalse(entra(Host=mio, Tailscale_User_Login="otra@ejemplo.es")[0])
        self.assertFalse(entra(Host=mio, Tailscale_User_Login=yo, Tailscale_Funnel_Request="?1")[0])
        self.assertFalse(entra(Host=local, X_Forwarded_Host=mio)[0])
        self.assertFalse(entra(Host="malo.com", Tailscale_User_Login=yo)[0])
        self.assertFalse(entra("/api/conectar", Host=mio, Tailscale_User_Login=yo)[0])
        self.assertFalse(entra("/oauth?code=x", Host=mio, Tailscale_User_Login=yo)[0])
        (j.CASA / "movil.json").unlink()

    def test_activar_iphone(self):
        estado = json.dumps({"BackendState": "Running", "Self": {"DNSName": "Mac.red.ts.net.", "UserID": 7},
                             "User": {"7": {"LoginName": "yo@ejemplo.es"}}})
        agente = j.CASA / "local.jarvis.plist"
        with mock.patch.object(j, "ruta_tailscale", return_value="/x"), mock.patch.object(j, "AGENTE", agente):
            with mock.patch.object(j, "tailscale", side_effect=[(0, '{"BackendState": "NeedsLogin"}')]):
                with self.assertRaises(j.Fallo):
                    j.activar_movil()
            with mock.patch.object(j, "tailscale", side_effect=[(0, estado)]) as t:
                self.assertEqual(j.activar_movil(), {"nombre": "mac.red.ts.net"})  # antes de publicar el nombre, avisa
                self.assertEqual(t.call_count, 1)
            with mock.patch.object(j, "tailscale", side_effect=[(0, estado), (None, "visit:\n https://login.tailscale.com/f/serve?node=1\n")]):
                self.assertEqual(j.activar_movil("mac.red.ts.net"), {"permiso": "https://login.tailscale.com/f/serve?node=1"})
            self.assertFalse(agente.exists())
            with mock.patch.object(j, "tailscale", side_effect=[(0, estado), (0, "ok")]) as t:
                self.assertEqual(j.activar_movil("mac.red.ts.net"), {"url": "https://mac.red.ts.net"})
                self.assertEqual(t.call_args[0], ("serve", "--bg", str(j.PUERTO)))
            self.assertTrue(agente.exists())
            with mock.patch.object(j, "tailscale", return_value=(0, "")):
                j.desactivar_movil()
            self.assertFalse(agente.exists() or (j.CASA / "movil.json").exists())

    def test_calendario_del_mes(self):
        def ev(i, a, b):
            return {"id": i, "summary": i, "start": {"date": a}, "end": {"date": b}}
        r = {"timeZone": "Europe/Madrid", "items": [ev("pasado", hace(3), hace(2)), ev("hoy", hace(0), hace(-1)), ev("lejos", hace(-60), hace(-59))]}
        with mock.patch.object(j, "google", return_value=r):
            c = j.traer_calendario()
        self.assertEqual([e["id"] for e in c["todos"]], ["pasado", "hoy", "lejos"])
        self.assertEqual([e["id"] for e in c["eventos"]], ["hoy"])
        self.assertNotIn("todos", j.contexto(dict(j.estado(), calendario=c))["calendario"])

    def test_enlaces(self):
        j.cambiar_enlaces("crear", {"url": "www.canva.com/x", "proyecto": "C"})
        x = j.estado()["enlaces"][0]
        self.assertEqual((x["nombre"], x["url"], x["proyecto"]), ("canva.com", "https://www.canva.com/x", "C"))
        for malo in ("javascript://x/%0aalert(1)", "", "hola que tal"):
            with self.assertRaises(j.Fallo):
                j.cambiar_enlaces("crear", {"url": malo})
        j.cambiar_enlaces("borrar", {"id": x["id"]})
        self.assertEqual(j.estado()["enlaces"], [])

    def test_archivos_privados(self):
        self.assertEqual((j.CASA / "cuentas.json").stat().st_mode & 0o777, 0o600)


    def test_calendarios_separados(self):
        p = j.cambiar_proyectos("crear", {"nombre": "Tienda"})
        cita = {"id": "s_1", "serie": "s", "titulo": "Reunión", "inicio": "2026-12-28T10:00:00+01:00",
                "fin": "2026-12-28T11:00:00+01:00", "todo_el_dia": False, "invitados": 0}
        j.guardar("datos.json", {"canales": {}, "calendario": {"zona": "Europe/Madrid", "eventos": [cita], "todos": [cita, dict(cita, id="s_2")]}})
        ver = lambda: [(x["proyecto"], x["sitio"]) for x in j.estado()["calendario"]["todos"]]
        self.assertEqual(ver(), [(None, None)] * 2)
        j.colocar_cita("s", p)  # toda la serie se mueve junta
        self.assertEqual([x[0] for x in ver()], [p, p])
        j.colocar_cita("s", "a-estudios")
        self.assertEqual(ver(), [(None, "a-estudios")] * 2)
        with self.assertRaises(j.Fallo):
            j.colocar_cita("s", "no-existe")
        # al quitar una carpeta, sus citas suben con lo demás
        j.cambiar_areas("crear", {"nombre": "Inglés", "padre": "a-estudios"})
        carpeta = next(c["id"] for c in j.leer_areas()["carpetas"] if c["nombre"] == "Inglés")
        j.colocar_cita("s", carpeta)
        j.cambiar_areas("borrar", {"id": carpeta})
        self.assertEqual(ver(), [(None, "a-estudios")] * 2)
        a = j.preparar({"tipo": "crear_evento", "titulo": "Clase", "inicio": "2026-12-28T12:00", "area": "a-estudios"})
        self.assertIn("en el calendario de Estudios", a["texto"])
        with mock.patch.object(j, "google", lambda *x, **k: {"id": "nueva"}), \
                mock.patch.object(j, "traer_calendario", lambda: {"zona": "Europe/Madrid", "eventos": [], "todos": []}):
            j.ejecutar(a["id"])
        self.assertEqual(j.leer("citas.json", {}), {"s": "a-estudios", "nueva": "a-estudios"})

    def test_programar_video(self):
        j.guardar("datos.json", {"canales": {"C": {"id": "C", "nombre": "Canal", "videos": [
            {"id": "p", "titulo": "Nuevo", "estado": "privado", "fecha": "2026-01-01T00:00:00Z"},
            {"id": "u", "titulo": "Viejo", "estado": "público", "fecha": "2026-01-01T00:00:00Z"}]}}})
        manana = (dt.datetime.now() + dt.timedelta(1)).strftime("%Y-%m-%dT17:00")
        pide = {"tipo": "programar_video", "id": "p", "inicio": manana}
        with self.assertRaisesRegex(j.Fallo, "Falta el permiso"):
            j.preparar(pide)
        cuentas = j.leer("cuentas.json", {})
        cuentas["C"]["programar"] = True
        j.guardar("cuentas.json", cuentas)
        for mal in (dict(pide, id="u"), dict(pide, inicio="2020-01-01T10:00"), dict(pide, inicio=""), dict(pide, inicio=manana[:10] + "Tx")):
            with self.assertRaises(j.Fallo):
                j.preparar(mal)
        estado = {"privacyStatus": "private", "embeddable": True, "publicStatsViewable": False, "license": "youtube",
                  "selfDeclaredMadeForKids": False, "madeForKids": False, "uploadStatus": "processed"}
        enviado = []

        def google(cuenta, url, parametros=None, metodo="GET", cuerpo=None, token=None):
            if metodo == "PUT":
                enviado.append(cuerpo)
                return {"status": cuerpo["status"]}
            return {"items": [{"status": dict(estado)}]}
        with mock.patch.object(j, "google", google):
            a = j.preparar(pide)
            self.assertEqual(a["pide"], "sintetico")
            self.assertEqual(enviado, [])
            j.ejecutar(a["id"], False)
            j.ejecutar(j.preparar(pide)["id"])
            self.assertNotIn("containsSyntheticMedia", enviado.pop()["status"])  # se queda como estaba
            st = enviado[0]["status"]
            self.assertEqual((st["privacyStatus"], st["embeddable"], st["publicStatsViewable"], st["containsSyntheticMedia"]),
                             ("private", True, False, False))
            self.assertNotIn("uploadStatus", st)
            v = j.leer("datos.json", {})["canales"]["C"]["videos"][0]
            self.assertEqual((v["estado"], v["fecha"]), ("programado", st["publishAt"]))
            estado["privacyStatus"] = "public"
            with self.assertRaisesRegex(j.Fallo, "ya no es privado"):
                j.ejecutar(j.preparar(pide)["id"], True)
            self.assertEqual(len(enviado), 1)


class Instagram(unittest.TestCase):
    """Un Instagram simulado: qué se pide, qué se guarda y que el permiso no sale nunca."""
    PERMISO = "IGAA" + "x" * 60

    def setUp(self):
        for f in ("instagram.json", "cuentas.json"):
            (j.CASA / f).unlink(missing_ok=True)
        j.guardar("cuentas.json", {"C": {"tipo": "canal", "nombre": "Mi canal"}})
        self.pedidas, self.caido, self.sin_texto = [], None, False
        for p in (mock.patch.object(j, "pedir", self.meta), mock.patch.object(j, "en_segundo_plano", lambda f: f())):
            p.start()
            self.addCleanup(p.stop)
        self.addCleanup(lambda: [(j.CASA / f).unlink(missing_ok=True) for f in ("instagram.json", "cuentas.json")])

    def meta(self, url, metodo="GET", cabeceras=None, cuerpo=None):
        self.assertEqual(metodo, "GET")
        u = j.urllib.parse.urlparse(url)
        q = {k: v[0] for k, v in j.urllib.parse.parse_qs(u.query).items()}
        self.assertEqual(u.netloc, "graph.instagram.com")
        self.pedidas.append((u.path, q))
        if self.caido:
            raise self.caido
        if u.path == "/refresh_access_token":
            return json.dumps({"access_token": self.PERMISO + "2", "expires_in": 5184000}).encode()
        if u.path.endswith("/me"):
            return b'{"user_id":"77","username":"prueba","followers_count":250,"media_count":1}'
        if u.path.endswith("/media"):
            if self.sin_texto and "caption" in q["fields"]:
                raise j.Fallo("(#100) caption", 400)
            m = {"id": "m1", "media_type": "VIDEO", "permalink": "https://www.instagram.com/p/x/", "timestamp": "2026-12-20T10:00:00+0000", "like_count": 9}
            return json.dumps({"data": [m if self.sin_texto else dict(m, caption="Hola", media_product_type="REELS")]}).encode()
        metricas = q["metric"].split(",")
        if "saves" in metricas and len(metricas) > 1 or metricas == ["saves"]:  # una métrica que no admite
            raise j.Fallo("(#100) saves", 400)
        if q.get("metric_type") == "time_series":
            return json.dumps({"data": [{"name": metricas[0], "values": [{"value": 5, "end_time": "2026-12-20T08:00:00+0000"}, {"value": 6, "end_time": "2026-12-21T08:00:00+0000"}]}]}).encode()
        return json.dumps({"data": [{"name": m, "total_value": {"value": 40}} if "since" in q else {"name": m, "values": [{"value": 3}]} for m in metricas]}).encode()

    def test_lee_y_no_ensena_el_permiso(self):
        j.conectar_instagram("C", " " + self.PERMISO + "\n")
        x = j.estado()["instagram"][0]
        d = x["datos"]
        self.assertEqual((x["proyecto"], x["nombre"], d["usuario"], d["seguidores"], d["nuevos"], x["error"]), ("C", "Mi canal", "prueba", 250, 11, None))
        self.assertEqual((d["total"]["reach"], d["antes"]["reach"], "saves" in d["total"], list(d["fallos"])), (40, 40, False, ["saves"]))
        self.assertEqual(d["alcance"][1], {"day": "2026-12-21", "n": 6})
        self.assertEqual([(p["texto"], p["tipo"], p["views"], p["me_gusta"]) for p in d["publicaciones"]], [("Hola", "Reel", 3, 9)])
        self.assertNotIn(self.PERMISO, json.dumps(j.estado()))
        self.assertEqual((j.CASA / "instagram.json").stat().st_mode & 0o777, 0o600)
        j.quitar_instagram("C")
        self.assertEqual(j.estado()["instagram"], [])

    def test_sin_texto(self):
        self.sin_texto = True
        j.conectar_instagram("C", self.PERMISO)
        p = j.estado()["instagram"][0]["datos"]["publicaciones"][0]
        self.assertEqual((p["texto"], p["tipo"]), ("", "Vídeo"))

    def test_renueva_y_aguanta_fallos(self):
        j.conectar_instagram("C", self.PERMISO)
        j.actualizar_instagram()  # recién leído y recién conectado: no pide nada
        n = len(self.pedidas)
        j.actualizar_instagram()
        self.assertEqual(len(self.pedidas), n)
        c = j.leer("instagram.json", {})
        c["C"].update(renovado=0, leido=0)
        j.guardar("instagram.json", c)
        j.actualizar_instagram()
        self.assertEqual(j.leer("instagram.json", {})["C"]["permiso"], self.PERMISO + "2")
        self.caido = j.Fallo("Invalid OAuth access token " + self.PERMISO + "2", 400)
        j.actualizar_instagram(True)
        x = j.estado()["instagram"][0]
        self.assertIn("ya no acepta", x["error"])
        self.assertEqual(x["datos"]["seguidores"], 250)  # se queda con lo último bueno

    def test_rechaza(self):
        for proyecto, permiso in (("C", "corto"), ("C", "x" * 50 + "&a=1"), ("nada", self.PERMISO)):
            with self.assertRaises(j.Fallo):
                j.conectar_instagram(proyecto, permiso)
        self.caido = j.Fallo("Invalid OAuth access token", 400)
        with self.assertRaises(j.Fallo):
            j.conectar_instagram("C", self.PERMISO)
        self.assertEqual(j.leer("instagram.json", {}), {})


class YouTubeFalso(BaseHTTPRequestHandler):
    """Lo justo de YouTube para probar las subidas: sesiones, trozos, fechas y miniaturas."""
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def responde(self, codigo, datos=None, **cab):
        c = json.dumps(datos).encode() if datos is not None else b""
        self.send_response(codigo)
        for k, v in dict(cab, Content_Length=len(c)).items():
            self.send_header(k.replace("_", "-"), str(v))
        self.end_headers()
        self.wfile.write(c)

    def corta(self):
        self.close_connection = True
        self.connection.shutdown(socket.SHUT_RDWR)

    def do_GET(self):
        y, ruta, q = self.server, urllib.parse.urlparse(self.path).path, urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        if ruta.endswith("/channels"):
            return self.responde(200, {"items": [{"contentDetails": {"relatedPlaylists": {"uploads": "UU"}}}]})
        if ruta.endswith("/playlistItems"):
            return self.responde(200, {"items": [{"contentDetails": {"videoId": k}} for k in y.videos]})
        ids = q["id"][0].split(",")
        self.responde(200, {"items": [dict(y.videos[i], processingDetails={"processingStatus": y.proceso}) for i in ids if i in y.videos]})

    def do_POST(self):
        y, cuerpo = self.server, self.rfile.read(int(self.headers["Content-Length"]))
        if "/thumbnails/set" in self.path:
            y.minis.append(cuerpo)
            return self.responde(403 if y.sin_verificar else 200, {"error": {"message": "no"}} if y.sin_verificar else {})
        y.sesiones["s%d" % len(y.sesiones)] = {"meta": json.loads(cuerpo), "tam": int(self.headers["X-Upload-Content-Length"]), "datos": b"", "url": self.path}
        self.responde(200, None, Location="http://127.0.0.1:%d/sesion/s%d" % (y.server_port, len(y.sesiones) - 1))

    def do_PUT(self):
        y, cuerpo = self.server, self.rfile.read(int(self.headers["Content-Length"]))
        if not self.path.startswith("/sesion/"):
            d = json.loads(cuerpo)
            y.videos[d["id"]]["status"] = d["status"]
            return self.responde(200, y.videos[d["id"]])
        s = y.sesiones.get(self.path.rsplit("/", 1)[1])
        if not s or s.get("olvidada"):
            return self.responde(404, {"error": {"message": "Not Found"}})
        m = re.match(r"bytes (\d+)-(\d+)/", self.headers["Content-Range"])
        if m:
            assert int(m[1]) == len(s["datos"]), "trozo repetido o saltado"
            s["datos"] += cuerpo
            y.trozos += 1
        if len(s["datos"]) == s["tam"] and "id" not in s:
            s["id"] = "v%d" % len(y.videos)
            ahora = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            y.videos[s["id"]] = {"id": s["id"], "snippet": dict(s["meta"]["snippet"], publishedAt=ahora), "status": dict(s["meta"]["status"])}
        if m and y.trozos in y.cortes:
            y.cortes.remove(y.trozos)
            return self.corta()
        if "id" in s:
            return self.responde(200, y.videos[s["id"]])
        self.responde(308, None, **({"Range": "bytes=0-%d" % (len(s["datos"]) - 1)} if s["datos"] else {}))


def youtube_falso(puerto=0):
    y = ThreadingHTTPServer(("127.0.0.1", puerto), YouTubeFalso)
    y.videos, y.sesiones, y.minis, y.cortes, y.trozos, y.proceso, y.sin_verificar = {}, {}, [], set(), 0, "succeeded", False
    threading.Thread(target=y.serve_forever, daemon=True).start()
    return y


class Subidas(unittest.TestCase):
    def setUp(self):
        self.y = youtube_falso()
        base = "http://127.0.0.1:%d/" % self.y.server_port
        for k, v in dict(YT=base, SUBIR=base + "videos", SUBIR_MINI=base + "thumbnails/set", TROZO=1000, acceso=lambda c: "ficha", refrescar=lambda **k: None).items():
            p = mock.patch.object(j, k, v)
            p.start()
            self.addCleanup(p.stop)
        j.guardar("cuentas.json", {"C": {"tipo": "canal", "nombre": "Mi canal", "programar": True}, "L": {"tipo": "canal", "nombre": "Solo leer"}})
        j.guardar("datos.json", {})
        j.guardar("subidas.json", [])
        self.archivo = bytes(range(256)) * 14  # 3584 bytes: cuatro trozos

    def tearDown(self):
        self.y.shutdown()
        self.y.server_close()
        for f in ("cuentas.json", "subidas.json", "datos.json"):
            (j.CASA / f).unlink()

    def borrador(self, mini=False, **mas):
        clave = j.nueva_subida("Vídeo final.mp4", len(self.archivo))
        self.assertEqual(j.recibir_trozo(clave, 0, self.archivo[:2000]), 2000)
        self.assertEqual(j.recibir_trozo(clave, 0, self.archivo[:2000]), 2000)  # repetido: no se duplica
        self.assertEqual(j.recibir_trozo(clave, 2000, self.archivo[2000:]), len(self.archivo))
        if mini:
            j.recibir_mini(clave, b"\xff\xd8\xff" + b"x" * 20)
        return dict({"id": clave, "canal": "C", "titulo": "Prueba", "descripcion": "Hola", "etiquetas": "uno, dos palabras", "ninos": False,
                     "sintetico": True, "inicio": (dt.datetime.now() + dt.timedelta(days=2)).strftime("%Y-%m-%dT17:00")}, **mas)

    def subir(self, pasos=1, **mas):
        d = self.borrador(**mas)
        j.ejecutar(j.preparar_subida(d)["id"])
        for _ in range(pasos):
            j.paso_subida(j.leer_subida(d["id"]))
        return j.leer_subida(d["id"])

    def unico(self):
        self.assertEqual(len(self.y.videos), 1)
        self.assertEqual([s["datos"] for s in self.y.sesiones.values() if "id" in s], [self.archivo])
        return next(iter(self.y.videos.values()))

    def test_subida_completa(self):
        d = self.borrador(mini=True)
        r = j.preparar_subida(d)
        self.assertEqual((r["canal_nombre"], r["mini"], self.y.sesiones), ("Mi canal", True, {}))  # el resumen no manda nada
        j.ejecutar(r["id"])
        self.assertEqual(self.y.sesiones, {})
        with self.assertRaises(j.Fallo):
            j.ejecutar(r["id"])  # confirmar dos veces no sube dos
        j.paso_subida(j.leer_subida(d["id"]))
        s, v = j.leer_subida(d["id"]), self.unico()
        self.assertEqual((s["estado"], s["error"], len(self.y.minis)), ("hecha", None, 1))
        meta = self.y.sesiones["s0"]["meta"]
        self.assertEqual((meta["status"]["privacyStatus"], meta["status"]["containsSyntheticMedia"], meta["status"]["selfDeclaredMadeForKids"]), ("private", True, False))
        self.assertNotIn("publishAt", meta["status"])
        self.assertEqual(meta["snippet"]["tags"], ["uno", "dos palabras"])
        self.assertEqual((v["status"]["privacyStatus"], v["status"]["publishAt"]), ("private", j.cuando_publicar(d["inicio"])))
        self.assertFalse(j.ruta_subida(d["id"]).exists())
        self.assertNotIn("url", j.ver_subidas()[0])

    def test_corte_a_medias_sigue_donde_iba(self):
        self.y.cortes = {2}
        s = self.subir()
        self.assertEqual((s["estado"], len(self.y.videos)), ("subiendo", 0))
        self.assertIn("conexión", s["error"])
        j.paso_subida(s)
        self.unico()
        self.assertEqual((len(self.y.sesiones), self.y.trozos), (1, 4))

    def test_corte_al_final_no_duplica(self):
        self.y.cortes = {4}  # YouTube lo recibe todo, pero la respuesta se pierde
        s = self.subir()
        self.assertEqual((s["estado"], len(self.y.videos)), ("subiendo", 1))
        self.y.sesiones["s0"]["olvidada"] = True  # y encima la sesión caduca
        j.paso_subida(s)
        self.unico()
        self.assertEqual((j.leer_subida(s["id"])["estado"], len(self.y.sesiones)), ("hecha", 1))

    def test_final_dudoso_pregunta(self):
        self.y.cortes = {4}
        s = self.subir()
        self.y.sesiones["s0"]["olvidada"] = True
        self.y.videos.clear()
        j.paso_subida(s)
        s = j.leer_subida(s["id"])
        self.assertEqual(s["estado"], "error")
        self.assertEqual(len(self.y.sesiones), 1)  # no la repite por su cuenta
        j.reintentar_subida(s["id"])
        j.paso_subida(j.leer_subida(s["id"]))
        j.paso_subida(j.leer_subida(s["id"]))
        self.assertEqual((j.leer_subida(s["id"])["estado"], len(self.y.videos)), ("hecha", 1))

    def test_sesion_caducada_empieza_de_nuevo(self):
        self.y.cortes = {1}
        s = self.subir()
        self.y.sesiones["s0"]["olvidada"] = True
        j.paso_subida(s)
        j.paso_subida(j.leer_subida(s["id"]))
        self.unico()
        self.assertEqual(j.leer_subida(s["id"])["estado"], "hecha")

    def test_termina_tarde(self):
        d = self.borrador()
        j.ejecutar(j.preparar_subida(d)["id"])
        j.cambiar_subida(d["id"], inicio=(dt.datetime.now() - dt.timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M"))
        j.paso_subida(j.leer_subida(d["id"]))
        s = j.leer_subida(d["id"])
        self.assertEqual((s["estado"], s["sigue"]), ("error", "fecha"))
        self.assertNotIn("publishAt", self.unico()["status"])  # sigue en privado
        j.reintentar_subida(d["id"], d["inicio"])
        j.paso_subida(j.leer_subida(d["id"]))
        self.assertEqual(self.unico()["status"]["publishAt"], j.cuando_publicar(d["inicio"]))

    def test_miniatura(self):
        self.y.proceso = "processing"
        s = self.subir(mini=True, corto=True)
        self.assertEqual((s["estado"], self.y.minis), ("miniatura", []))  # en un Short espera
        self.y.proceso, self.y.sin_verificar = "succeeded", True
        j.paso_subida(s)
        s = j.leer_subida(s["id"])
        self.assertEqual(s["estado"], "hecha")  # el vídeo queda bien aunque la miniatura no
        self.assertIn("verify", s["aviso"])

    def test_cancelar(self):
        self.y.cortes = {2}
        s = self.subir()
        j.cancelar_subida(s["id"])
        j.paso_subida(s)
        self.assertEqual((self.y.videos, j.ver_subidas(), list((j.CASA / "subidas").iterdir())), ({}, [], []))

    def test_borrador_abandonado_se_borra_en_marcha(self):
        viejo, nuevo = self.borrador()["id"], self.borrador()["id"]
        j.cambiar_subida(viejo, creado=j.time.time() - 2 * 86400)

        class Fin(Exception):
            pass
        with mock.patch.object(j.hay_subidas, "wait", side_effect=[None, Fin]), self.assertRaises(Fin):
            j.cambiar_subida(nuevo, creado=j.time.time())
            j.bucle_subidas()
        self.assertFalse(j.ruta_subida(viejo).exists())
        self.assertTrue(j.ruta_subida(nuevo).exists())
        j.cancelar_subida(nuevo)

    def test_rutas(self):
        s = ThreadingHTTPServer(("127.0.0.1", 0), j.Manejador)
        threading.Thread(target=s.serve_forever, daemon=True).start()
        self.addCleanup(s.server_close)
        self.addCleanup(s.shutdown)

        def pide(ruta, cuerpo, ficha=j.FICHA_SESION):
            c = http.client.HTTPConnection("127.0.0.1", s.server_port, timeout=5)
            c.request("POST", ruta, cuerpo if isinstance(cuerpo, bytes) else json.dumps(cuerpo), {"X-Jarvis": ficha})
            r = c.getresponse()
            d = json.loads(r.read())
            c.close()
            return r.status, d
        with mock.patch.object(j, "PUERTO", s.server_port):
            clave = pide("/api/subida/nueva", {"nombre": "a.mp4", "tam": len(self.archivo)})[1]["id"]
            trozo = "/api/subida/trozo?id=%s&desde=" % clave
            self.assertEqual(pide(trozo + "0", self.archivo, "mala")[0], 403)
            self.assertEqual(pide(trozo + "0", self.archivo[:3000]), (200, {"hay": 3000}))
            self.assertEqual(pide(trozo + "3000", self.archivo[3000:]), (200, {"hay": len(self.archivo)}))
            self.assertEqual(pide("/api/subida/miniatura?id=" + clave, b""), (200, {"ok": True}))
            codigo, r = pide("/api/subida/preparar", {"id": clave, "canal": "C", "titulo": "T", "ninos": False, "sintetico": False})
            self.assertEqual((codigo, r["inicio"], self.y.sesiones), (200, None, {}))
            self.assertEqual(pide("/api/confirmar", {"id": r["id"]})[0], 200)
            self.assertEqual(j.ver_subidas()[0]["estado"], "subiendo")
            self.assertEqual(pide("/api/subida/cancelar", {"id": clave})[0], 200)
            self.assertEqual(j.ver_subidas(), [])

    def test_resumen_exige_lo_necesario(self):
        bien = self.borrador()
        for mal, aviso in ((dict(titulo=" "), "título"), (dict(titulo="a" * 101), "100"), (dict(titulo="a<b"), "signos"), (dict(descripcion="ñ" * 2501), "larga"),
                           (dict(ninos=None), "niños"), (dict(sintetico="no"), "IA"), (dict(canal="L"), "permiso"), (dict(canal="X"), "canal"),
                           (dict(inicio="2020-01-01T10:00"), "margen")):
            with self.assertRaisesRegex(j.Fallo, aviso):
                j.preparar_subida(dict(bien, **mal))
        self.assertIsNone(j.preparar_subida(dict(bien, inicio=None))["cuando"])
        with self.assertRaises(j.Fallo):
            j.nueva_subida("foto.jpg", 10)
        with self.assertRaises(j.Fallo):
            j.recibir_mini(bien["id"], b"GIF89a")
        otra = j.nueva_subida("b.mov", 10)
        with self.assertRaisesRegex(j.Fallo, "preparando"):
            j.preparar_subida(dict(bien, id=otra))


if __name__ == "__main__":
    unittest.main()
