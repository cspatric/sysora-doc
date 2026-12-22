# Contribuir {#contributing}

Sysora es una propuesta con una parte construida: el agente observador v0.1. El código es un workspace de Rust, y se agradecen las contribuciones al código, a la documentación y a los [ADRs](docs/adr/README.md). [docs/roadmap.md](docs/roadmap.md) dice qué está construido y qué está planificado.

## Idioma {#language}

Toda la documentación, los mensajes de commit y los issues se escriben en **inglés**. El código no tiene comentarios; consulta [Desarrollo](#development). La especificación original, [Sysora.md](Sysora.md), está en portugués y se conserva como material de origen.

## Desarrollo {#development}

### Toolchain {#toolchain}

- **Rust.** `rust-toolchain.toml` selecciona el canal estable con `rustfmt` y `clippy`. El workspace usa la edición 2024, y la versión mínima admitida de Rust es la 1.88, que el CI comprueba con `cargo check`.
- **Python.** Solo `ml/` lo usa, con Python 3.11 o superior y [uv](https://docs.astral.sh/uv/). Consulta [ml/README.md](ml/README.md#development) para sus pruebas, `ruff` y `mypy`.
- **Herramientas opcionales.** `make deny` necesita `cargo-deny`, y `make docker` necesita Docker.

### Objetivos de make {#make-targets}

`make help` imprime esta lista.

| Objetivo | Qué ejecuta |
|---|---|
| `make build` | `cargo build --workspace --locked` |
| `make release` | Un build optimizado del binario `sysora` |
| `make test` | Todas las pruebas y doctests del workspace |
| `make fmt` | `cargo fmt --all` |
| `make fmt-check` | Falla cuando el código no está formateado |
| `make lint` | `fmt-check`, luego `cargo clippy` con los avisos tratados como errores |
| `make doc` | `cargo doc` con los avisos de rustdoc tratados como errores |
| `make deny` | `cargo deny check`: licencias, avisos de seguridad, prohibiciones y fuentes |
| `make run`, `make snapshot` | `sysora run` y `sysora snapshot` a través de cargo |
| `make footprint` | Compila el binario de release y mide su CPU y su memoria con `scripts/footprint.sh`; consulta [Observabilidad](docs/observability.md#first-measurement) |
| `make cross-check` | Compila el binario de release y compara sus métricas con `free`, `df`, `vmstat`, `ss` y `/proc`, y con `iostat` cuando está instalado, en este host, con `scripts/cross-check.sh`; consulta [Observabilidad](docs/observability.md#cross-checking-the-values) |
| `make docker` | Construye la imagen de contenedor como `ghcr.io/cspatric/sysora:dev` |
| `make clean` | `cargo clean` |

Ejecuta `make lint` y `make test` antes de abrir un pull request. El CI ejecuta las mismas comprobaciones, más `make doc`, `make deny`, la versión mínima de Rust, las comprobaciones de Python de `ml/` y las pruebas de `packages/npm`, en `.github/workflows/ci.yml`. Un segundo workflow, `.github/workflows/nightly.yml`, ejecuta la [prueba de robustez](#the-robustness-test) con muchas más semillas todos los días.

### La prueba de robustez {#the-robustness-test}

`crates/collectors/tests/robustness.rs` daña los archivos que leen los recolectores y comprueba que nada se rompa. Para cada semilla, escribe un host falso en un directorio temporal y ejecuta los recolectores durante tres rondas. Antes de cada ronda aplica de una a seis mutaciones a archivos elegidos al azar: trunca un archivo, sobrescribe hasta ocho bytes, reemplaza una palabra por un valor hostil como `NaN`, `-1` o `18446744073709551616`, repite o elimina una línea, vacía el archivo o agrega hasta 63 bytes aleatorios. La prueba falla cuando un recolector entra en pánico, y cuando una muestra no es finita, es negativa, es un porcentaje superior a 100 o no lleva la hora de su ronda. Los porcentajes de las métricas `kernel.`, `cgroup.` y `agent.` pueden superar 100 y están exentos. Una segunda prueba del archivo reemplaza todos los archivos del host falso por bytes aleatorios, una sola vez.

Esto es una prueba de mutación aleatoria de los parsers. No es fuzzing guiado por cobertura: un generador con semilla elige el daño, nada mide a qué código llega el daño, no se conserva ningún corpus, y solo se mutan los archivos de ese host falso. Los fuzz targets guiados por cobertura para los parsers siguen pendientes. La [hoja de ruta](docs/roadmap.md#m0-honest-data-and-a-versioned-record) lista como no hecha la hora nocturna de fuzzing guiado por cobertura, y el [análisis de brechas](docs/gap-analysis.md#testing-and-evaluation) lista la brecha como TE-1. Esta prueba ocupa su lugar hasta que existan, y la ejecución nocturna no los reemplaza.

`make test` ejecuta la prueba con 400 semillas, desde la semilla 0. `SYSORA_ROBUSTNESS_SEEDS` fija la cantidad y `SYSORA_ROBUSTNESS_FIRST_SEED` fija la primera semilla. Un valor que no sea un entero sin signo se ignora, y entonces la prueba usa su valor por defecto sin avisar.

### La ejecución nocturna {#the-nightly-run}

`.github/workflows/nightly.yml` ejecuta la prueba de robustez en modo release con 150.000 semillas todos los días, y bajo demanda desde la pestaña Actions, con una cantidad de semillas y una primera semilla que eliges. Nunca se ejecuta en un pull request, solo puede leer el repositorio (`contents: read`), no conserva credenciales después del checkout y no usa secretos. El paso que lee los dos números acepta solo un entero de 1 a 999999999 para la cantidad y de 0 a 9999999999999999 para la primera semilla, de modo que un error de tipeo sea un error y no una ejecución silenciosa con los valores por defecto.

Si no indicas una primera semilla, la ejecución nocturna empieza en el número de días transcurridos desde 1970-01-01 multiplicado por la cantidad de semillas. Así, cada noche toma un rango nuevo de semillas, y dos noches solo se solapan si la cantidad cambia entre ellas. Eso explora daños nuevos de una noche a otra, con los mismos tipos de mutación. Sigue siendo mutación aleatoria con semilla, y no es el fuzzing guiado por cobertura que pide la hoja de ruta.

La cantidad por defecto está dimensionada para tardar unos 30 minutos en un runner de 2 núcleos. Es una estimación y no una medición de un runner. En modo release en una máquina de desarrollo, 150.000 semillas tardaron 661 segundos, y se supone que el runner es 2,5 veces más lento, lo que da unos 28 minutos. Más de cuatro quintos de ese tiempo fueron tiempo de sistema, así que el disco y el sistema de archivos del runner importarán. La primera ejecución en GitHub, el 2026-12-16, pasó en 47,5 minutos frente al límite de 60 minutos del job, lo que está muy por encima de la estimación. El build y la prueba son un solo paso del job, así que no se conoce el tiempo del build por sí solo, y si las ejecuciones posteriores son más rápidas es Verify. Mira el tiempo de las próximas ejecuciones antes de subir la cantidad de semillas.

### Reproducir una semilla que falla {#reproducing-a-failing-seed}

Un fallo indica la semilla y la ronda: `a collector panicked: seed 1234, round 1` para un pánico, y `seed 1234, round 1: <metric> <labels> = <value>` para un valor imposible. La semilla fija el daño. El generador parte de la semilla multiplicada por 31 más la ronda, con aritmética modular, y el host falso lo escribe el mismo código, de modo que el mismo código se encuentra con los mismos archivos. Una prueba comprueba que una semilla produce el mismo daño cada vez, incluidas las semillas grandes.

La prueba se detiene en el primer fallo de su rango, así que la semilla que indica es la más baja que falla en ese rango. Ejecuta esa semilla sola:

```console
$ SYSORA_ROBUSTNESS_FIRST_SEED=1234 SYSORA_ROBUSTNESS_SEEDS=1 cargo test --release --locked -p sysora-collectors --test robustness
```

Usa el modo release, como hace la ejecución nocturna. Un build de debug comprueba el desbordamiento aritmético, así que un fallo puede diferir entre los dos perfiles. Tras una corrección, agrega una prueba de regresión con un `FakeHost` que contenga el archivo dañado, y ejecuta de nuevo el rango completo, porque la siguiente semilla que falla solo aparece cuando pasa la primera.

### Reglas que hacen cumplir las herramientas {#rules-that-the-tooling-enforces}

- **Ningún código unsafe.** El workspace define `unsafe_code = "forbid"`.
- **Ningún `unwrap`, `expect` ni `panic!` fuera de las pruebas.** Clippy avisa sobre `unwrap_used`, `expect_used`, `panic`, `todo`, `unimplemented` y `dbg_macro`, y `make lint` convierte los avisos en errores. `clippy.toml` los permite en las pruebas. Devuelve un error tipado en su lugar.
- **Sin impresión.** `print_stdout` y `print_stderr` generan avisos. La línea de comandos escribe a través de los handles que recibe, y el agente escribe logs con `tracing`.
- **Clippy `all` y `pedantic`** están activados, con algunos lints pedantic desactivados en el `Cargo.toml` del workspace. Los tipos públicos implementan `Debug`, porque `missing_debug_implementations` avisa.
- **El formato** sigue `rustfmt.toml`: un ancho máximo de 100 columnas. `.editorconfig` define el resto.
- **La documentación se genera sin avisos.** `make doc` falla ante un enlace roto en un comentario de documentación o en un README.
- **Doctests de los README.** El `lib.rs` de cada crate empieza con `#![doc = include_str!("../README.md")]`, así que cada bloque `rust` del README de un crate se compila y se ejecuta con `make test`. Un ejemplo de un README tiene que funcionar. Marca un bloque como `rust,ignore` solo cuando no pueda ejecutarse.
- **Las dependencias** las comprueba `cargo-deny` contra las licencias y las fuentes de `deny.toml`. Agrega una dependencia solo cuando se gane su lugar, y deja constancia del motivo en el mensaje del commit.

### Reglas que hace cumplir la revisión {#rules-that-review-enforces}

Ningún lint comprueba estas reglas, así que lo hará un revisor.

- **Ningún comentario en el código.** Los nombres y los tipos dicen qué hace el código. Una razón va en el mensaje del commit, en el README del crate o en un ADR. Lo mismo vale para el código de Python, donde `ruff` también señala el código comentado.
- **Estructura con calidad de biblioteca.** Cada crate tiene un README que lo explica, con un ejemplo que se ejecuta. Los elementos públicos son pequeños y tipados. Los errores son enums con `thiserror`.
- **Las pruebas construyen árboles de directorios falsos** con `HostPaths::under`, como hace `FakeHost` en `crates/collectors/src/testing.rs`, para que den el mismo resultado en cualquier host. No hagas que una prueba dependa del `/proc` de la propia máquina.
- **La configuración es estricta.** Una clave nueva tiene un valor por defecto, una regla de validación cuando puede ser incorrecta y una entrada en [docs/configuration.md](docs/configuration.md). Las claves desconocidas siguen siendo errores ([ADR 0009](docs/adr/0009-toml-configuration.md)).
- **El agente solo lee.** Un cambio que escriba fuera del archivo de estado, los sinks y los logs, o que abra una conexión de red o un socket hacia otro proceso, necesita antes un ADR ([ADR 0008](docs/adr/0008-cloud-native-agent-contract.md), [ADR 0017](docs/adr/0017-container-names-from-the-runtime-socket.md)).

### Agregar un recolector {#adding-a-collector}

Un recolector lee archivos del kernel y devuelve muestras. Los 13 existentes están en `crates/collectors/src`, y `load.rs` es el ejemplo más pequeño.

1. **Declara las métricas** en la lista `define_metrics!` de `crates/collectors/src/metric.rs`: una constante, un nombre, un tipo y una unidad. Las pruebas de ese archivo exigen nombres únicos en snake case minúscula separado por puntos, una unidad que coincida con el sufijo (`_bytes`, `_percent`, `_seconds`, `_per_second`, `_bytes_per_second`), y `_total` solo en contadores.
2. **Escribe el recolector** en un archivo nuevo. Implementa `Collector`: `name` devuelve el nombre del recolector, y `collect` construye las muestras de una ronda. Lee cada archivo a través de `context.paths` (`proc_path`, `sys_path`), nunca con una ruta absoluta, para que un contenedor y una prueba puedan redirigirlo. Usa `SampleBuffer` para construir las muestras con el timestamp de la ronda, y `RateTracker` para convertir un contador en una tasa. Una tasa no tiene valor en la primera ronda. Un archivo ausente se convierte en un `CollectError`, y un recolector que nunca ha funcionado se reporta entonces como `unavailable` y no como un fallo.
3. **Regístralo** en `crates/collectors/src/settings.rs`: agrega una variante de `CollectorKind`, ponla en `ALL` (cuya longitud cambia) y en `as_str`, y agrégala al `match` de `CollectorsSettings::collector`. Las pruebas de ahí verifican el número de recolectores, así que actualízalas. Agrega el `mod` y el `pub use` a `lib.rs`. Si necesita límites, agrega un struct de configuración con `#[serde(default, deny_unknown_fields)]` como campo de `CollectorsSettings`, que la configuración del agente incorpora.
4. **Pruébalo** con un `FakeHost` que contenga los archivos, cubriendo una lectura normal, un archivo ausente y uno mal formado. Amplía `crates/collectors/tests/full_host.rs` cuando el recolector forme parte de un host completo.
5. **Documéntalo:** la tabla de recolectores en `crates/collectors/README.md`, la tabla de fuentes y las claves en [docs/configuration.md](docs/configuration.md#collectors), la tabla de métricas en [docs/observability.md](docs/observability.md#what-the-v01-agent-collects) y una entrada en [CHANGELOG.md](CHANGELOG.md).

### Agregar una regla por defecto {#adding-a-default-rule}

Las reglas por defecto son funciones de Rust en `crates/observers/src/defaults.rs`, agrupadas por dominio: `memory_rules`, `cpu_rules`, `storage_rules`, `network_rules`, `kernel_rules`, `container_rules` y `agent_rules` para las reglas de umbral, y luego `default_forecast_rules` y `default_anomaly_rules`.

1. **Agrega la regla** con el builder que usan las reglas vecinas: un id de la forma `<domain>.<name>`, una descripción de una línea, la métrica, el dominio y los límites con `.warn()` y `.crit()`. Agrega `.labeled(key, value)` para seleccionar una serie, `.on_delta()` para un contador, y `.sustain(raise, clear)` cuando 3 y 3 rondas no sirvan.
2. **Vigila una métrica que exista.** `crates/agent/tests/catalog.rs` falla cuando una regla por defecto vigila una métrica que no produce ningún recolector ni ningún indicador vital del agente (`every_default_rule_watches_a_metric_the_agent_produces`). El mismo archivo comprueba que los nombres de las métricas de los recolectores y del agente nunca colisionan, y que la configuración por defecto construye un pipeline. Una regla para una métrica que todavía no existe necesita primero su recolector.
3. **Mantén válido el conjunto de reglas.** Las pruebas de `defaults.rs` exigen que cada regla sea válida, que los ids sean únicos entre los conjuntos de umbral, previsión y anomalía, y que cada ventana de previsión quepa en la capacidad por defecto de las series.
4. **Documéntala** a mano en las tablas de reglas por defecto de [docs/configuration.md](docs/configuration.md#default-rules), y actualiza el conteo de reglas donde aparece: `README.md`, `docs/architecture.md`, `docs/roadmap.md` y `docs/configuration.md`.

Un tipo nuevo de detector, en lugar de una regla nueva, es un `Observer`. [docs/observers.md](docs/observers.md#adding-a-detector) muestra cómo.

### Publicación de versiones {#releasing}

Un release es un pull request de versión, un tag y una ejecución de un workflow. Los pasos, las comprobaciones después de cada uno y lo que no se puede deshacer están en [docs/releasing.md](docs/releasing.md). Enviar un tag que empieza con `v` inicia el workflow `release`, y una versión publicada en npm nunca se puede reutilizar, así que crea el tag solo desde un `main` cuyo CI esté en verde.

## Mensajes de commit {#commit-messages}

Este proyecto usa [Conventional Commits](https://www.conventionalcommits.org/).

```text
<type>(<optional scope>): <short summary in the imperative mood>

<optional body explaining what and why, wrapped at ~72 columns>
```

- Resumen: modo imperativo, minúsculas después del tipo, sin punto final, idealmente ≤ 72 caracteres.
- Un cambio lógico por commit.

| Tipo | Úsalo para |
|---|---|
| `docs` | Solo documentación |
| `feat` | Una funcionalidad nueva |
| `fix` | La corrección de un bug |
| `refactor` | Un cambio de código que ni corrige un bug ni agrega una funcionalidad |
| `perf` | Una mejora de rendimiento |
| `test` | Agregar o corregir pruebas |
| `build` | Sistema de build o dependencias |
| `ci` | Configuración del CI |
| `chore` | Mantenimiento que no encaja en otro lugar |

Ejemplos:

```text
docs(architecture): clarify Hub failure behavior
feat(agent): add cgroups v2 memory collector
docs(adr): propose collection strategy
```

## Convenciones de documentación {#documentation-conventions}

- Informa el estado con honestidad. Todo lo que no está implementado se describe como una propuesta y se marca como Conceptual.
- Presenta las cifras como **metas**, nunca como resultados, hasta que las mida un benchmark real.
- Marca como *verify* los hechos externos que necesitan verificación (licencias, disponibilidad de nombres, revisiones de modelos).
- No describas un modelo derivado como preentrenado desde cero.
- Registra las decisiones importantes como ADRs en lugar de editar el historial.
- Cada comando, flag, clave y valor por defecto de la documentación sale del código. Los bloques de configuración y de comandos no llevan comentarios. Explícalo en el texto.
- Un bloque TOML que se presenta como funcional tiene que poder parsearse y pasar `sysora config check`. Marca con `toml conceptual` un bloque que muestra un diseño que no existe.
- Mantén al día el changelog de [CHANGELOG.md](CHANGELOG.md): un ítem en Unreleased por cada capacidad que agregues.

## Registros de decisiones de arquitectura {#architecture-decision-records}

Copia [docs/adr/template.md](docs/adr/template.md), numéralo de forma secuencial y agrégalo al índice de ADRs. No edites un ADR aceptado para cambiar su decisión; sustitúyelo por uno nuevo.

## Conducta {#conduct}

Todas las personas que participan siguen el [código de conducta](CODE_OF_CONDUCT.md).

## Licencia {#license}

Sysora tiene licencia [Apache-2.0](LICENSE). Salvo que indiques lo contrario, cualquier contribución que envíes se licencia bajo los mismos términos (sección 5 de la licencia). Registra la licencia de cualquier modelo, dataset o dependencia de terceros que agregues; para los modelos consulta [docs/third-party-models.md](docs/third-party-models.md).

## Seguridad {#safety}

No agregues código ni documentación que normalice acciones privilegiadas, la publicación de paquetes o el envío de datos al exterior sin autorización explícita. La inyección de fallos pertenece solo al laboratorio aislado, nunca a producción. Para reportar una vulnerabilidad, sigue [SECURITY.md](SECURITY.md) y no abras un issue público.
