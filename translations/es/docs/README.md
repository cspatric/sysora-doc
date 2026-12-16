# Documentación de Sysora {#sysora-documentation}

> Sysora es una **propuesta** con una parte construida: el agente observador v0.1. Estos documentos describen el diseño y las restricciones previstos, y marcan lo que existe. Siempre que un documento diga "will" o "should", léelo como una intención de diseño que debe validarse. Solo ese agente está publicado, como la preversión `0.1.0-alpha.1`.

## Orden de lectura {#reading-order}

1. [Vision](vision.md) — para qué sirve Sysora, qué no es y la pregunta de investigación que debe responder.
2. [Architecture](architecture.md) — los componentes, qué existe hoy, la ronda del agente y cómo fluye un incidente por el diseño.
3. [Observability](observability.md) — qué se recolecta, cómo y a qué coste, con el catálogo de métricas del agente v0.1.
4. [Observers](observers.md) — cómo encajan detectores y modelos en el agente, cómo añadir uno y el formato del paquete de modelos.
5. [Models](models.md) — micro-agentes, niveles de modelos, el presupuesto del host, entrenamiento y publicación.
6. [Third-party models](third-party-models.md) — revisión de licencias de modelos candidatos y cómo pueden usarse.
7. [Security](security.md) — niveles de autonomía, seguridad de la remediación y el modelo de amenazas.
8. [Distribution](distribution.md) — canales de release, empaquetado y seguridad de la instalación.
9. [Roadmap](roadmap.md) — dos vías de hitos, la checklist de la v0.1 y los criterios para dar cada uno por terminado.
10. [Architecture Decision Records](adr/README.md) — las decisiones detrás del diseño.

## Las propuestas de autonomía y de runtime de agentes {#the-autonomy-and-agent-runtime-proposals}

Propuestas que esperan aprobación. Llevan el proyecto de un observador a un sistema que investiga entornos desconocidos, razona con modelos de lenguaje, propone cambios de código y, solo cuando está autorizado, actúa. Léelas en este orden.

1. [Gap analysis](gap-analysis.md) — qué tiene y qué le falta a la v0.1 frente a la nueva dirección, con evidencias, prioridades y una auditoría de corrección de las métricas.
2. [Autonomy architecture](autonomy.md) — percepción, representación, cognición y agencia en el host, con las invariantes que las unen.
3. [Budgets](budgets.md) — el envolvente de recursos y cómo se reparte y se hace cumplir.
4. [Agent runtime](agent-runtime.md) — proveedores de modelos, el harness, el motor de herramientas, el Coder, MCP y los datos de entrenamiento.
5. [Modules](modules.md) — el mapa de crates, las capas y las reglas que mantienen pequeño el agente del host.
6. [Threat model](threat-model.md) — activos, adversarios, amenazas, requisitos de seguridad y las pruebas que los comprueban.
7. [Research plan](research-plan.md) — el benchmark, los baselines y los experimentos que deciden qué se publica.
8. [Related work](related-work.md) — qué hacen proyectos comparables y qué tiene que demostrar Sysora.
9. [Naming](naming.md) — disponibilidad del nombre y qué más lo usa.
10. [Plan: training the first host models](model-training-plan.md) — una campaña del Lab a 10 segundos con nuevas fallas de memoria y de I/O, y el criterio que debe cumplir un modelo antes de distribuirse.

## Ejecutar el agente v0.1 {#running-the-v01-agent}

Estos describen lo que existe y se contrastan con el código.

- [Configuration](configuration.md) — cada clave de `sysora.toml`, las reglas por defecto y cómo escribir las tuyas.
- [CLI](cli.md) — los comandos `sysora`, su salida y sus códigos de salida.
- [Recording and replay](recording.md) — el grabador, el formato del trace y `sysora replay`, con lo que cuestan y lo que no cubren.
- [Evaluating a detector](evaluation.md) — cómo `sysora-ml evaluate` puntúa alertas frente a una línea de tiempo de fallos, y lo que nunca muestra como número.
- [Training a model](training.md) — cómo `sysora-ml train` convierte ejecuciones grabadas en un paquete de modelos y en un informe, y lo que el informe no puede mostrar.
- [Deployment](deployment.md) — systemd, Docker y Kubernetes, health probes, dimensionamiento y los compromisos de seguridad de los mounts del host.
- [Releasing](releasing.md) — cómo una versión pasa de `main` a GitHub, `ghcr.io` y npm, y qué no se puede deshacer.

El [README](../README.md) tiene el inicio rápido, y [CONTRIBUTING](../CONTRIBUTING.md) explica cómo compilar, probar y ampliar el código.

## Convenciones usadas en estos documentos {#conventions-used-in-these-documents}

- **Target** (meta) — un objetivo que se valida midiendo. Nunca una garantía.
- **Illustrative** (ilustrativo) — un ejemplo para explicar un concepto. No es un diseño final.
- **Conceptual** (conceptual) — una interfaz o un comando que todavía no existe.
- **Verify** (verificar) — un hecho externo (licencia, disponibilidad, revisión) que hay que comprobar antes de fiarse de él.

## Material de origen {#source-material}

Estos documentos derivan de la especificación original en portugués, [Sysora.md](../Sysora.md). Si ambas discrepan, abre una issue o un ADR en lugar de elegir una en silencio.
