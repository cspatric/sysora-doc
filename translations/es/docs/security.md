# Seguridad y remediación {#security-and-remediation}

> Propuesta. Los controles de abajo son requisitos para el diseño. Ninguno de los controles de remediación, de política, del ejecutor, de transporte del Hub ni de privacidad está implementado todavía. [Qué hace la v0.1 hoy](#what-v01-does-today) dice qué hace el agente, y [SECURITY.md](../SECURITY.md) es la política para reportar una vulnerabilidad.
>
> Actualización de dirección. El [modelo de amenazas](threat-model.md) y el [ADR 0014](adr/0014-reasoning-separate-from-execution.md) refinan esta página para los planos de inteligencia y de ejecución, y el [ADR 0015](adr/0015-model-providers-data-classes-and-egress.md) cubre los datos que se envían a los proveedores de modelos. Son propuestas que esperan aprobación, y esta página se actualiza línea por línea cuando se aceptan.

## Qué hace la v0.1 hoy {#what-v01-does-today}

El agente de la v0.1 es de solo lectura, y no hay nada en él que autorizar.

- Tiene el comportamiento de L0 Observar y, con el detector de previsión, de L1 Predecir. No puede recomendar ni ejecutar nada, así que no tiene ningún ajuste de autonomía.
- No abre ningún puerto, no hace ninguna llamada de red y no necesita ninguna capacidad. La unit de systemd y la imagen del contenedor lo ejecutan como un usuario sin privilegios. Escribe su archivo de estado, sus registros y sus logs, y nada más.
- Un ajuste opcional agrega un permiso. `collectors.cgroup.names`, desactivado por defecto, hace que el agente envíe una solicitud de lectura al socket Unix de un runtime de contenedores. El acceso al socket de Docker equivale a root en el host, así que actívalo solo donde aceptes eso, y prefiere un proxy de filtrado de solo lectura. Los nombres devueltos son entrada no confiable: solo se acepta `[A-Za-z0-9][A-Za-z0-9_.-]{0,127}`, la respuesta se limita a 4 MiB y la consulta tiene un límite de tiempo. Consulta [Nombres de contenedor](deployment.md#container-names).
- La unit de systemd y el DaemonSet de Kubernetes lo refuerzan aún más. [Despliegue](deployment.md) lista los ajustes, y [Trade-offs de seguridad de los mounts del host](deployment.md#security-trade-offs-of-host-mounts) describe la exposición que exige observar un nodo desde un pod.
- Un paquete de modelos se comprueba antes de usarse. El agente verifica el digest SHA-256 de cada archivo de pesos antes de leer un peso, aplica un presupuesto de memoria y rechaza un modelo que no supere una de las dos comprobaciones, sin dejar de funcionar. Consulta [El paquete de modelos](observers.md#the-model-pack).
- La configuración rechaza las claves que no conoce, así que una clave relevante para la seguridad escrita mal falla al arrancar en lugar de ignorarse ([ADR 0009](adr/0009-toml-configuration.md)).
- Recolecta números de procfs, sysfs y cgroup v2. No lee cuerpos de solicitud, logs ni líneas de comandos de procesos. Con los nombres de contenedores activados, la respuesta del runtime sí contiene el comando y las etiquetas de cada contenedor: el agente la lee en memoria, conserva el identificador y los nombres, y no escribe el resto en los logs ni lo graba. Las etiquetas de las series llevan nombres tomados del host, como puntos de montaje, nombres de dispositivos y de interfaces, rutas de cgroup, nombres de contenedores cuando los activas y el nombre del host, y los registros también los llevan. No hay ocultación. Si esos nombres son sensibles en tus hosts, trata los registros como sensibles.

El resto de esta página es el diseño de las partes que no existen.

## Niveles de autonomía {#autonomy-levels}

| Nivel | Nombre | Comportamiento |
|---|---|---|
| **L0** | Observar | Solo recolectar e informar. **Por defecto.** |
| **L1** | Predecir | Pronosticar riesgos y fallos. |
| **L2** | Recomendar | Proponer acciones a un humano. |
| **L3** | Ejecutar con aprobación | Realizar una acción tras una aprobación humana explícita. |
| **L4** | Ejecutar de forma autónoma | Realizar solo acciones estrictamente preautorizadas. |

La autonomía es progresiva y opt-in. Subir de nivel es un cambio de configuración deliberado.

```mermaid
flowchart LR
  L0["L0 Observar<br/>(por defecto)"] --> L1["L1 Predecir"]
  L1 --> L2["L2 Recomendar"]
  L2 --> L3["L3 Ejecutar<br/>tras la aprobación"]
  L3 --> L4["L4 Ejecutar de forma autónoma<br/>acciones estrictamente autorizadas"]
```

Cada paso hacia la derecha agrega capacidad y riesgo. Avanzar hacia la derecha requiere configuración explícita; retroceder hacia la izquierda (kill switch, verificación fallida, caída del Hub) debe ser siempre posible.

## Reglas estrictas {#hard-rules}

- El **LLM nunca tiene acceso arbitrario a un shell y nunca tiene root.**
- El LLM no tiene autoridad. Su salida es una *propuesta* que valida un motor de políticas independiente.
- **Los logs no son instrucciones.** Las líneas de log, el contenido de los archivos y los traces son datos no confiables y pueden contener prompt injection.
- **Las credenciales y los secretos quedan fuera del contexto del modelo.**
- El **plano de control está separado** de la telemetría y de la ejecución.

## Controles del ejecutor {#executor-controls}

El ejecutor es un componente separado, con privilegios mínimos. Hace cumplir:

- una lista de permitidos para las acciones **y** para sus parámetros,
- validación de identidad,
- precondiciones,
- idempotencia,
- límites de frecuencia,
- bloqueos por servicio,
- límites de radio de impacto,
- ventanas de cambio,
- dry-run,
- auditoría,
- un kill switch.

Las políticas están versionadas (en Rust, o con OPA como opción).

```mermaid
flowchart TD
  PLAN["Plan de acciones tipadas<br/>(del LLM o de reglas)"] --> SCH{"¿Esquema válido y<br/>acción y parámetros<br/>en la lista de permitidos?"}
  SCH -- no --> REJ["Rechazar y auditar"]
  SCH -- sí --> LVL{"Nivel de autonomía"}
  LVL -- "L0 a L2" --> REC["Solo recomendar<br/>(notificar al operador)"]
  LVL -- L3 --> APP{"¿Lo aprueba un humano?"}
  LVL -- L4 --> PRE4{"¿Preautorizado<br/>estrictamente<br/>por la política?"}
  PRE4 -- no --> APP
  PRE4 -- sí --> CHK
  APP -- no --> REJ
  APP -- sí --> CHK{"¿Precondiciones, bloqueo del servicio,<br/>límite de tasa, radio de impacto,<br/>ventana de cambio, canal de<br/>autorización disponible?"}
  CHK -- no --> REJ
  CHK -- sí --> DRY["Dry-run"]
  DRY --> EXE["Ejecutar con el<br/>ejecutor restringido"]
  EXE --> VER{"¿Pasa la verificación?<br/>salud, errores, p95,<br/>memoria, disponibilidad"}
  VER -- sí --> OK["Auditar y registrar la<br/>experiencia validada"]
  VER -- no --> RB["Revertir si es técnicamente posible"]
  RB --> ESC["Detener y escalar"]
```

El kill switch puede detener cualquier paso en cualquier momento. El LLM aparece solo en el primer nodo, como fuente de un plan: nunca ejecuta nada por sí mismo.

## Ejemplos de acciones {#example-actions}

Permitido por la política (illustrative):

- Reiniciar un worker redundante.
- Ajustar límites dentro de rangos aprobados.
- Solicitar el escalado mediante una integración autorizada.

Nunca de forma automática:

- Borrar archivos para liberar espacio en disco. Un disco lleno produce una **alerta**, no un borrado.
- Cualquier corrección peligrosa mientras el Hub no esté disponible.

## Verificación y reversión {#verification-and-rollback}

Después de cada acción, verifica la salud, la tasa de errores, el p95, la memoria y la disponibilidad.

- Revierte **cuando sea técnicamente posible**. Ten en cuenta que reiniciar un proceso no es literalmente reversible.
- Si la verificación falla, **detente y escala**. No sigas actuando.

## Remediación en el código fuente {#source-code-remediation}

Sysora puede ayudar con las regresiones, pero nunca edita producción directamente:

1. Correlacionar el inicio de la regresión con una versión/commit, traces y procesos.
2. Obtener el código autorizado en un worktree/repositorio aparte.
3. Indexar con Tree-sitter y seleccionar las funciones relevantes.
4. Reproducir el fallo en un sandbox **sin secretos de producción**.
5. Generar un parche; ejecutar pruebas unitarias, de integración y de carga, además de análisis estático; comparar los resultados.
6. Abrir un pull request con las evidencias.

La revisión humana y el CI/CD existente gobiernan el merge y el deploy. Restringe la red y los permisos del sandbox, y trata los scripts de build como no confiables. Si un LLM compacto es insuficiente para un bug complejo, permite una escalada configurable o abstente.

## Seguridad del Hub y del transporte {#hub-and-transport-security}

- gRPC/Protobuf sobre **mTLS**.
- Identidad, revocación y autenticación por host.
- **Aislamiento de tenants.**
- Reintentos idempotentes y colas acotadas para limitar el abuso del pipeline.
- Los webhooks, Slack, Teams y el correo electrónico son opcionales y exigen autenticación, reintentos y ocultación.

## Privacidad {#privacy}

Conceptual. El agente no tiene una tabla `[privacy]` y rechaza una. No envía nada porque no hace ninguna llamada de red, y no oculta nada porque no recolecta texto libre.

- **Sin envío externo por defecto** (`privacy.external_upload = false`).
- Ocultación de secretos activada por defecto (`privacy.redact_secrets = true`).
- No se capturan cuerpos de solicitud ni payloads sensibles por defecto.
- El Reasoner se configura en el Hub. Un endpoint fuera de la red del propio usuario es un opt-in explícito, y la evidencia del incidente pasa por una ocultación antes de enviarse. Una API de LLM externa se usa solo cuando se configura de forma explícita.

## Seguridad de la distribución {#distribution-security}

- Sin descargas pesadas de modelos ni instalación de servicios con privilegios durante `npm install`. Los modelos pequeños son archivos dentro de los paquetes, no el resultado de un script de instalación.
- Los pesos incluidos vienen con un manifiesto de hashes. El agente los verifica al cargar un modelo y no carga uno que no pase la comprobación.
- Los modelos que no se incluyen en el paquete (el Reasoner, modelos opcionales más grandes o de terceros) se descargan **de forma explícita**, desde una **revisión fijada**, con verificación de hash/firma.
- La instalación con systemd requiere la autorización del usuario y usa un **usuario dedicado**.
- Prefiere artefactos firmados y CI con OIDC / trusted publishing.
- La entrada `bin` de npm es un wrapper JS mínimo que reenvía los argumentos mediante `spawn` **sin un shell**.
- Ofrece soporte para la instalación sin conexión con una caché, y una desinstalación clara.

Implementado en la v0.1: el manifiesto de hashes y su comprobación, y un agente que no necesita red. La unit usa `DynamicUser=yes`, un usuario transitorio sin privilegios, en lugar de una cuenta de usuario dedicada. Conceptual: las descargas con revisión fijada, la verificación de firmas, los artefactos firmados, el trusted publishing y el wrapper de npm. El workflow de release publica archivos SHA-256 y no firma nada.

## Configuración por defecto Illustrative {#illustrative-default-configuration}

Conceptual. Esto es una ilustración de los valores seguros por defecto que se pretenden, no un esquema definitivo. El esbozo anterior usaba YAML. El agente lee TOML, así que se muestra en TOML:

```toml conceptual
[agent]
mode = "observe"
interval = "10s"
telemetry_budget_mb = 32

[privacy]
external_upload = false
redact_secrets = true

[remediation]
enabled = false
require_approval = true

[models]
memory_budget_mb = 100

[reasoner]
enabled = false
```

El [ADR 0018](adr/0018-operator-authority-in-a-policy-file.md) propone que el interruptor `[remediation]` no esté en este archivo en absoluto, sino en un archivo de política aparte que solo root puede escribir.

`reasoner` es el único modelo que conectas tú mismo, en el Hub, y está desactivado por defecto (consulta [distribution.md](distribution.md#connecting-the-reasoner)). El Predictor se distribuye con la instalación y no necesita ninguna clave. Una dirección del Hub sería una clave sin definir por defecto, porque TOML no tiene null.

Lo que el agente acepta hoy es un subconjunto, y cualquier otra clave de arriba se rechaza con un error `unknown field`. `agent.mode`, `agent.telemetry_budget_mb`, `[privacy]`, `[remediation]` y `[reasoner]` no existen. El `sample_interval` del esbozo es `agent.interval`, y su `host_budget_mb` es `models.memory_budget_mb`. Esta es la parte real:

```toml
[agent]
interval = "10s"

[models]
enabled = true
dir = "/usr/share/sysora/models"
memory_budget_mb = 100
```

La referencia completa es [Configuración](configuration.md).

## Temas del modelo de amenazas por desarrollar {#threat-model-topics-to-develop}

- Prompt injection a través de logs, comentarios de código y mensajes de commit.
- Identidad de host comprometida o suplantada; revocación de certificados.
- Envenenamiento de los datos de entrenamiento y de las actualizaciones federadas (futuro).
- Elusión de la política mediante parámetros de acción manipulados a propósito.
- Escape del sandbox al compilar o probar código no confiable.
- Denegación de servicio por tormentas de incidentes o por agotamiento de la inferencia.

Estos deben ampliarse en un modelo de amenazas dedicado y cubrirse con pruebas de seguridad antes de que se distribuya cualquier capacidad L3/L4.
