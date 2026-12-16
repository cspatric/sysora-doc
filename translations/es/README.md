# Sysora

**Inteligencia autónoma de infraestructura para servidores Linux.**

> **Estado: una propuesta con una parte construida.** El agente observador por host, versión `0.1.0-alpha.1`, existe y funciona, y su preversión está en GitHub, en `ghcr.io` y en npm. Nada más existe: no hay Hub, ni LLM, ni remediación, ni modelo entrenado, y no se ha publicado nada en crates.io. Toda cifra de rendimiento de este repositorio es una *meta* experimental, no un resultado. Consulta [Qué funciona hoy](#what-works-today) y [docs/roadmap.md](docs/roadmap.md) para saber qué está construido, qué está planificado y en qué orden.

Sysora es una plataforma de código abierto planificada, local-first e independiente de la nube, que convierte servidores Linux en una red de inteligencia distribuida. Pretende observar hosts de forma continua, predecir fallos, diagnosticar causas raíz, proponer y (cuando se autorice explícitamente) ejecutar remediaciones, verificar el resultado y comunicar incidentes — conectando las señales de infraestructura con el código fuente sin modificar nunca la producción de forma arbitraria.

También busca ser un escaparate de ingeniería aplicada: programación de sistemas, ML aplicado, entrenamiento de modelos, pipelines de big data, inferencia local, seguridad e investigación reproducible. Explícitamente, **no** es un wrapper de LLM.

## Qué funciona hoy {#what-works-today}

El agente observador v0.1 es un único binario de Rust, `sysora`. Solo lee el host. Tres comandos escriben, y solo cuando los ejecutas: `sysora init` escribe un archivo de configuración después de que lo confirmes, `sysora agent start` escribe el log del agente que inicia y `sysora models install` copia un paquete de modelos.

- **Recolecta.** 13 recolectores leen procfs, sysfs y cgroup v2, cada 10 segundos por defecto: memoria, vmstat, presión, carga, uptime, CPU, sistemas de archivos, discos, interfaces de red, TCP, límites del kernel, cgroups y el propio proceso del agente. Producen 82 métricas, listadas en [docs/observability.md](docs/observability.md#what-the-v01-agent-collects).
- **Detecta.** Detectores de umbral, previsión, anomalía y cambio, con 47 reglas por defecto, histéresis e incidentes agrupados por dominio. Las reglas están en [docs/configuration.md](docs/configuration.md#default-rules) y se pueden cambiar en el archivo de configuración.
- **Ejecuta modelos pequeños como observadores.** Existen, y se prueban con pesos sintéticos, un formato de paquete de modelos, un cargador que comprueba un digest SHA-256 y un presupuesto de memoria, una inferencia en Rust puro y el observador de modelos. **Todavía no existe ningún modelo entrenado.** Un modelo ausente o manipulado se rechaza y el agente sigue funcionando ([docs/observers.md](docs/observers.md)).
- **Reporta.** Los hallazgos y los incidentes salen como líneas JSON por stdout y, opcionalmente, en un archivo rotativo. Los logs van a stderr. Un archivo de estado y `sysora health` sirven como probe de contenedor.
- **Sabe dónde se ejecuta.** Detecta el proveedor de nube, el orquestador, el runtime de contenedores y la virtualización sin conexión, sin llamar a ningún servicio de metadatos. Un contenedor puede observar su nodo mediante mounts del host.
- **Se configura con un único archivo TOML estricto.** Las claves desconocidas son errores y toda clave tiene un valor por defecto, salvo las pocas que la referencia marca como obligatorias, como el `kind` de un sink y la identidad de una regla personalizada ([docs/configuration.md](docs/configuration.md)). `sysora init` escribe ese archivo con una configuración guiada, para los ajustes que existen hoy ([docs/cli.md](docs/cli.md#init)).
- **Tiene archivos de empaquetado.** Un `Dockerfile`, una unit de systemd reforzada y un DaemonSet de Kubernetes están en el repositorio, con workflows de CI y de release. La preversión `v0.1.0-alpha.1` tiene binarios estáticos para x86_64 y aarch64 y la imagen `ghcr.io/cspatric/sysora:0.1.0-alpha.1`. Los manifiestos no se han ejecutado en un clúster ([docs/deployment.md](docs/deployment.md)).

El agente no ha pasado por un benchmark. Una primera medición rápida en una máquina, sin paquete de modelos y sin carga de trabajo, muestra unos 6 MiB de memoria residente y un 0,03% de un núcleo con el intervalo por defecto. La memoria son 0,9 MiB a 1,3 MiB más que la v0.1 y no alcanza la meta de 0,5 MiB del M0 ([docs/observability.md](docs/observability.md#the-probe-pool)). Las metas para un host de 4 GB bajo una carga real siguen sin medirse.

## Qué todavía no existe {#what-does-not-exist-yet}

Todo esto es Conceptual: el Hub, el transporte gRPC y mTLS, el Reasoner y cualquier LLM, la remediación, el motor de políticas y el ejecutor, la recolección con eBPF y journald, la recarga de configuración con SIGHUP, los pesos de modelos entrenados, los releases firmados, la Console y el SDK, y el Lab. El agente no trata SIGHUP: la señal lo termina de inmediato, así que reinicia el agente para aplicar un cambio de configuración. [docs/roadmap.md](docs/roadmap.md) tiene la checklist de la v0.1 y los hitos posteriores.

## Inicio rápido {#quick-start}

Con Node 20 o superior en Linux, instala la preversión desde npm y comprueba el host:

```console
$ npm install -g sysora@next
$ sysora version
$ sysora doctor
```

Esto es una preversión, y `@next` instala la `0.1.0-alpha.1`. npm no ejecuta ningún script de instalación, así que no se configura nada al instalar el paquete, y `sysora doctor` no hace ninguna llamada de red. Esa versión tiene `sysora doctor`, `snapshot`, `run`, `status`, `health`, `config`, `models list`, `models verify`, `replay`, `trace` y `version`. No tiene `sysora init`, el menú de la primera ejecución, `sysora agent start`, `sysora stop`, `sysora incidents`, `sysora diagnose`, `sysora models install` ni `sysora completions`: están en el repositorio, así que requieren compilar desde el código fuente o una preversión más nueva que la `0.1.0-alpha.1`. Con la `0.1.0-alpha.1` el agente funciona con sus valores por defecto integrados, o con un archivo que escribas a mano ([docs/configuration.md](docs/configuration.md)).

Para usar todos los comandos que tiene hoy el repositorio, compila desde el código fuente. Necesitas Linux y una toolchain de Rust de versión 1.88 o superior. `sysora init` hace unas preguntas sobre el host y escribe un archivo de configuración, y ofrece solo los ajustes que el agente lee hoy. Ejecuta `sysora` solo en una terminal antes de que exista cualquier archivo de configuración, y abre un menú con la misma configuración, una comprobación del host y la lista de comandos.

```console
$ git clone https://github.com/cspatric/sysora
$ cd sysora
$ cargo build --release -p sysora-cli
$ target/release/sysora init
$ target/release/sysora snapshot --match mem
$ target/release/sysora doctor
$ target/release/sysora run
```

- `sysora init` escribe el archivo de configuración: `~/.config/sysora/sysora.toml` para un usuario normal, `/etc/sysora/sysora.toml` para root. Todos los comandos encuentran ese archivo sin `--config`.
- `sysora snapshot` recolecta dos veces, con un segundo de diferencia, e imprime lo que ven los recolectores. `--match` conserva las métricas cuyo nombre empieza por un prefijo.
- `sysora doctor` comprueba la configuración, detecta el entorno, ejecuta cada recolector una vez y revisa el paquete de modelos, el archivo de estado y los sinks. No hace ninguna llamada de red.
- `sysora run` inicia el agente y funciona hasta que pulses Ctrl-C. Los registros van a stdout y los logs a stderr. Un host sano no imprime ningún registro.
- `sysora agent start` inicia el agente en segundo plano y vuelve cuando ha reportado su estado. Se niega, y no inicia nada, cuando el usuario no puede escribir el archivo de estado. `sysora status` muestra lo que reporta el agente, y `sysora stop` lo detiene. La salida del agente va a un archivo de log en el directorio de estado.
- `sysora diagnose` ejecuta una comprobación corta del host sin un agente en ejecución e imprime lo que encontraron los observadores. No escribe nada.

Sin un archivo de configuración, el agente escribe su archivo de estado en `/run/sysora/status.json`. Un usuario normal no puede escribir ahí, así que `run` avisa de que los health probes fallarán y continúa, y `agent start` sale con código 1 y no inicia nada. El archivo que escribe `sysora init` para un usuario normal apunta el archivo de estado a un directorio que el usuario posee. Para hacer lo mismo a mano, indica en un archivo de configuración un archivo en el que pueda escribir:

```toml
[status]
path = "/tmp/sysora-status.json"
```

Después ejecuta `sysora run --config sysora.toml` en una terminal y `sysora status --config sysora.toml` en otra. [docs/cli.md](docs/cli.md) es la referencia de comandos.

**Binario de la preversión.** El [release](https://github.com/cspatric/sysora/releases/tag/v0.1.0-alpha.1) tiene un binario estático para x86_64 y otro para aarch64. Descarga el tarball y su archivo `.sha256`, compruébalo con `sha256sum --check`, descomprímelo y ejecuta `./sysora doctor` en ese directorio. [docs/deployment.md](docs/deployment.md#bare-metal-or-vm-with-systemd) cubre la instalación con systemd.

**npm.** `npm install -g sysora@next` instala un launcher en Node y el binario estático para la CPU del host, x86_64 o aarch64, y necesita Node 20 o superior. Usa `@next` mientras toda versión sea una preversión. No ejecuta ningún script de instalación, así que la instalación no configura nada. El launcher queda residente junto al binario, así que ejecuta el binario nativo como servicio ([docs/distribution.md](docs/distribution.md#binaries-and-npm)).

**Docker.** `docker pull ghcr.io/cspatric/sysora:0.1.0-alpha.1` descarga la imagen de la preversión, y `make docker` construye `ghcr.io/cspatric/sysora:dev`. [docs/deployment.md](docs/deployment.md#containers-with-docker) muestra cómo ejecutarla en solo lectura y cómo observar el host desde un contenedor.

**Kubernetes.** `deploy/kubernetes/` contiene un DaemonSet que observa cada nodo, con un kustomization que apunta a la imagen de la preversión. Ejecuta `kubectl apply -k deploy/kubernetes`. Lee antes [los compromisos de seguridad de los mounts del host](docs/deployment.md#security-trade-offs-of-host-mounts).

**systemd.** `deploy/systemd/sysora.service` ejecuta `sysora run` con hardening. [docs/deployment.md](docs/deployment.md#bare-metal-or-vm-with-systemd) lista los pasos de instalación.

## Principios centrales {#core-principles}

- **Rust en el runtime.** Daemon, CLI, recolección, procesamiento, gateway, orquestación y seguridad son Rust. Python se usa solo para preparar datos, entrenar, evaluar y exportar modelos. El SDK de npm puede contener una capa mínima de JS/TS.
- **Autocontenido.** No hace falta Grafana, Prometheus, OpenTelemetry Collector, Loki, Kafka ni ningún servicio en la nube. Sysora recolecta, almacena, detecta y muestra incidentes por sí mismo ([ADR 0003](docs/adr/0003-self-contained-observability-stack.md)).
- **OpenTelemetry es opcional.** Instalar Sysora debe aportar valor sin instrumentar aplicaciones.
- **Ningún LLM obligatorio por host.** Un único modelo central compartido (por ejemplo, un modelo cuantizado de ~4B), un endpoint propio o una API externa opcional. Sysora también funciona sin ningún LLM.
- **Modelos pequeños incluidos.** La instalación trae todos los modelos pequeños y funciona sin conexión desde el primer arranque. La única configuración relacionada con modelos es conectar el modelo grande opcional ([ADR 0006](docs/adr/0006-ship-small-models-with-the-install.md)). Todavía no existe ningún modelo entrenado, así que la instalación lleva un directorio de modelos vacío.
- **Agente local ligero**, incluso en hosts Ubuntu con 4 GB de RAM. Las aplicaciones nunca dependen del agente para funcionar. Las metas de consumo solo se han validado, por ahora, con una primera medición rápida ([docs/observability.md](docs/observability.md#first-measurement)).
- **Los modelos son observadores.** Un modelo implementa el mismo trait `Observer` que los detectores estadísticos y se ejecuta en el mismo pipeline, de modo que un modelo que falla no puede tumbar al agente ([ADR 0007](docs/adr/0007-models-and-detectors-as-observers.md)).
- **Sin envío de datos al exterior por defecto.** El agente v0.1 no hace ninguna llamada de red.
- **Autonomía progresiva.** Acciones tipadas, mínimo privilegio, auditoría y aprobación humana para las acciones de alto riesgo. El nivel por defecto es solo observar, y la v0.1 no tiene ninguna acción que aprobar.

## Arquitectura de un vistazo {#architecture-at-a-glance}

```mermaid
flowchart TD
  A[Linux / applications / containers] --> B[Sysora Agent - Rust]
  B --> C[Normalization, aggregation, ring buffer]
  C --> D[Micro-agents: ML and statistics]
  D --> E[Structured incident]
  E --> F[Sysora Hub: gateway and correlation]
  F --> G[Investigation orchestrator]
  G --> H[Central local LLM or optional API]
  H --> I[Typed action plan]
  I --> J[Independent policy engine]
  J --> K[Restricted executor or code sandbox]
  K --> L[Verification, audit, notification]
  L --> M[Dataset of validated experiences]
```

El agente v0.1 implementa la parte que va del host al incidente estructurado, y escribe el incidente como un registro. El Hub y todo lo que viene después son Conceptual. Los detalles están en [docs/architecture.md](docs/architecture.md), y la ronda que ejecuta el agente en [La ronda del agente](docs/architecture.md#the-agent-round).

## Línea de comandos {#command-line}

Estos comandos existen. [docs/cli.md](docs/cli.md) tiene las opciones, la salida y los códigos de salida.

| Comando | Qué hace |
|---|---|
| `sysora init` | Crea un archivo de configuración con una configuración guiada |
| `sysora` | Sin argumento, en una terminal, antes de que exista cualquier archivo de configuración: un menú para configurar, comprobar el host o listar los comandos. En otro caso imprime la ayuda |
| `sysora agent start` | Inicia el agente en segundo plano y espera hasta que reporte |
| `sysora agent stop`, `sysora stop` | Pide al agente que se detenga y espera hasta que lo haga |
| `sysora run` | Ejecuta el agente hasta SIGINT o SIGTERM |
| `sysora snapshot` | Recolecta dos veces e imprime lo que ven los recolectores |
| `sysora status` | Imprime el archivo de estado de un agente en ejecución |
| `sysora incidents` | Lista los incidentes que abrió el agente, o muestra uno en detalle |
| `sysora diagnose` | Ejecuta una comprobación corta de este host e imprime lo que encuentran los observadores |
| `sysora health` | Probe para contenedores y Kubernetes |
| `sysora doctor` | Comprueba la configuración, el host y el paquete de modelos |
| `sysora config check`, `sysora config show` | Valida la configuración, o imprime la configuración efectiva |
| `sysora models list`, `sysora models verify` | Lista los modelos del paquete, o verifica sus digests |
| `sysora models install` | Verifica un paquete en un directorio y lo copia al directorio de modelos |
| `sysora replay` | Ejecuta de nuevo el análisis sobre un trace grabado |
| `sysora trace` | Resume un trace grabado |
| `sysora completions` | Imprime el script de autocompletado de bash, elvish, fish, PowerShell o zsh |
| `sysora version` | Imprime la versión y el destino de compilación |

`sysora agent start`, `sysora stop`, `sysora status` y `sysora health` encuentran el agente a través del archivo de estado, así que necesitan `[status] enabled = true`, que es el valor por defecto. `sysora init`, el menú, `sysora agent start`, `sysora stop`, `sysora incidents`, `sysora diagnose`, `sysora models install` y `sysora completions` no están en los binarios de la `0.1.0-alpha.1`.

### CLI planificada (conceptual — todavía no existe) {#planned-cli-conceptual--does-not-exist-yet}

```bash
sysora models pull reasoner-4b
sysora hub start
sysora predict
```

- `sysora models pull reasoner-4b` no existe porque el proyecto todavía no tiene un registro de modelos ni una pila de descarga. `sysora models install` copia un paquete que ya tienes.
- `sysora hub start` no existe porque no hay Hub.
- `sysora predict` no existe porque una previsión necesita un historial del host, y un comando que inicia un proceso nuevo no tiene ninguno. El detector de previsión se ejecuta dentro del agente, que conserva ese historial.

## Mapa de crates {#crate-map}

| Crate | Ruta | Función |
|---|---|---|
| `sysora-telemetry` | [crates/telemetry](crates/telemetry/README.md) | Muestras, métricas, etiquetas, claves de serie y timestamps |
| `sysora-event-engine` | [crates/event-engine](crates/event-engine/README.md) | El almacén acotado de series, ventanas y tendencias |
| `sysora-host` | [crates/host](crates/host/README.md) | `HostPaths`, para que un contenedor pueda observar su nodo |
| `sysora-cloud` | [crates/cloud](crates/cloud/README.md) | Detección sin conexión de proveedor, orquestador, runtime de contenedores y virtualización |
| `sysora-collectors` | [crates/collectors](crates/collectors/README.md) | Los 13 recolectores y el catálogo de métricas |
| `sysora-models` | [crates/models](crates/models/README.md) | El formato del paquete de modelos, las comprobaciones de integridad, el presupuesto de memoria y la inferencia |
| `sysora-observers` | [crates/observers](crates/observers/README.md) | El trait `Observer`, el pipeline, los detectores, el observador de modelos, los incidentes y las reglas por defecto |
| `sysora-agent` | [crates/agent](crates/agent/README.md) | El bucle, la configuración, los sinks y el archivo de estado |
| `sysora-prompt` | [crates/prompt](crates/prompt/README.md) | Prompts de terminal, un spinner y una pantalla virtual para pruebas |
| `sysora-cli` | [crates/cli](crates/cli/README.md) | El binario `sysora` |
| `sysora-ml` | [ml](ml/README.md) | Herramientas de Python que construyen y verifican paquetes de modelos, evalúan detectores sobre ejecuciones grabadas y entrenan modelos pequeños. No se distribuye ningún modelo entrenado |

`deploy/` contiene la unit de systemd, las configuraciones de ejemplo y los manifiestos de Kubernetes. `packages/npm/` contiene el launcher de npm y los scripts que preparan y publican los paquetes de npm ([packages/npm](packages/npm/README.md)).

## Documentación {#documentation}

| Documento | Contenido |
|---|---|
| [docs/vision.md](docs/vision.md) | Objetivos, no objetivos, principios y la pregunta central de investigación |
| [docs/architecture.md](docs/architecture.md) | Componentes, qué existe hoy, la ronda del agente, Hub, escalado y comportamiento ante fallos |
| [docs/observability.md](docs/observability.md) | Fuentes de datos, el catálogo de métricas del agente v0.1, el pipeline de eventos y la observabilidad adaptativa |
| [docs/observers.md](docs/observers.md) | Cómo encajan detectores y modelos en el agente, incidentes, registros y el formato del paquete de modelos |
| [docs/models.md](docs/models.md) | Micro-agentes, niveles de modelos, el presupuesto de 100 MB por host, entrenamiento y publicación |
| [docs/third-party-models.md](docs/third-party-models.md) | Revisión de licencias de modelos candidatos de terceros, revisiones fijadas y patrones de uso |
| [docs/configuration.md](docs/configuration.md) | Cada clave de `sysora.toml`, las reglas por defecto y las reglas personalizadas |
| [docs/recording.md](docs/recording.md) | El grabador, el formato del trace y `sysora replay` |
| [docs/evaluation.md](docs/evaluation.md) | Cómo puntuar un detector sobre una ejecución grabada, con el baseline B1 |
| [docs/cli.md](docs/cli.md) | Los comandos `sysora`, su salida y sus códigos de salida |
| [docs/deployment.md](docs/deployment.md) | systemd, Docker y Kubernetes, probes, dimensionamiento y compromisos de los mounts del host |
| [docs/security.md](docs/security.md) | Niveles de autonomía, seguridad de la remediación, modelo de amenazas y privacidad |
| [docs/distribution.md](docs/distribution.md) | Canales de release, empaquetado, propuesta de licencia y seguridad de la instalación |
| [docs/roadmap.md](docs/roadmap.md) | Dos vías de hitos con experimentos, criterios de aceptación y presupuestos, y la checklist de la v0.1 |
| [docs/gap-analysis.md](docs/gap-analysis.md) | Qué tiene y qué le falta a la v0.1 frente a la dirección de autonomía y runtime de agentes, y una auditoría de corrección de las métricas |
| [docs/autonomy.md](docs/autonomy.md) | Percepción, entidades y el grafo de conocimiento, agentes del host y percepción activa |
| [docs/budgets.md](docs/budgets.md) | El envolvente de recursos, las clases de coste de las fuentes y el gobernador |
| [docs/agent-runtime.md](docs/agent-runtime.md) | Proveedores de modelos, el harness, las herramientas, el Coder, MCP y el entrenamiento con trayectorias |
| [docs/modules.md](docs/modules.md) | El mapa de crates, las capas y las reglas de dependencia que mantienen pequeño el agente del host |
| [docs/threat-model.md](docs/threat-model.md) | Activos, adversarios, amenazas, requisitos de seguridad y pruebas de seguridad |
| [docs/research-plan.md](docs/research-plan.md) | El benchmark, los baselines y los experimentos, con datasets y modelos de referencia |
| [docs/related-work.md](docs/related-work.md) | Qué hacen proyectos comparables y qué tiene que demostrar Sysora |
| [docs/naming.md](docs/naming.md) | Disponibilidad del nombre Sysora en registries, en GitHub y en dominios |
| [docs/adr/](docs/adr/README.md) | Architecture Decision Records |
| [SECURITY.md](SECURITY.md) | Cómo reportar una vulnerabilidad |
| [CHANGELOG.md](CHANGELOG.md) | Qué ha cambiado |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Convenciones de desarrollo, commits y documentación |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Cómo esperamos que se comporte la gente en el proyecto, y cómo reportar un problema |

La especificación original (en portugués) de la que derivan estos documentos se conserva en [Sysora.md](Sysora.md).

## Puntos abiertos {#open-items}

- El nombre **Sysora** se buscó en registries, en GitHub y en dominios el 2026-12-11 ([naming](docs/naming.md)). Los nombres de los registries están libres, el nombre de cuenta de GitHub y los dominios comunes están ocupados, otros productos usan el nombre, y no se ha hecho ninguna búsqueda de marca.
- El código y la documentación del propio Sysora tienen licencia Apache-2.0 ([LICENSE](LICENSE), [ADR 0005](docs/adr/0005-single-monorepo-under-apache-2-0.md)). Las licencias de dependencias, modelos y datasets **todavía no** se han revisado y deben revisarse antes de un release. `deny.toml` comprueba en el CI las licencias de las dependencias de Rust.
- Los modelos candidatos y los datasets externos deben tener sus licencias y revisiones actuales verificadas antes de usarse. Una primera comprobación de metadatos está en [modelos de terceros](docs/third-party-models.md#additions-of-2026-12-11) y en el [plan de investigación](docs/research-plan.md#datasets-and-reference-models).
