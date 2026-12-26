# Alfred

Panel local para Mac con todos tus proyectos, tu correo, tu calendario y tus tareas. Cada canal de YouTube conectado es un proyecto con sus datos de Studio; los que no son de YouTube se crean dentro de un área y llevan notas, cifras que anotas tú y tareas. Le preguntas escribiendo o diciendo «Alfred, ¿cómo va el vídeo de…?».

No usa servicios de pago: los datos salen de las APIs oficiales de Google (gratuitas, con un límite diario muy por encima de este uso) y el análisis, de un modelo abierto en tu Mac o de tu plan de Claude, lo que elijas.

La pantalla se inspira en el aspecto de [FounderOS](https://github.com/Bennettxai/FounderOS); el código es propio y no necesita instalarlo.

## 1. Instalar

Abre **Terminal** y pega:

```bash
curl -fsSL https://raw.githubusercontent.com/bayonajorge26-beep/Logros-App/claude/brave-edison-lpq2nu/jarvis/instalar.sh | bash
```

Para actualizarlo, repite el mismo comando.

## 2. Permiso de Google

Solo se hace una vez. No hace falta tarjeta; si Google ofrece la prueba gratuita de Cloud, ignórala. Los nombres de los menús pueden variar un poco.

1. Entra en [console.cloud.google.com](https://console.cloud.google.com/projectcreate) y crea un proyecto llamado `Alfred`.
2. Con ese proyecto seleccionado, abre cada enlace y pulsa **Habilitar**:
   - [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com)
   - [YouTube Analytics API](https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com)
   - [YouTube Reporting API](https://console.cloud.google.com/apis/library/youtubereporting.googleapis.com)
   - [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com)
   - [Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com)
3. Abre [Google Auth Platform](https://console.cloud.google.com/auth/overview), pulsa **Comenzar**, pon `Alfred` como nombre, tu correo y público **Externo**.
4. En **Público**, añade como usuario de prueba cada cuenta de Google que vayas a conectar. En este modo el permiso caduca cada 7 días y hay que volver a conectar. **Publicar aplicación** lo evita, pero Google pide antes una página principal y una política de privacidad públicas.
5. En **Clientes**, crea un cliente de tipo **App de escritorio** y descarga el **JSON**.
6. En Alfred, elige ese archivo y pulsa **Añadir canal de YouTube**. Google avisará de que no ha verificado la aplicación (es la tuya): **Configuración avanzada → Ir a Alfred**. Marca todas las casillas.
7. Repite **Añadir canal** por cada canal, eligiendo su cuenta. Para el correo y la agenda, pulsa **Conectar** en Gmail o en Google Calendar: es un solo permiso para los dos.

## 3. El cerebro (opcional)

Se elige en **Conexiones → Cerebro**. Sin ninguno, Alfred da cifras, comparativas y previsión, pero no analiza ni propone cambios de calendario.

### Modelo abierto en tu Mac (recomendado para no gastar nada)

1. Instala [Ollama](https://ollama.com/download/mac) y ábrelo.
2. Mira la memoria del Mac en **menú Apple → Acerca de este Mac** y descarga un modelo en Terminal:

   | Memoria | Comando | Descarga aproximada |
   |---|---|---|
   | 8 GB | `ollama pull qwen3.5:4b` | 3,3 GB |
   | 16 GB o más | `ollama pull qwen3.5:9b` | 6,6 GB |

3. En Alfred, abre **Conexiones** y elige el modelo.

Con el de 9B las respuestas son más completas; el de 4B es más escueto y se despista más. No hace falta cuenta y los datos no se envían a ninguna IA externa. Alfred oculta los modelos que Ollama ejecuta en su nube. Si eliges uno local y falla, contesta con los cálculos; nunca pasa a Claude.

### Claude

```bash
curl -fsSL https://claude.ai/install.sh | bash
claude
```

Inicia sesión con tu cuenta de Claude, no con una clave de API. Cada pregunta gasta de los límites normales de tu plan. Alfred retira las claves de API del entorno para no facturar por esa vía. Si tienes activado el uso extra de pago, desactívalo en los ajustes de Claude si no lo quieres.

## Qué hay en la pantalla

- **Menú lateral:** todo ordenado por categorías: **Día a día**, **Mis áreas** y **Sistema**. Cada área es una carpeta que se abre y puede tener carpetas dentro de otras, hasta seis niveles. Cada canal es un proyecto dentro de **Business**, y al abrirlo salen su YouTube, su Instagram, su calendario y sus tareas. El **+** junto a un área o carpeta crea otra dentro; **Está en** mueve un proyecto o una carpeta. Al quitar una carpeta, lo de dentro sube a la de arriba y no se borra. En el iPhone es el botón **Menú**.
- **Inicio:** tres cosas y nada más.
  - **Tu día en 30 segundos:** lo que va bien, lo que va mal y lo que toca hoy.
  - **Decisiones pendientes:** las que apuntas tú y las que Alfred detecta con reglas fijas, sin IA: un CTR o una retención por debajo de lo normal en vídeos del último mes, un canal sin nada programado o una tarea con tres días de retraso. **Sí** crea la tarea para hoy, **No** la quita y **Mañana** la vuelve a enseñar al día siguiente.
  - **Tu secretario** (dentro de «Tu día»): cada mañana, desde las 7 y con el Mac encendido, Claude lee los datos del panel y deja un informe corto y hasta tres propuestas, que salen en Decisiones pendientes con su motivo. Está apagado hasta que lo actives en **Conexiones**. Solo un **Sí** crea la tarea, y aprende de lo que aceptas y rechazas. Gasta de los límites de tu plan de Claude, con un tope de cuatro informes al día.
  - **Estado de tus negocios:** tus canales y los proyectos de Business con su cifra, su cambio y el siguiente paso. Los canales comparan los últimos 28 días con los 28 anteriores: va bien desde +10 % y necesita atención desde −15 %.
- **Hoy:** el plan del día por franjas, tus tres prioridades, el próximo estreno y lo que necesita de ti. Tus proyectos, el correo, la lista sin fecha y los accesos están en **Mostrar más**.
- **Vacía la cabeza** (en Tareas): escribe o dicta una cosa por línea («gimnasio cada lunes y viernes a las 7») y **Ordenar** las convierte en tareas con su día y su hora. Con `#gym` o `#estudios` van a esa área. No usa IA. «A las 7», sin más, se entiende de la tarde.
- **Mapa:** todas las áreas y lo que cuelga de cada una.
- **Tareas:** las de hoy con su progreso, las de más adelante y las que no tienen fecha. Las que se repiten vuelven a estar pendientes cuando les toca. La estrella marca una prioridad.
- **Calendario:** el mes con tus vídeos, tus tareas y tus citas de Google. Pulsa un día para verlo o añadirle algo. Los vídeos y las tareas salen aunque no conectes Google Calendar.
- **Correo:** los no leídos de la bandeja principal de los últimos 14 días.
- **Accesos:** enlaces a cualquier web (Canva, Drive, tu tienda), sueltos o dentro de un proyecto.

Lo secundario queda detrás de **Mostrar más**.

## Las analíticas de cada canal

Con periodos de 7, 28, 90 y 365 días o desde el inicio, comparados con el anterior: **Resumen**, **Contenido**, **Alcance** (impresiones, CTR, fuentes, búsquedas), **Interacción**, **Audiencia** (edad, género, países, dispositivos) e **Ingresos**. Al pulsar un vídeo sale su curva de retención y de dónde vienen sus vistas.

Lo que las APIs de Google no dan y solo está en YouTube Studio: el tiempo real minuto a minuto, los espectadores únicos y las horas a las que tu público está en YouTube. «Últimas 48 horas» se calcula anotando las vistas cada media hora mientras Alfred está abierto. Los comentarios necesitarían un permiso que también permite escribir, así que no se piden.

## Qué puede y qué no

- **Impresiones y CTR:** Google empieza a preparar esos informes al conectar el canal; tardan uno o dos días y no cubren todo el historial anterior.
- **Ingresos y CPM:** solo existen en canales monetizados.
- **Retraso:** YouTube Analytics va unos dos días por detrás; las vistas totales son más recientes.
- **Previsión:** aplica la evolución de tus vídeos públicos del mismo formato. Con menos de 3 comparables no da ninguna.
- **Calendario:** los cambios que pides a Alfred los confirmas con un botón. De Google se leen este mes y los tres siguientes.
- **Calendarios separados:** cada área, carpeta y proyecto tiene el suyo; el de un área incluye lo que cuelga de ella. «Todo junto» los enseña a la vez y avisa si dos cosas con hora coinciden. Es un reparto de Alfred (`~/.jarvis/citas.json`): en Google Calendar las citas siguen en tu calendario de siempre.
- **Correo:** solo lectura. Alfred ve remitente, asunto y las primeras palabras; no puede enviar, borrar ni marcar nada.
- **Voz:** Chrome envía el audio a Google para transcribirlo mientras «Escuchar» está activo o estás dictando.
- **YouTube:** solo lectura, salvo que pulses **Conexiones → Permitir subir vídeos**, una vez por canal. Con ese permiso, Alfred solo sube los vídeos que confirmas, les pone la miniatura y pone o cambia la fecha de estreno. El permiso de Google (`youtube.force-ssl`) es más amplio: también permitiría editar y borrar, pero Alfred no lo usa para eso.
- **Subir vídeos:** en **Subir vídeo**, arrastra el archivo, rellena los datos y revisa el resumen; no sale nada del Mac hasta que lo confirmas. Alfred guarda una copia temporal en `~/.jarvis/subidas`, la sube siempre en privado y por partes, y después le pone la fecha. Si se corta la conexión o se apaga el Mac, sigue donde iba sin duplicar el vídeo. Si termina tarde para la hora elegida, se queda en privado y te pide otra. El Mac tiene que estar encendido hasta que ponga «Listo». La copia se borra al terminar; si dejas un vídeo sin confirmar, al cabo de un día. Las miniaturas propias exigen un canal verificado con teléfono, y en los Shorts se ponen cuando YouTube termina de procesarlos. YouTube admite 100 subidas al día por proyecto, gratis.
- **Instagram:** solo lectura, con la API oficial de Meta. Se conecta desde el Mac, en **el proyecto → Instagram**, pegando un permiso que generas en tu propia app de Meta. Hace falta una cuenta profesional y pública; no hace falta página de Facebook, contraseña ni clave secreta. El permiso dura 60 días y Alfred lo renueva solo cada semana, siempre que el Mac se encienda de vez en cuando. Según cómo lo genere Meta, puede servir también para publicar o contestar: Alfred solo hace lecturas. Se guarda en `~/.jarvis/instagram.json`. Las cifras tardan hasta 48 horas.
- **Programar vídeos:** desde la ficha del vídeo, desde un día del calendario o pidiéndoselo a Alfred. YouTube no deja programar un vídeo que ya fue público. Lo que marcaste en YouTube sobre contenido hecho con IA se conserva, salvo que elijas cambiarlo al programar.

Los permisos y datos se guardan en `~/.jarvis`. Si eliges Claude como cerebro, los datos del panel, incluidos los títulos del calendario y las tareas, se envían a Claude en cada pregunta. El correo solo se envía si preguntas por él. El secretario envía esos mismos datos cada mañana, sin el correo.

## Desinstalar

```bash
pkill -f .jarvis/app/jarvis.py; rm -rf ~/.jarvis ~/Applications/Alfred.app
```

Después quita el acceso en [myaccount.google.com/connections](https://myaccount.google.com/connections).

## Pruebas

```bash
python3 -m unittest discover -s jarvis
```

## En el iPhone

Alfred tiene un diseño propio para el teléfono y se añade a la pantalla de inicio como una app. El iPhone llega al Mac por la red privada de [Tailscale](https://tailscale.com), gratis para uso personal. Alfred sigue escuchando solo en `127.0.0.1`: ni el panel ni tus datos quedan accesibles desde internet.

**Lo único que se hace público es el nombre del Mac en Tailscale.** El certificado HTTPS lo deja, junto al nombre de tu red, en un [registro abierto](https://tailscale.com/kb/1153/enabling-https) del que no se puede quitar. Si lleva tu nombre, cámbialo antes de activar por uno neutro, como `alfred-mac`, en la [lista de equipos](https://login.tailscale.com/admin/machines). Alfred te enseña el nombre y espera tu confirmación.

1. Instala Tailscale en el Mac y en el iPhone, con la misma cuenta.
2. En Alfred, en el Mac: **Conexiones → Alfred en el iPhone → Activar**. La primera vez, Tailscale pide permiso en su web.
3. Apunta con la cámara del iPhone al código QR, ábrelo en Safari y pulsa **Compartir → Añadir a pantalla de inicio**.

Solo entra la cuenta de Tailscale con la que se activó. Conectar cuentas de Google se hace siempre en el Mac. El Mac tiene que estar encendido y despierto; si no lo está, el iPhone enseña lo último que cargó. Esa copia no incluye el correo y se borra desde el iPhone, en **Menú → Conexiones → Borrar la copia de este iPhone**; **Desactivar** no la borra. Al activarlo, Alfred arranca solo al iniciar sesión en el Mac (`~/Library/LaunchAgents/local.jarvis.plist`); **Desactivar** quita las dos cosas.

### Widget

1. Instala [Scriptable](https://apps.apple.com/app/scriptable/id1405459188) (gratis) en el iPhone y ábrela una vez, con iCloud Drive activado y la misma cuenta de Apple que el Mac.
2. En Alfred, en el Mac: **Conexiones → Widget del iPhone**, marca qué quieres ver y pulsa **Activar widget**.
3. En el iPhone, añade un widget de Scriptable y, en **Editar widget → Script**, elige **Alfred**.

Alfred deja dos archivos en la carpeta de Scriptable de tu iCloud Drive: el widget y un resumen con lo que has marcado y, si has activado Alfred en el iPhone, su dirección privada de Tailscale, para abrirlo al tocar el widget. El tamaño pequeño enseña solo lo primero de la lista; el mediano y el grande, todo. El correo nunca se incluye. Está apagado hasta que lo actives, y **Quitar** borra los dos archivos. iOS decide cada cuánto se refresca, y con el Mac apagado enseña lo último que se guardó.

Las carpetas y archivos internos siguen llamándose `jarvis`, el nombre anterior, para no perder datos ni permisos.
