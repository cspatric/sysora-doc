# Distribución y producto {#distribution-and-product}

> Propuesta. Lo único publicado son las preversiones `v0.1.0-alpha.1` y `v0.1.0-alpha.2`, en GitHub con sus imágenes de contenedor en `ghcr.io`, y los tres paquetes de npm de `0.1.0-alpha.1`. No se publica nada en crates.io. Los nombres de los paquetes no están verificados y pueden cambiar.
>
> Estado. El repositorio construye un binario estático y una imagen de contenedor, y el workflow de release publicó ambos para `v0.1.0-alpha.1` y `v0.1.0-alpha.2`. Un mantenedor publicó a mano, a partir de sus tarballs, los tres paquetes de npm de `0.1.0-alpha.1`. El repositorio también tiene una unit de systemd y manifiestos de Kubernetes. [Qué existe hoy](#what-exists-today) separa esos elementos del job `npm` del workflow de release, que no se ha ejecutado, y de la firma, `sysora models pull` y el Hub, que son Conceptual.

## Ecosistema {#ecosystem}

Sysora Core (daemon), Nano (microagentes), Predictor, Reasoner/Cortex, Verifier, Hub, Lab, Bench, SDK y Console.

## Canales {#channels}

| Canal | Contenido | Estado |
|---|---|---|
| GitHub | Código fuente y releases, en un único monorepo ([ADR 0005](adr/0005-single-monorepo-under-apache-2-0.md)) | El código fuente está publicado. El workflow de release se ejecutó para los tags `v0.1.0-alpha.1` el 2026-12-14 y `v0.1.0-alpha.2` el 2026-12-15, y creó para cada uno una preversión con dos tarballs y sus archivos SHA-256. |
| crates.io | Crates de Rust | Conceptual. El workspace define `publish = false`. |
| npm | El launcher `sysora` y un paquete con el binario para cada plataforma. El SDK es Conceptual. | Construido y probado a partir de los artefactos del release en [`packages/npm`](../packages/npm/README.md). `0.1.0-alpha.1` se publicó a mano el 2026-12-14, bajo el dist-tag `next`, y el registry también apunta `latest` a ella. Se espera que las versiones posteriores salgan del workflow de release, que no se ha ejecutado, consulta [Publicar en npm](#publishing-to-npm). |
| Hugging Face | Pesos de modelos, adapters y datasets | Conceptual. Los pesos de `sysora-trained` van dentro de los paquetes de más abajo, y no se publica nada en Hugging Face. |
| Docker Hub / otro registry | Imágenes del Hub y del Lab | Conceptual. La imagen del agente está en `ghcr.io/cspatric/sysora`, consulta más abajo. |
| Sitio del proyecto | Documentación, instalación, arquitectura, fichas de modelos, benchmarks, guías de seguridad | Conceptual. La documentación está en `docs/`. |

## Qué existe hoy {#what-exists-today}

| Artefacto | Estado |
|---|---|
| Binario estático `sysora` para `x86_64-unknown-linux-musl` y `aarch64-unknown-linux-musl` | `.github/workflows/release.yml` lo construye cuando se sube un tag `v*`, en un tarball con `LICENSE`, `README.md`, el archivo de la unit y la configuración de ejemplo, y un archivo SHA-256. Desde `v0.1.0-alpha.3`, el tarball también incluye el paquete de modelos `sysora-trained` en `share/sysora/models`, que el workflow comprueba con el binario que acaba de construir. El workflow se ejecutó para `v0.1.0-alpha.1` y `v0.1.0-alpha.2`. Los dos builds pasaron cada vez, y cada binario ejecutó `sysora version` en un runner de su propia arquitectura. El binario x86_64, enlazado como `static-pie`, también ejecutó `sysora version` y `sysora doctor` en un host de desarrollo. El binario aarch64 no ha ejecutado nada más allá de ese paso. |
| Imagen de contenedor `ghcr.io/cspatric/sysora` para `linux/amd64` y `linux/arm64` | El `Dockerfile` la construye sobre una base distroless nonroot, y el mismo workflow la publica. `0.1.0-alpha.1` y `0.1.0-alpha.2` están publicadas, y una solicitud sin credenciales lista sus tags. Para `0.1.0-alpha.1`, además leyó el manifiesto. El manifiesto es un índice con una imagen para cada plataforma y un manifiesto de attestation para cada imagen, cuyo contenido no se leyó. La imagen amd64 pesa unos 11 MB y se ejecutó con su comando por defecto en un host Docker: `sysora doctor` pasó y la comprobación de salud informó que estaba saludable. La imagen arm64 no se ha ejecutado. El job `image` tardó 14,5 minutos, 13,9 de ellos en el paso de build, donde la mitad arm64 se compila bajo emulación QEMU, la causa probable. El build nativo de cada tarball tardó cerca de un minuto. Desde `0.1.0-alpha.3`, la imagen incluye el paquete de modelos `sysora-trained` en `/usr/share/sysora/models`. Un build amd64 de ella, hecho con Docker 29 en una máquina virtual, listó y verificó los tres modelos, `sysora doctor` los informó como cargados y el agente los cargó al arrancar. La imagen arm64 con el paquete de modelos no se ha construido. |
| Unit de systemd | `deploy/systemd/sysora.service`, en el tarball. |
| DaemonSet de Kubernetes | `deploy/kubernetes/`, solo en el repositorio. |
| Configuraciones de ejemplo | `deploy/config/sysora.toml` y `deploy/kubernetes/sysora.toml`. |
| Paquetes de npm `sysora`, `@sysora/cli-linux-x64` y `@sysora/cli-linux-arm64` | `packages/npm` contiene el launcher, el script que prepara los paquetes a partir de los tarballs del release, el script que los publica y sus pruebas, que se ejecutan en el CI. El job `npm` del workflow de release publica tras una aprobación, cuando la variable de repositorio `NPM_PUBLISH` es `true`. El script de build y un dry run del script de publicación se ejecutaron sobre los tarballs de `v0.1.0-alpha.1`, y el launcher y el paquete x86_64 preparados, instalados sin conexión desde tarballs locales, ejecutaron `sysora version` y `sysora doctor`. Después, un mantenedor publicó los tres paquetes a mano el 2026-12-14, y el registry sirve los checksums de los paquetes preparados. `npm install -g sysora@next` desde el registry, con la caché de npm vacía y en un prefijo desechable, ejecutó `sysora version` y `sysora doctor` en Node 22.22.2 y en Node 24.24.0, en el host de desarrollo x86_64. El paquete aarch64 no se ha instalado en un host arm64. Desde `0.1.0-alpha.3`, el workflow de release prepara el paquete de modelos `sysora-trained` en los dos paquetes de plataforma, donde la línea de comandos lo encuentra junto al binario ([ADR 0021](adr/0021-model-pack-next-to-the-binary.md)). Un ensayo de ese build usó sustitutos locales para los dos tarballs y el binario estático x86_64 de `af0ed9b`. Con `--models models/sysora-trained`, el build preparó el paquete de modelos en los dos paquetes de plataforma, el dry run del script de publicación listó sus cinco archivos en cada uno y, con el launcher y el paquete x86_64 instalados sin conexión desde tarballs locales, `sysora models list` y `sysora doctor` cargaron los tres modelos con un directorio home vacío y sin configuración. El paquete aarch64 se preparó y no se ejecutó, y no se ha publicado ningún paquete de npm con un paquete de modelos. El job `npm` no se ha ejecutado. |
| Releases firmados y artefactos firmados | Conceptual. El workflow de release publica archivos SHA-256 y no firma nada, así que un checksum detecta una descarga dañada y no una manipulada. |
| Pesos de modelos | El paquete de modelos `sysora-trained` en `models/sysora-trained`, tres modelos Nano de 69 KiB en total, con licencia Apache-2.0. Desde `v0.1.0-alpha.3`, los tarballs del release, la imagen de contenedor y los paquetes de plataforma de npm lo incluyen ([su ficha](../models/sysora-trained/README.md)). |
| `sysora models pull` | Conceptual |
| Imágenes del Hub y del Lab | Conceptual |

[Despliegue](deployment.md) explica cómo instalar y ejecutar lo que existe.

## Licencia {#license}

**Apache-2.0** para el código y la documentación del propio Sysora, con el texto estándar en [LICENSE](../LICENSE) ([ADR 0005](adr/0005-single-monorepo-under-apache-2-0.md)). Las licencias de dependencias, modelos y datasets son aparte: se revisan por separado y deben conservarse y atribuirse. Los pesos que Sysora entrena desde cero también son Apache-2.0, como lo son los de `sysora-trained`. Un derivado de un modelo de terceros conserva los términos originales ([third-party-models.md](third-party-models.md)), y las licencias de los datasets todavía no están decididas.

## Qué instalas y qué conectas {#what-you-install-and-what-you-connect}

Conceptual. Esta es la instalación objetivo. En la v0.1 el binario es el agente y la línea de comandos, sin Hub, el empaquetado es un tarball, una imagen, un archivo de unit y npm, y los pesos que se incluyen son los tres modelos Nano de `sysora-trained`.

La instalación incluye todos los modelos menos uno. Instalas una vez, el agente funciona sin conexión desde el primer arranque, y la única configuración relacionada con modelos es conectar el modelo grande, el Reasoner ([ADR 0006](adr/0006-ship-small-models-with-the-install.md)).

```mermaid
flowchart TD
  NPM["npm install -g sysora"] --> WRAP["Wrapper mínimo de JS<br/>(spawn, sin shell)"]
  NPM --> BIN["Binario de Rust por plataforma<br/>agente, CLI, Hub"]
  NPM --> W12["Pesos: Nano del nivel 1,<br/>Predictor del nivel 2"]
  NPM --> W3["Pesos: Embed, Verifier<br/>del nivel 3 (Hub)"]

  subgraph BUNDLED["Incluido en la instalación: funciona sin conexión desde el primer arranque"]
    T0["Detectores estadísticos del nivel 0<br/>(código en el binario)"]
    T1["Microagentes Nano del nivel 1"]
    T2["Predictor del nivel 2"]
    T3["Embed, Verifier del nivel 3"]
  end

  BIN --> T0
  W12 --> T1
  W12 --> T2
  W3 --> T3

  subgraph CONNECT["Tú conectas: la única configuración de modelos"]
    T4["Reasoner del nivel 4<br/>1,5B-4B, 1-3 GB en Q4"]
  end

  CFG["Ajuste del Hub:<br/>models.reasoner"] -. "opcional" .-> T4
  PULL["sysora models pull reasoner-4b<br/>(explícito, revisión fijada, verificación de hash)"] -. "opcional" .-> T4
```

Instalar el paquete nunca descarga modelos pesados ni instala un servicio privilegiado. Los modelos pequeños son archivos dentro de los paquetes, no el resultado de un script de instalación. Los niveles de modelos se explican en [models.md](models.md#model-tiers-what-runs-where).

## Primera ejecución {#first-run}

En el repositorio existen la instalación, la configuración, la comprobación de un host y el inicio y la parada del agente en segundo plano. El paquete de npm `0.1.0-alpha.1` tiene la instalación y las comprobaciones. Mientras toda versión sea una preversión, pide a npm el tag `next`:

```console
$ npm install -g sysora@next
$ sysora version
$ sysora doctor
```

npm no ejecuta ningún script de instalación y no descarga nada más allá de los paquetes, así que no se configura nada en el momento de la instalación. En un build del repositorio, la configuración es un comando: `sysora init` hace unas preguntas y escribe un archivo de configuración, y `sysora` solo en una terminal, antes de que exista cualquier archivo de configuración, abre un menú que ofrece la misma configuración. Ofrece solo los ajustes que el agente lee hoy, consulta [cli.md](cli.md#init). `0.1.0-alpha.1`, la única versión en npm antes de `0.1.0-alpha.3`, no tiene ni `init` ni el menú, y no tiene ninguno de estos: `agent start`, `agent stop`, `stop`, `incidents`, `diagnose` y `models install`. Un build desde el código fuente los tiene todos. `sysora agent start` ejecuta el agente en segundo plano como el usuario actual, y `sysora stop` lo detiene, consulta [cli.md](cli.md#agent-start). Bajo un gestor de servicios, es la unit la que inicia el agente, consulta [Despliegue](deployment.md#bare-metal-or-vm-with-systemd).

Conceptual. La primera ejecución debe terminar con un agente que ya tiene sus modelos pequeños, porque vienen en el paquete:

```bash
npm install -g sysora
sysora init
sysora agent start
sysora doctor
```

El agente arranca con los niveles 0 a 2 cargados y no necesita descarga ni red. `sysora doctor` informa de los modelos cargados y de `reasoner: not configured`. Eso basta para observar, detectar y predecir. El diagnóstico en lenguaje natural necesita el Reasoner. Una parte todavía no es cierta: `doctor` no tiene ninguna línea para un Reasoner.

Desde un build del código fuente, lo que funciona hoy es:

```console
$ cargo build --release --locked -p sysora-cli
$ target/release/sysora init
$ target/release/sysora doctor
$ target/release/sysora agent start
$ target/release/sysora status
$ target/release/sysora stop
```

`sysora run`, en cambio, ejecuta el agente en primer plano. `sysora diagnose` ejecuta una comprobación corta sin un agente, y `sysora incidents` lista los incidentes que escribió un agente. Desde `0.1.0-alpha.3`, el agente también arranca los tres modelos Nano de `sysora-trained` cuando su instalación incluye el paquete de modelos, y un build desde el código fuente arranca solo con el nivel 0. `sysora doctor` informa del paquete de modelos en una línea `models` y no tiene ninguna línea para un Reasoner. No necesita descarga ni red. Consulta el [README](../README.md#quick-start) y [Despliegue](deployment.md).

## Conectar el Reasoner {#connecting-the-reasoner}

Conceptual. No hay Hub ni Reasoner, y `sysora models pull` no existe.

El Reasoner es opcional y es el único modelo que configuras. Se configura **en el Hub**: los agentes nunca lo contactan. Conectar agentes a un Hub (enrollment, mTLS) es un paso aparte, que solo hace falta con más de un host.

```mermaid
flowchart TD
  Q{"¿Quieres un diagnóstico<br/>en lenguaje natural?"}
  Q -- no --> N["Deja el Reasoner desactivado.<br/>Todo lo demás sigue funcionando."]
  Q -- sí --> W{"¿Dónde se ejecutará el modelo?"}
  W -- "En el host del Hub" --> L["Descarga reasoner-4b;<br/>el Hub lo sirve"]
  W -- "En un servidor que operas" --> E["Define el endpoint<br/>(compatible con OpenAI)"]
  W -- "En un proveedor de terceros" --> X["Define el endpoint y acepta<br/>enviar evidencias enmascaradas"]
```

| Opción | Qué haces | A dónde va la evidencia del incidente |
|---|---|---|
| **Sin configurar** (por defecto) | Nada. La detección, la predicción y las recomendaciones basadas en reglas siguen funcionando en los niveles de autonomía L0–L2. | A ninguna parte |
| **Modelo local** | `sysora models pull reasoner-4b`. El Hub lo sirve con llama.cpp. Necesita unos 2–3 GB de disco para los pesos Q4, y RAM o una GPU dimensionadas por medición. | Se queda en tu red |
| **Un endpoint que operas** | Define el endpoint de un servidor compatible con OpenAI, por ejemplo el servidor de llama.cpp. | Se queda en tu red si el servidor lo hace |
| **Una API externa** | Define el endpoint y acepta explícitamente. | **Sale de tu red.** La evidencia se enmascara antes. Lee los términos del proveedor. |

Illustrative. Ajustes del Hub. El esquema real no es final, y el Hub no existe:

```toml conceptual
[reasoner]
enabled = true
endpoint = "http://localhost:8080/v1"
model = "reasoner-4b"
api_key_env = "SYSORA_REASONER_KEY"
```

`api_key_env` nombra una variable de entorno, así que la clave no se guarda en el archivo. Con `enabled = false`, el valor por defecto, el Hub no contacta ningún modelo. El Predictor forma parte de la instalación y no necesita ningún ajuste.

El agente tiene su propia configuración, y el presupuesto de modelos del host que contiene es real. El agente no acepta una tabla `[reasoner]` y rechaza las claves que no conoce:

```toml
[models]
enabled = true
dir = "/usr/share/sysora/models"
memory_budget_mb = 100
```

Las claves del agente están en [Configuración](configuration.md#models). El boceto anterior de esta página usaba YAML y la clave `host_budget_mb`. El formato implementado es TOML ([ADR 0009](adr/0009-toml-configuration.md)), y la clave es `memory_budget_mb`.

## Binarios y npm {#binaries-and-npm}

- Linux **x86_64** y **ARM64**. El workflow de release construye ambos como binarios musl estáticos. Se ejecutó para `v0.1.0-alpha.1`, y cada binario ejecutó `sysora version` en un runner de su propia arquitectura.
- Los paquetes de npm son `sysora`, un launcher de Node, y un paquete con el binario para cada plataforma, `@sysora/cli-linux-x64` y `@sysora/cli-linux-arm64`. El launcher lista los paquetes de plataforma como dependencias opcionales fijadas a su propia versión, así que npm instala solo el que coincide con el host. El launcher pasa sus argumentos al binario **sin un shell**, reenvía SIGHUP, SIGINT, SIGQUIT, SIGTERM, SIGUSR1, SIGUSR2 y SIGALRM, y termina con el código de salida del binario ([`packages/npm`](../packages/npm/README.md)). Está pensado para el uso interactivo y el CI. Un servicio ejecuta el binario nativo, porque el launcher se queda residente (unos 44 MiB) y Node no arranca bajo el `MemoryDenyWriteExecute=yes` de la unit reforzada.
- Ningún paquete ejecuta un script de instalación ni descarga nada. Instalar con `--omit=optional` no deja ningún binario, y el launcher lo avisa. En otro sistema operativo, npm rechaza la instalación con `EBADPLATFORM`, porque el paquete del launcher está limitado a `linux`.
- `packages/npm/scripts/build.js` prepara los paquetes a partir de los tarballs del release. Rechaza un checksum que no coincide, un artefacto ausente y un binario que no sea un ejecutable ELF de 64 bits para la plataforma o que pida un intérprete de programa, y registra el SHA-256 de cada binario en el manifiesto. Con `--models <directory>` también prepara un paquete de modelos verificado en `share/sysora/models` de cada paquete de plataforma ([ADR 0021](adr/0021-model-pack-next-to-the-binary.md)). `packages/npm/scripts/publish.js` primero comprueba que los paquetes preparados, y los archivos de modelos que contienen, son los del manifiesto, con los digests que registró el build, y luego publica primero los paquetes de plataforma, espera hasta que el registry sirva cada uno y omite lo que ya está publicado. Una versión con guion se publica bajo el dist-tag `next`.
- Conceptual: el paquete del SDK y la firma más allá de la declaración de procedencia que npm genera para una publicación hecha por el CI. El workflow publica tarballs sin firmar con archivos SHA-256.
- Los nombres `sysora`, `@sysora/cli-linux-x64` y `@sysora/cli-linux-arm64` devolvieron 404 del registry el 2026-12-14, antes de la primera publicación ([nombre del proyecto](naming.md)).

## Publicar en npm {#publishing-to-npm}

Cada uno de los tres paquetes tiene una versión publicada, `0.1.0-alpha.1`, que un mantenedor publicó a mano. El camino por el CI no se ha ejecutado. Los pasos de abajo siguen la documentación de npm tal como se leyó el 2026-12-14. npm cambió sus reglas sobre tokens, autenticación de dos factores y staged publishing varias veces en 2025 y 2026, así que compara cada pantalla con la documentación actual. Verifica cada paso que menciona un ajuste de npm.

**Una vez, por el mantenedor**

1. Una cuenta de npm con correo electrónico verificado y autenticación de dos factores. npm pide una llave de seguridad o una passkey. Mantén el modo por defecto, que también pide el segundo factor al publicar, y guarda los códigos de recuperación fuera de línea, porque iniciar sesión con uno de ellos deja la publicación en espera.
2. Una organización de npm llamada `sysora`. Es dueña del scope `@sysora/` y es gratuita para paquetes públicos.
3. La búsqueda de marca que recomienda [Nombre del proyecto](naming.md#trademarks) antes del primer release.
4. Node 24 en la máquina que publica a mano. Su npm es la versión 11.15 o posterior, que es lo que necesitan `npm trust` y el flujo de inicio de sesión. Node 22 trae un npm más antiguo.

**La primera versión se publica a mano.** npm configura un trusted publisher solo para un paquete que ya existe, así que los tres paquetes reciben su primera versión desde la terminal del mantenedor, con el segundo factor. La entrada son los tarballs del release, así que los binarios son los que construyó el CI y para los que calculó checksums.

1. Define `version` en la tabla `[workspace.package]` de `Cargo.toml` y ejecuta `cargo update --workspace`, para que `Cargo.lock` lo siga, y define el `newTag` de la imagen en `deploy/kubernetes/kustomization.yaml` con la misma versión. El workflow de release rechaza un tag que difiera de la versión y compila con `--locked`. Haz el merge en `main` con el CI en verde y sube el tag `v<version>`. El job `npm` se omite mientras la variable de repositorio `NPM_PUBLISH` no sea `true`. El job `image` se ejecuta junto al job `release` y no lo bloquea: cuando la imagen falla, el release de GitHub y sus tarballs existen igualmente, y el job que falló se puede volver a ejecutar solo. Para `0.1.0-alpha.1`, este paso está hecho.
2. Descarga los dos tarballs y sus archivos `.sha256` del release de GitHub a un directorio vacío.
3. Prepara los paquetes desde un checkout del tag `v<version>`, para que `--models` copie el paquete de modelos de esa versión en los dos paquetes de plataforma, como hace el job `npm`. Sin `--models`, no llevan ningún paquete de modelos:

   ```bash
   node packages/npm/scripts/build.js --version <version> --artifacts <downloads> \
     --models models/sysora-trained --out <staged>
   ```

4. Inicia sesión con `npm login` y publica. La procedencia solo existe para las publicaciones hechas por GitHub Actions, así que esta primera versión no tiene ninguna:

   ```bash
   node packages/npm/scripts/publish.js --manifest <staged>/npm-manifest.json --no-provenance
   ```

5. Comprueba el resultado: `npm view sysora@<version>`, instálalo en un directorio vacío y ejecuta `sysora version`, `sysora doctor` y `sysora models list`, que muestra los tres modelos de `sysora-trained` desde `0.1.0-alpha.3`.

Para `0.1.0-alpha.1`, los pasos 2 a 5 están hechos.

**Después, el CI publica las versiones posteriores**

1. En npmjs.com, agrega un trusted publisher en los ajustes de cada uno de los tres paquetes: GitHub Actions, propietario `cspatric`, repositorio `sysora`, archivo de workflow `release.yml`, entorno `npm`. Permite publicar si npm ofrece una opción entre publicar y hacer staging. El nombre del archivo de workflow distingue mayúsculas de minúsculas, y npm hace caducar una configuración que nunca se usó.
2. En los ajustes del repositorio, crea el entorno `npm`, exige al mantenedor como revisor, límitalo a los tags `v*` y define la variable de repositorio `NPM_PUBLISH` como `true`. No guardes un token de npm como secreto. Con un único mantenedor, deja desactivada la opción "Prevent self-review" del entorno, o nadie podrá aprobar el despliegue (**Verify** la opción en los ajustes actuales de GitHub).
3. Para cada versión posterior, sube la versión, haz el merge y crea el tag. Después del job de release, el job `npm` espera la aprobación del entorno, prepara los paquetes a partir de los artefactos del release y los publica con procedencia.
4. Tras la primera publicación hecha por el CI, configura cada paquete para que exija autenticación de dos factores y no permita tokens. El trusted publishing sigue funcionando.

**Límites**

- `publish.js` pasa `--tag` en cada publicación, como exige npm 11 para una preversión. El registry apuntó `latest` a la primera versión de cada uno de los tres paquetes además de `next`, así que `npm install sysora` instala la preversión hasta que exista una versión estable, y una preversión posterior mueve solo `next`. Pide `sysora@next` para obtener la más reciente.
- Mientras npm procesa un paquete nuevo, el registry ya sirve una entrada para su nombre con una versión provisional, `0.0.0-stage`, que se queda en la lista de versiones. Una solicitud por el nombre tiene éxito antes de que exista la versión, así que pide `<name>@<version>`. El primer paquete de `0.1.0-alpha.1` se sirvió unos dos minutos después de la subida.
- Los metadatos del registry de una versión listan la dirección de correo electrónico de la cuenta que la publicó, así que la dirección es pública desde la primera publicación.
- Una solicitud de un tarball que todavía no se sirve puede quedar en caché como un 404 en la CDN durante cinco minutos (`cache-control: public, max-age=300` estaba en la respuesta). Una instalación que falla con un 404 justo después de una publicación funciona cuando se repite unos minutos más tarde.
- npm analiza un paquete nuevo antes de servirlo, lo que puede tardar minutos. `publish.js` espera a cada paquete antes de publicar el siguiente, para que el launcher nunca quede disponible antes que sus binarios. La espera es de 900 segundos por paquete salvo que `--wait` diga otra cosa, para que tres paquetes quepan en el límite de 60 minutos del job. Un paquete que sigue sin servirse después de eso detiene el release, y volver a ejecutar el job omite lo que ya está publicado.
- Un número de versión publicado nunca se reutiliza. Una versión se puede despublicar dentro de las 72 horas si nada depende de ella, y después solo se puede declarar obsoleta.
- Si un job falla después de publicar algunos paquetes, vuelve a ejecutarlo: lo que ya está en el registry se omite.

## Seguridad de la instalación {#installation-safety}

- `npm install` **no** debe descargar modelos pesados ni instalar un servicio privilegiado. Los modelos pequeños son archivos dentro de los paquetes, y ningún script de instalación descarga nada.
- Los pesos incluidos vienen con un manifiesto de hashes. El agente los verifica al cargar un modelo y no carga uno que no pase la comprobación.
- Todo lo que se obtiene con pull (el Reasoner, modelos mayores opcionales o de terceros) se descarga **explícitamente**, desde una **revisión fijada**, con verificación de hash/firma.
- La configuración guiada es un comando que ejecuta el usuario, `sysora init`, y nunca un script de instalación. El [ADR 0019](adr/0019-interactive-setup-in-the-cli.md) lo propone.
- El usuario autoriza una instalación con systemd, que usa un usuario dedicado. La unit de `deploy/systemd/sysora.service` usa `DynamicUser=yes`, un usuario transitorio sin privilegios que crea systemd, y no concede ninguna capacidad.
- Se admite la instalación sin conexión: los modelos pequeños no necesitan nada más que los paquetes, y un modelo obtenido con pull se puede instalar desde una caché. La desinstalación es clara. El agente de la v0.1 no necesita red en absoluto. [Despliegue](deployment.md#uninstalling) lista lo que hay que eliminar.

Implementado en la v0.1: el manifiesto de hashes y la comprobación del digest antes de leer un peso, `sysora models install`, que verifica un paquete en un directorio antes de copiarlo, el presupuesto de memoria, un agente de solo lectura que no abre ningún puerto y ningún script de instalación. Conceptual: modelos obtenidos con pull, revisiones fijadas y verificación de firmas.

## Tamaño de los pesos de los modelos (estimaciones) {#model-weight-sizes-estimates}

Solo los pesos. La RAM real depende de la longitud del contexto y del runtime.

| Modelo | Tamaño aprox. | ¿En la instalación? |
|---|---|---|
| Microagentes Nano (ONNX) | 10–100 KB en INT8, 40–400 KB en FP32, cada uno | Sí |
| Predictor (ONNX) | Unos 1 MB en INT8 o 4 MB en FP32 con ~1M de parámetros | Sí |
| Embed, Verifier (Hub) | Decenas de MB como máximo | Sí, con el Hub |
| Reasoner 1,5B Q4 | ~1 GB | No |
| Reasoner 3B Q4 | ~2 GB | No |
| Reasoner 4B Q4 | ~2–3 GB | No |
| Reasoner 7B Q4 | ~4–5 GB | No |

El Hub se dimensiona por medición, no por estas estimaciones.

Un paquete de la v0.1 guarda los pesos en FP32 en archivos `safetensors`, así que valen las cifras de FP32. INT8 y ONNX son Conceptual.

## SDK e integraciones {#sdk-and-integrations}

Conceptual. Nada de esto existe.

- El SDK de npm permite que las aplicaciones se suscriban a predicciones e incidentes mediante APIs sobre un socket Unix o gRPC. **No replica modelos** en cada proceso.
- Los webhooks, Slack, Teams y el correo electrónico son opcionales y requieren autenticación, reintentos y enmascaramiento.
- La Console muestra evidencias, riesgos, la acción realizada, antes/después y el historial.
