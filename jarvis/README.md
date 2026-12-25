# Jarvis

Panel local para Mac con todos tus proyectos, tu calendario y tus tareas. Cada canal de YouTube conectado es un proyecto con sus datos de Studio; los que no son de YouTube se crean con **Nuevo proyecto** y llevan notas, cifras que anotas tú y tareas. Le preguntas escribiendo o diciendo «Jarvis, ¿cómo va el vídeo de…?».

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

1. Entra en [console.cloud.google.com](https://console.cloud.google.com/projectcreate) y crea un proyecto llamado `Jarvis`.
2. Con ese proyecto seleccionado, abre cada enlace y pulsa **Habilitar**:
   - [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com)
   - [YouTube Analytics API](https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com)
   - [YouTube Reporting API](https://console.cloud.google.com/apis/library/youtubereporting.googleapis.com)
   - [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com)
3. Abre [Google Auth Platform](https://console.cloud.google.com/auth/overview), pulsa **Comenzar**, pon `Jarvis` como nombre, tu correo y público **Externo**.
4. En **Público**, añade como usuario de prueba cada cuenta de Google que vayas a conectar. En este modo el permiso caduca cada 7 días y hay que volver a conectar. **Publicar aplicación** lo evita, pero Google pide antes una página principal y una política de privacidad públicas.
5. En **Clientes**, crea un cliente de tipo **App de escritorio** y descarga el **JSON**.
6. En Jarvis, elige ese archivo y pulsa **Añadir canal de YouTube**. Google avisará de que no ha verificado la aplicación (es la tuya): **Configuración avanzada → Ir a Jarvis**. Marca todas las casillas.
7. Repite **Añadir canal** por cada canal, eligiendo su cuenta, y pulsa **Conectar Google Calendar**.

## 3. El cerebro (opcional)

Se elige en **Conexiones → Cerebro**. Sin ninguno, Jarvis da cifras, comparativas y previsión, pero no analiza ni propone cambios de calendario.

### Modelo abierto en tu Mac (recomendado para no gastar nada)

1. Instala [Ollama](https://ollama.com/download/mac) y ábrelo.
2. Mira la memoria del Mac en **menú Apple → Acerca de este Mac** y descarga un modelo en Terminal:

   | Memoria | Comando | Descarga aproximada |
   |---|---|---|
   | 8 GB | `ollama pull qwen3.5:4b` | 3,3 GB |
   | 16 GB o más | `ollama pull qwen3.5:9b` | 6,6 GB |

3. En Jarvis, abre **Conexiones** y elige el modelo.

Con el de 9B las respuestas son más completas; el de 4B es más escueto y se despista más. No hace falta cuenta y los datos no se envían a ninguna IA externa. Jarvis oculta los modelos que Ollama ejecuta en su nube. Si eliges uno local y falla, contesta con los cálculos; nunca pasa a Claude.

### Claude

```bash
curl -fsSL https://claude.ai/install.sh | bash
claude
```

Inicia sesión con tu cuenta de Claude, no con una clave de API. Cada pregunta gasta de los límites normales de tu plan. Jarvis retira las claves de API del entorno para no facturar por esa vía. Si tienes activado el uso extra de pago, desactívalo en los ajustes de Claude si no lo quieres.

## Las analíticas de cada canal

Con periodos de 7, 28, 90 y 365 días o desde el inicio, comparados con el anterior: **Resumen**, **Contenido**, **Alcance** (impresiones, CTR, fuentes, búsquedas), **Interacción**, **Audiencia** (edad, género, países, dispositivos) e **Ingresos**. Al pulsar un vídeo sale su curva de retención y de dónde vienen sus vistas.

Lo que las APIs de Google no dan y solo está en YouTube Studio: el tiempo real minuto a minuto, los espectadores únicos y las horas a las que tu público está en YouTube. «Últimas 48 horas» se calcula anotando las vistas cada media hora mientras Jarvis está abierto. Los comentarios necesitarían un permiso que también permite escribir, así que no se piden.

## Qué puede y qué no

- **Impresiones y CTR:** Google empieza a preparar esos informes al conectar el canal; tardan uno o dos días y no cubren todo el historial anterior.
- **Ingresos y CPM:** solo existen en canales monetizados.
- **Retraso:** YouTube Analytics va unos dos días por detrás; las vistas totales son más recientes.
- **Previsión:** aplica la evolución de tus vídeos públicos del mismo formato. Con menos de 3 comparables no da ninguna.
- **Calendario:** Jarvis propone los cambios y tú los confirmas con un botón.
- **Voz:** Chrome envía el audio a Google para transcribirlo mientras «Escuchar» está activo.
- **YouTube:** solo lectura; no puede modificar tus vídeos.

Los permisos y datos se guardan en `~/.jarvis`. Si eliges Claude como cerebro, los datos del panel, incluidos los títulos del calendario, se envían a Claude en cada pregunta.

## Desinstalar

```bash
pkill -f .jarvis/app/jarvis.py; rm -rf ~/.jarvis ~/Applications/Jarvis.app
```

Después quita el acceso en [myaccount.google.com/connections](https://myaccount.google.com/connections).

## Pruebas

```bash
python3 -m unittest discover -s jarvis
```
