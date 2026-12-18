# Registros de decisión de arquitectura {#architecture-decision-records}

Un ADR documenta una decisión significativa: el contexto, la elección y sus consecuencias. Los ADRs son la forma en que Sysora registra hipótesis, limitaciones y decisiones en lugar de dejarlas implícitas.

## Convenciones {#conventions}

- Nombre del archivo: `NNNN-short-title.md`, numerado de forma secuencial y nunca renumerado.
- Usa [template.md](template.md).
- El **Estado** es uno de estos: `Proposed`, `Accepted`, `Rejected`, `Deprecated`, `Superseded by NNNN`.
- No edites un ADR aceptado para cambiar su decisión. Escribe un nuevo ADR que lo sustituya.
- Prefiere la evidencia medida (benchmarks, pruebas) a la opinión cuando haya evidencia disponible.

## Índice {#index}

| ADR | Título | Estado |
|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Registrar las decisiones de arquitectura | Aceptado |
| [0002](0002-rust-as-primary-runtime-language.md) | Rust para el runtime, Python para la IA y los modelos | Aceptado |
| [0003](0003-self-contained-observability-stack.md) | Stack de observabilidad autocontenido (sin Grafana, sin OpenTelemetry obligatorio) | Aceptado |
| [0004](0004-host-model-memory-budget.md) | Presupuesto de memoria de 100 MB para los modelos en el host | Aceptado |
| [0005](0005-single-monorepo-under-apache-2-0.md) | Un monorepo, con licencia Apache-2.0 | Aceptado |
| [0006](0006-ship-small-models-with-the-install.md) | Entregar los modelos pequeños con la instalación; conectar solo el Reasoner | Aceptado |
| [0007](0007-models-and-detectors-as-observers.md) | Los modelos y los detectores estadísticos son observadores | Aceptado |
| [0008](0008-cloud-native-agent-contract.md) | Contrato del agente nativo de la nube: stdout, archivo de estado, detección sin conexión, rutas del host | Aceptado |
| [0009](0009-toml-configuration.md) | Configuración en TOML con claves estrictas y valores por defecto por clave | Aceptado |
| [0010](0010-principles-for-autonomous-operation.md) | Principios para la operación autónoma | Aceptado |
| [0011](0011-explicit-data-quality-and-capability-registry.md) | Calidad de datos explícita y el registro de capacidades | Aceptado |
| [0012](0012-agents-separate-from-sensing.md) | Los agentes están separados de la sensorización y de la evaluación | Propuesto |
| [0013](0013-host-and-intelligence-planes.md) | Plano del host, plano de inteligencia y plano de ejecución | Propuesto |
| [0014](0014-reasoning-separate-from-execution.md) | El razonamiento está separado de la ejecución, con un motor de políticas independiente | Propuesto |
| [0015](0015-model-providers-data-classes-and-egress.md) | Proveedores de modelos, clases de datos y control de egress | Propuesto |
| [0016](0016-traces-as-the-input-of-the-analysis.md) | Traces como entrada del análisis | Aceptado |
| [0017](0017-container-names-from-the-runtime-socket.md) | Nombres de contenedores a partir del socket del runtime, desactivado por defecto (una excepción al punto 5 del ADR 0008) | Propuesto |
| [0018](0018-operator-authority-in-a-policy-file.md) | La autoridad del operador se escribe en un archivo de política que el agente no puede escribir | Propuesto |
| [0019](0019-interactive-setup-in-the-cli.md) | La configuración guiada es un comando del binario, no un script de instalación | Propuesto |
| [0020](0020-process-control-through-the-status-file.md) | Control del proceso mediante el archivo de estado | Propuesto |
| [0021](0021-model-pack-next-to-the-binary.md) | El paquete de modelos se entrega como archivos junto al binario | Propuesto |

## Planificados {#planned}

El agente observador v0.1 existe (consulta la [hoja de ruta](../roadmap.md#v01--observer-agent)). Estas decisiones siguen abiertas, y cada una necesita su propio ADR antes de que empiece el trabajo que rige. La [hoja de ruta](../roadmap.md#adrs) indica qué hito condiciona cada una.

- Recolección más allá de procfs, sysfs y cgroup v2: eBPF, journald y netlink.
- Runtime de inferencia y formatos de modelo más allá de las redes densas (GRU, TCN, ONNX), y qué cuenta para el presupuesto de memoria. El [ADR 0002](0002-rust-as-primary-runtime-language.md), el [ADR 0004](0004-host-model-memory-budget.md) y el [ADR 0007](0007-models-and-detectors-as-observers.md) dejan esto abierto.
- Protocolo de comunicación entre los agentes y el Hub: gRPC y Protobuf con TLS mutuo.
- Adaptadores de proveedores, finos o en un crate multiproveedor, y el motor GGUF en proceso.
- El almacén de sesiones y la custodia de la clave de firma de la auditoría.
- El lenguaje de políticas y el lugar donde se aplica el motor de políticas. El [ADR 0018](0018-operator-authority-in-a-policy-file.md) propone dónde escribe el operador la política y cómo se protege el archivo.
- Backends de sandbox y sus suites de pruebas de escape.
- MCP: transportes, autorización y pinning.
- Distribución: firma de releases y el wrapper de npm. La imagen de contenedor, los binarios estáticos y la unit de systemd ya existen, y la entrega de los modelos está decidida en el [ADR 0006](0006-ship-small-models-with-the-install.md), con el lugar del paquete de modelos propuesto en el [ADR 0021](0021-model-pack-next-to-the-binary.md). El [ADR 0019](0019-interactive-setup-in-the-cli.md) propone dónde vive la configuración de la primera ejecución.
