# 0003. Stack de observabilidad autocontenido {#0003-self-contained-observability-stack}

- **Estado:** Aceptado
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

La mayor parte del monitoreo de infraestructura da por supuesto un stack externo: node_exporter o un OpenTelemetry Collector para la recolección, Prometheus o Loki para el almacenamiento, Grafana para los dashboards y las alertas y, a menudo, Kafka para el transporte. Exigir ese stack contradiría los objetivos de Sysora: debe instalarse y aportar valor en un único host Ubuntu con 4 GB de RAM, funcionar local-first e independiente de la nube, y nunca obligar a los usuarios a instrumentar sus aplicaciones.

La especificación ya establece que OpenTelemetry es una integración opcional, nunca un requisito. El propietario del proyecto exige además que Sysora no dependa de Grafana.

## Decisión {#decision}

Sysora será **autocontenido**. Ningún componente de la instalación por defecto ni de la ruta de ejecución puede requerir Grafana, Prometheus, un OpenTelemetry Collector, Loki, Tempo, Elasticsearch, Kafka ni ningún servicio en la nube.

En concreto:

- El agente recolecta señales directamente del kernel y de los servicios del sistema (procfs, sysfs, cgroups v2, PSI, journald, systemd y, cuando está disponible, eBPF).
- El transporte es el protocolo propio de Sysora, basado en gRPC/Protobuf sobre mTLS, con un spool en disco acotado.
- El almacenamiento está embebido: un buffer circular en memoria y un spool acotado en los hosts; un almacén embebido (SQLite y Parquet) en el Hub.
- La visualización y las alertas las proporcionan el Console de Sysora (servido por el Hub) y la CLI.
- Pueden existir integraciones opcionales (ingesta OTLP, SDKs, webhooks, ClickHouse y similares a gran escala), pero cada una tiene que ser opt-in, no puede afectar la ruta por defecto y no puede ser requisito de ninguna funcionalidad central.

## Alternativas consideradas {#alternatives-considered}

- **Construir sobre Prometheus y Grafana** — maduros y conocidos, pero vuelven obligatorios dos servicios externos y atan el modelo de datos a una visión limitada a las métricas.
- **Construir sobre un pipeline de OpenTelemetry Collector** — neutral respecto a los proveedores, pero exige instrumentar las aplicaciones para dar visibilidad a nivel de aplicación, y añade un componente obligatorio.
- **Exportadores de compatibilidad opcionales en el MVP** — no se descartan en principio, pero se aplazan; amplían el alcance sin ayudar a los primeros hitos.

## Consecuencias {#consequences}

- **Positivo:** una sola instalación aporta valor; una superficie de ataque y un consumo de recursos menores; control total del modelo de datos, incluida la estructura de las evidencias y de los incidentes.
- **Negativo:** Sysora debe construir su propio Console mínimo, su propia organización del almacenamiento y sus propias alertas, lo que supone más trabajo que reutilizar herramientas existentes, y los usuarios pierden el ecosistema de dashboards ya hechos de Grafana, a menos que más adelante se añada una integración opcional.
- **Seguimiento:** validar por medición que el almacén embebido del Hub es suficiente a la escala prevista (unos 20 hosts); decidir la tecnología del Console y la forma de la API de lectura; definir qué integraciones opcionales vale la pena admitir después de la v0.4.
