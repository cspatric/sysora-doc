# Trabajos relacionados {#related-work}

Esta página registra qué hacen los proyectos cercanos, qué toma Sysora de ellos, en qué se diferencia a propósito y cuáles de sus afirmaciones todavía hay que demostrar. Existe para que el diseño se discuta frente a alternativas reales y no en el vacío.

## Cómo leer esta página {#how-to-read-this-page}

- **Con fecha.** Todo se leyó el 2026-12-11 en la documentación de los proyectos, en repositorios, en notas de release y en los rastreadores de issues. Las versiones y las cifras cambian.
- **Las cifras del proveedor se identifican.** Una cifra de consumo de recursos o de exactitud que un proyecto publica sobre sí mismo se marca como *del proveedor*. Estas cifras rara vez son comparables, porque el hardware, la carga de trabajo y el método son distintos. Las cifras propias de Sysora están en las páginas de [presupuestos](budgets.md) y de [observabilidad](observability.md#first-measurement) y se miden con un método publicado.
- **Regla de licencias.** Sysora es Apache-2.0. El código bajo GPL, AGPL o licencias similares no se copia, y los diseños se toman solo de la documentación. Una licencia permisiva sigue exigiendo que se conserven sus avisos cuando se reutiliza el código.
- **No es un ranking.** Los proyectos de abajo resuelven problemas distintos. Una brecha en uno de ellos no es una crítica a ese proyecto.
- **Cómo se reunió.** Una ronda de investigación leyó las fuentes primarias enumeradas bajo cada proyecto. Las cifras de modelos, datasets y artículos de esta página y de [modelos de terceros](third-party-models.md) se volvieron a comprobar con las APIs de Hugging Face y de GitHub y con arXiv. Las afirmaciones sobre productos no se han verificado una por una de forma independiente, así que trátalas como pistas que una decisión de diseño debe confirmar.

## Dónde se sitúa Sysora {#where-sysora-sits}

| Grupo | Ejemplos | Qué hacen | Posición de Sysora |
|---|---|---|---|
| Recolectores de métricas de host | node_exporter, Telegraf, Datadog Agent, métricas de host de OpenTelemetry, Vector, Fluent Bit | Recolectan y envían. El juicio ocurre en un backend | Recolecta, juzga y agrupa incidentes en el host, sin scraper ni cuenta |
| Productos de monitoreo con agente | Netdata, Beszel, Glances, Zabbix, Checkmk, Elastic Agent, cAdvisor | Recolección, dashboards y reglas de alerta, a veces con aprendizaje automático en el host | Un alcance menor, con calidad de datos explícita, investigación y un camino tipado hacia la acción |
| Herramientas eBPF y nativas de Kubernetes | Pixie, Coroot, Beyla, Falco, Inspektor Gadget, Parca, Kepler | Visibilidad profunda del kernel y de las aplicaciones, normalmente con privilegios | Primero procfs, sysfs y cgroups, y eBPF como un paquete opcional |
| Herramientas de operaciones con IA | k8sgpt, HolmesGPT, Robusta, kagent, Coroot, asistentes de proveedores | Un modelo de lenguaje lee datos de un backend o de un clúster y explica o actúa | El modelo es el último paso. Los componentes locales investigan primero y el modelo recibe un expediente del caso |
| Agentes de código | Consulta [el ecosistema de runtimes de agentes](#agent-runtimes-and-coding-agents) | Un modelo edita código mediante herramientas | El Coder parte de evidencias de runtime y trabaja en un workspace aislado |

## Recolectores de métricas de host {#host-metric-collectors}

### Qué recolectan {#what-they-collect}

| Proyecto | Licencia, lenguaje | Estado el 2026-12-11 | Valores por defecto |
|---|---|---|---|
| node_exporter | Apache-2.0, Go | 1.13.1 | 52 recolectores activados por defecto en las tablas del README, 48 de ellos en Linux, y 30 desactivados por defecto. Los costosos o de alta cardinalidad están desactivados: `cgroups`, `systemd`, `interrupts`, `slabinfo`, `tcpstat` |
| Telegraf | MIT, Go | 1.40.4 | Ejecuta solo los inputs enumerados. El directorio enumera 244 inputs y 68 outputs. Los agregadores son solo estadísticas |
| Datadog Agent | Apache-2.0, Go (programas de kernel GPL-2.0) | 7.86.1 | El check `system` tiene 90 métricas y `container.*` tiene 48. La detección de anomalías, la previsión y un investigador de IA están en el backend de pago |
| Métricas de host de OpenTelemetry | Apache-2.0, Go | contrib 0.167.0 | Ningún scraper está activado por defecto. Doce scrapers. Las convenciones semánticas para métricas de host siguen marcadas como en desarrollo |
| Grafana Alloy | Apache-2.0, Go | 1.22.1 | Incorpora los recolectores de node_exporter y agrega una recarga que conserva la última configuración válida |
| Vector | MPL-2.0, Rust | 0.63.0 | Diez recolectores por defecto, unas 59 métricas documentadas, CPU y memoria por proceso, memoria de cgroup, bytes de cola TCP |
| Fluent Bit | Apache-2.0, C | 5.x | Un subconjunto de node_exporter con 22 recolectores, más `kmsg` (log del kernel) y eBPF en estado experimental |

### Qué le falta a Sysora frente a ellos {#what-sysora-lacks-against-them}

Ordenados por valor diagnóstico por costo, que es el criterio de la [hoja de ruta](roadmap.md), y no por cantidad. La columna "Dónde" indica qué hito asume el elemento.

| Señal | Visto en | Dónde |
|---|---|---|
| Contadores de errores de red: desbordamientos y descartes de listen de TCP, contadores de retransmisión y de timeout, errores de buffer UDP, descartes de softnet, estados de socket, estadísticas de conntrack | Valores por defecto de node_exporter, Datadog, Telegraf | M4 |
| Memoria más allá de usada y disponible: contabilidad de commit, slab y slab no recuperable, dirty y writeback, contadores de reclaim y de thrashing | Telegraf `mem`, Datadog, Vector | M3, M4 |
| Principales consumidores y crecimiento por proceso | Vector, Telegraf `procstat`, Datadog | M2 |
| Descubrimiento automático de cgroups con `memory.events`, `io.stat` y `pids` | Vector, Datadog, estadísticas de kubelet de OpenTelemetry | M2 |
| Log del kernel: nombre de la víctima del OOM, errores de I/O y de sistema de archivos | Fluent Bit `kmsg`, Datadog (eBPF) | M4, M5 |
| Salud del sistema de archivos: detección de solo lectura, incluido `emergency_ro` | Correcciones de node_exporter tras reportes de bugs | M3 |
| Units de systemd con fallo | Fluent Bit, node_exporter (desactivado por defecto) | M4 |
| Vista por CPU y el desglose en softirq, nice y steal | Telegraf, Datadog | M3 |
| Salud del hardware en bare metal: temperaturas, thermal throttle, ECC, SMART y NVMe | node_exporter, Telegraf | M4 |
| Límites de red de la nube, como los contadores de ENA | Datadog, documentación de AWS | M4 |

### Qué enseñan {#what-they-teach}

- **Las lecturas del kernel que se cuelgan son la interrupción que se repite.** El cuelgue de `cpufreq` de node_exporter en arm64 (issue 3791) terminó en HTTP 503, un mount NFS bloqueado paralizó su recolector de sistema de archivos (issue 578), y el README de OpenTelemetry advierte que un mount NFS hard bloquea todos los scrapers. Los recolectores de Sysora se ejecutan en secuencia, con `nfs` y `cifs` en la lista de sistemas de archivos por defecto y sin plazo de lectura. Este es el primer punto del [análisis de brechas](gap-analysis.md#scheduling-and-resource-control).
- **El costo determina los valores por defecto.** Todo lo costoso está desactivado por defecto o debe incluirse en una lista. Las [clases de costo](budgets.md#cost-classes-of-a-source) de Sysora lo convierten en una regla.
- **Los bugs de detección se esconden en los detalles.** Una detección de solo lectura que pasó por alto las opciones del superbloque, gauges de memoria que quedaban un 2,3% por debajo porque los kilobytes se leían como 1000 bytes (issue 19726 de Vector). Cada métrica necesita una fórmula documentada y una prueba contra la documentación del kernel, que es lo que hizo la [auditoría de corrección](gap-analysis.md#metric-correctness).
- **Los buffers sin límite fallan despacio.** El buffer en disco de Telegraf hizo crecer la memoria residente de 140 MB a 17,8 GB mientras un output rechazaba puntos (issue 17946). Cada cola de Sysora tiene un límite y una política de descarte.
- **Una recarga no debe cambiar disponibilidad por actualidad.** Alloy conserva la última configuración válida cuando falla una recarga.
- **La cardinalidad pasa factura tarde.** Fluent Bit siguió reportando interfaces de red que ya habían desaparecido hasta la versión 5.1.2. Sysora ya elimina las series obsoletas y limita su número, y los [presupuestos](budgets.md#the-governor) agregan cuotas.

## Productos de monitoreo con agente {#monitoring-products-with-an-agent}

| Proyecto | Licencia | Qué importa para Sysora |
|---|---|---|
| Netdata | Agente bajo GPL-3.0 o posterior, dashboards bajo una licencia que prohíbe modificaciones, Cloud cerrado | Recolección por segundo con descubrimiento automático. Aprendizaje automático por métrica con k-means (k=2), 18 modelos, cada uno entrenado a lo largo de 6 horas, con un modelo nuevo cada 3 horas. El bit de anomalía solo se activa si todos los modelos coinciden, se almacena con cada muestra, y las tasas de anomalía alimentan un evento a nivel de nodo. Según la propia documentación del proyecto, el aprendizaje automático no cambia las transiciones de alerta. Las afirmaciones de costo son cifras del proveedor (unos 18 KB por métrica, unos pocos por ciento de un núcleo con 10.000 métricas), y los usuarios reportan más |
| Beszel | MIT | Un hub y un agente pequeño en Go, con un comando para inscribir. Doce tipos de alertas de host. El agente no usa buffer, así que aparecen huecos cuando el hub no es alcanzable. Los identificadores de máquina compartidos causaron colisiones de huellas |
| Glances | LGPL-3.0 | Python, unas 19 estadísticas monitoreadas. Un informe de modelo de lenguaje opt-in, con límite de tasa e instruido para no recomendar acciones. Un servidor MCP de solo lectura que está abierto, sin contraseña, y avisos de seguridad repetidos en 2026 |
| Elastic Agent y Beats | Beats bajo Apache-2.0 fuera de x-pack, Agent bajo Elastic License 2.0 | El módulo system de Metricbeat tiene 19 metricsets. Los agentes se conectan a un servidor fleet con una clave de inscripción. Cifras de prueba del proveedor de 220 a 280 MB residentes |
| Zabbix | AGPL-3.0 desde la 7.0 | Un template de Linux con unos 25 triggers y de 68 a 76 ítems, con umbrales como macros. Sin cifrado por defecto. La versión 8.0 agrega un servidor MCP con tokens por usuario y herramientas sensibles denegadas por defecto |
| Checkmk | GPL-2.0 | El descubrimiento decide qué se monitorea y las reglas deciden los umbrales, con los estados "undecided" y "vanished". Texto plano en el puerto del agente hasta que se registra un host |
| cAdvisor | Apache-2.0 | 100 métricas para contenedores y máquinas. Housekeeping de 1 segundo por defecto, y los usuarios reportan de 7 a 13% de CPU |

Qué significa esto para el diseño:

- **Los paquetes de alertas solo de host son pequeños.** Unos 25 triggers en Zabbix, unos 19 en Glances, 12 en Beszel. Las 47 reglas por defecto de Sysora ya superan esa cifra, y la brecha está en las reglas que dependen de servicios y contenedores descubiertos, que el diseño de [autonomía](autonomy.md) aborda mediante entidades y no mediante paquetes por aplicación.
- **La idea de consenso de Netdata es el antecedente más cercano** de la detección de anomalías en el host: varios modelos de memoria corta, una anomalía solo si todos coinciden, y un ML que nunca alerta por sí solo. Los [observadores](observers.md) de Sysora siguen la misma postura de seguridad, con histéresis explícita, una comparación con el baseline y un presupuesto declarado de falsos positivos. El código es GPL y no se reutiliza.
- **Los valores por defecto del transporte son débiles en todo el sector.** Texto plano por defecto (Zabbix, Checkmk antes del registro), comprobación de certificados omitida (streaming de Netdata), SSH sin verificación de la clave del host (Beszel), contraseñas sobre HTTP (Glances). El canal del Hub del [ADR 0003](adr/0003-self-contained-observability-stack.md) es TLS con autenticación mutua, saliente desde el host, con credenciales revocables por host, y una identidad que no proviene solo de `/etc/machine-id`.
- **Las afirmaciones sobre consumo de recursos tienen una diferencia de 10x** entre las cifras del proveedor y los reportes de los usuarios. Sysora publica el método y las ejecuciones en bruto ([experimento E1](research-plan.md#e1-overhead-and-budget-enforcement)).

## Herramientas eBPF y nativas de Kubernetes {#ebpf-and-kubernetes-native-tools}

| Proyecto | Licencia, lenguaje | Qué importa para Sysora |
|---|---|---|
| Pixie | Apache-2.0, C++ | Agente eBPF por nodo con almacenamiento dentro del clúster. Privilegiado, mínimo de 1 GiB por nodo, sin soporte en tipos de nodo serverless. Un fallo de inicialización de BPF en un kernel reciente de GKE (issue 2344) |
| Coroot | Apache-2.0, Go | Análisis de causa raíz determinista sobre un grafo de dependencias, y el modelo de lenguaje ve solo hallazgos, no telemetría en bruto. Toma PSI, throttling y delay accounting de procfs y de los cgroups, sin eBPF. Limita las etiquetas de FQDN a 50 y agrupa el resto en un bucket `~other` |
| Beyla (instrumentación eBPF de OpenTelemetry) | Apache-2.0, Go | Métricas de aplicación y spans sin cambios de código. Las capacidades ausentes generan un aviso y el agente continúa. Cifras del proveedor de unos 75 MB y 0,05% de CPU en condiciones básicas |
| Falco | Apache-2.0, C++, graduado de la CNCF | Un motor de reglas sobre syscalls. Documenta que los eventos descartados son normales con tasas altas y trata los contadores de descarte como indicadores de salud |
| Inspektor Gadget | Apache-2.0 | Unos 46 gadgets como artefactos OCI, un gadget de autocontabilidad para sus propios programas, un modo de solo lectura para su servidor MCP. Una auditoría de seguridad de 2026 descubrió que una inundación podía llenar un buffer circular fijo y descartar eventos de otros contenedores |
| Parca Agent | Apache-2.0, Go | Profiling de CPU siempre activo. No se carga cuando `kptr_restrict=2`, y se reportó un kernel panic en una distribución |
| kube-state-metrics | Apache-2.0 | Estado de objetos obtenido del servidor de API. Las etiquetas están desactivadas salvo que estén en la lista de permitidos, y las métricas llevan etiquetas de estabilidad |
| Kepler | Apache-2.0, CNCF Sandbox | Dejó eBPF a favor de `/proc` y `/sys` en modo de solo lectura por motivos de privilegios, complejidad y procesos de vida corta que se le escapaban |

Qué significa esto para el diseño:

- **Los privilegios son amplios y los clústeres administrados se resisten.** Los agentes eBPF anteriores son privilegiados o piden varias capacidades, y los tipos de nodo serverless de Kubernetes rechazan las cargas de trabajo privilegiadas. El valor por defecto de Sysora sigue sin privilegios y lee procfs, sysfs y cgroups. eBPF es un paquete opcional detrás de una feature, condicionado a la versión del kernel, a BTF y a las capacidades, como ya indica `autonomy.md`.
- **La deriva del kernel es el bug recurrente.** Varios de estos proyectos tuvieron issues que solo aparecen en kernels nuevos concretos. Un paquete eBPF necesita una matriz de kernels en el CI y un informe de capacidades que diga con claridad cuándo no puede cargarse.
- **El repliegue hacia procfs es real.** Kepler abandonó eBPF, y Coroot obtiene buena parte de su señal de procfs y de cgroups. Esto respalda empezar por las interfaces baratas y medir lo que agregaría eBPF antes de pagar por él ([experimento E2](research-plan.md#e2-marginal-value-of-each-signal-group)).
- **La identidad de un pod no necesita el servidor de API.** Parca y Kepler la derivan de las rutas de cgroup o del kubelet local. La identidad de entidades de Sysora hace lo mismo, sin credenciales de clúster.
- **La cardinalidad se limita con un bucket de excedente con nombre.** Coroot, Kepler y kube-state-metrics limitan y lo dicen. Las cuotas de Sysora hacen lo mismo, y el estado informa lo que se agrupó.

## Herramientas de operaciones con IA {#ai-operations-tools}

| Proyecto | Licencia | Diseño que importa |
|---|---|---|
| k8sgpt | Apache-2.0, CNCF Sandbox | 14 analizadores deterministas, y el modelo solo se llama con una opción de explicación. Una opción de anonimización enmascara solo algunos tipos de recurso. En la autorremediación alfa de su operator, el modelo nunca recibe autoridad de escritura: el operator calcula el parche, lo ejecuta en dry-run y rechaza los obsoletos. Una revisión de terceros de una versión temprana encontró que las recomendaciones cambiaban entre ejecuciones y que se pasaban por alto errores intermitentes |
| HolmesGPT | Apache-2.0, CNCF Sandbox | Un bucle de agente sobre datos en vivo de Prometheus, Loki y Kubernetes, de 40 a 50 toolsets y herramientas personalizadas, runbooks como "skills" seleccionados por su descripción. Su toolset de shell usa prefijos de permitidos y denegados más aprobación, y su propia documentación señala que un prefijo no es un control de egress. Existen evaluaciones públicas. Un caso de estudio de la CNCF informa que un modelo local de 7B no pudo emitir llamadas a herramientas válidas |
| Robusta | MIT | Enriquecimiento y enrutamiento basados en reglas |
| kagent | Apache-2.0, CNCF Sandbox | Se puede exigir aprobación para las herramientas MCP enumeradas, y las que no están enumeradas se ejecutan de inmediato |
| Keep | MIT fuera de su directorio enterprise | La correlación con IA está en los planes de pago |
| mcp-grafana | Apache-2.0 | Una opción desactiva todas las herramientas de escritura, se pueden desactivar categorías, y las consultas tienen salvaguardas de tamaño |
| Datadog Watchdog y Bits AI SRE, Dynatrace, Elastic ML, AWS | Cerrados | La detección de anomalías necesita historial estacional (Datadog documenta tres veces el período estacional). El análisis de causa raíz de Dynatrace es determinista sobre un modelo de topología, con una capa agéntica encima |

Qué significa esto para el diseño:

- **Primero lo determinista, el modelo al final.** k8sgpt, Coroot y Dynatrace hacen el trabajo sin un modelo y usan el modelo para explicar. El [ADR 0010](adr/0010-principles-for-autonomous-operation.md) lo convierte en un principio y el [experimento de escalada](research-plan.md#e10-escalation-and-the-reasoner) lo mide.
- **El modelo nunca debe tener la pluma.** El único diseño que evita el problema de la lista de prefijos es el operator de k8sgpt, en el que el código construye el cambio y el modelo propone. El [ADR 0014](adr/0014-reasoning-separate-from-execution.md) sigue ese camino.
- **Hoy los modelos locales pequeños no son confiables en la llamada a herramientas.** Evidencia del propio caso de estudio de HolmesGPT. Por eso el [runtime de agentes](agent-runtime.md#model-providers) declara la llamada a herramientas como una capacidad, admite la decodificación restringida cuando un servidor la ofrece, y la evaluación incluye un modelo local.
- **Al modelo le llegan hallazgos, no datos en bruto.** Coroot hace esto. El expediente del caso del [diseño de autonomía](autonomy.md#escalation-to-the-reasoner) hace lo mismo, con las clases de datos del [ADR 0015](adr/0015-model-providers-data-classes-and-egress.md).
- **Los valores por defecto de MCP van de lo cuidadoso a lo abierto.** Un modo de solo lectura y la autenticación por token son el extremo cuidadoso. El servidor MCP de Sysora arranca en solo lectura, autenticado y sin herramientas de escritura.
- **No se encontró ninguna previsión en el host.** Las funciones de anomalías y de previsión de los productos comerciales viven en sus backends. Netdata es la excepción en la detección de anomalías. Este es el nicho de Sysora, y también la afirmación que necesita pruebas.

## Práctica de evaluación {#evaluation-practice}

La literatura sobre detección es franca acerca de cómo se inflan los resultados, y el [plan de investigación](research-plan.md#principles) se escribió teniéndolo en cuenta.

- Wu y Keogh sostienen que los benchmarks habituales de detección de anomalías tienen fallos y crean una ilusión de progreso ([arXiv 2009.13807](https://arxiv.org/abs/2009.13807)).
- Kim y colegas muestran que el protocolo de evaluación point-adjust infla las puntuaciones, de modo que incluso puntuaciones aleatorias pueden parecer buenas ([arXiv 2109.05257](https://arxiv.org/abs/2109.05257)).
- Van den Burg y Williams encuentran que ningún método de detección de puntos de cambio superó al valor por defecto de "sin cambio" en todo su benchmark ([arXiv 2003.06222](https://arxiv.org/abs/2003.06222)).
- Un metaanálisis de detectores de anomalías en línea compara métodos de streaming bajo un protocolo común ([arXiv 2209.05899](https://arxiv.org/abs/2209.05899)).
- Grandes estudios de benchmark como TimeEval y TSB-AD informan que los métodos estadísticos simples suelen ser competitivos. Esto lo informó la ronda de investigación y no se ha vuelto a comprobar aquí.

Para el análisis de causa raíz y los agentes existen benchmarks públicos: RCAEval ([arXiv 2412.17015](https://arxiv.org/abs/2412.17015)), SREGym ([arXiv 2605.07161](https://arxiv.org/abs/2605.07161)), y OpenRCA, AIOpsLab e ITBench, cuyos mejores resultados publicados eran bajos cuando aparecieron (el mejor de OpenRCA fue 11,34% en su artículo). Ninguno apunta a fallos de recursos a nivel de host, y por eso existe el Lab.

## Patrones en todo el sector {#patterns-across-the-field}

1. **La inteligencia vive en el backend.** La recolección es local y el juicio es centralizado. Las excepciones son pequeñas.
2. **El privilegio es el precio de la profundidad.** Cuanto más profunda es la visibilidad, más capacidades pide el agente, y las plataformas administradas rechazan algunas de ellas.
3. **Las afirmaciones sobre overhead las hacen los proveedores y son sintéticas.** El costo sigue la tasa de eventos, y los buffers se desbordan en lugar de aplicar contrapresión.
4. **Las interfaces del kernel fallan en el mundo real.** Las lecturas bloqueadas, las versiones nuevas del kernel y los mounts extraños causan la mayoría de los bugs reportados.
5. **La seguridad del transporte suele quedar para el final.** Varios productos usan texto plano por defecto u omiten la verificación.
6. **El acceso del modelo a las herramientas se protege con listas.** Son comunes las listas de permitidos por prefijo y la aprobación solo para las herramientas enumeradas, y ambas dejan brechas que los propios diseñadores documentan.
7. **Las prácticas de cadena de suministro varían.** Las imágenes firmadas y los checksums son comunes, los paquetes firmados lo son menos, y pocos publican una lista de materiales de software.

## Qué toma Sysora y qué evita {#what-sysora-takes-and-what-it-avoids}

| Toma | De | Dónde se incorpora |
|---|---|---|
| Duración y éxito por recolector como salud de primera clase | node_exporter, Falco, Inspektor Gadget | El estado de los recolectores existe. Los plazos de lectura y los contadores de descarte son de M1 |
| Fuentes costosas desactivadas o bajo demanda | node_exporter, Telegraf | Clases de costo en [presupuestos](budgets.md#cost-classes-of-a-source) |
| Un conjunto de etiquetas con límite y un bucket de excedente con nombre | Coroot, Kepler, kube-state-metrics | Cuotas en el store ([ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md)) |
| Avisar y continuar ante una capacidad ausente, nunca fallar en silencio | Beyla | El registro de capacidades |
| Conservar la última configuración válida cuando falla una recarga | Alloy | Recarga de configuración, punto pendiente de la v0.1 |
| Etiquetas de estabilidad en los nombres de métricas | kube-state-metrics, Alloy | El catálogo de métricas |
| Al modelo le llegan hallazgos, no muestras en bruto | Coroot | El expediente del caso |
| El código construye el cambio, el modelo lo propone | operator de k8sgpt | [ADR 0014](adr/0014-reasoning-separate-from-execution.md) |
| Servidores de herramientas de solo lectura por defecto | Inspektor Gadget, mcp-grafana, Netdata | El servidor MCP |
| Identidad de pod a partir de rutas de cgroup | Parca, Kepler | Entidades |
| Un replay de fixtures para detectores | El comando de pruebas de Vector | El grabador y el harness de replay, M8 |
| Releases firmados, con procedencia y una lista de materiales | OpenTelemetry, Fluent Bit, Inspektor Gadget | Distribución, M10 y el release |

| Evita | Visto en |
|---|---|
| Transporte en texto plano o sin verificar por defecto | Zabbix, Checkmk, streaming de Netdata, Beszel |
| Privilegiado por defecto | Pixie, varios DaemonSets de eBPF |
| Un buffer sin límite en un output que rechaza | Telegraf |
| Listas de prefijos de comando como control de seguridad | El toolset de shell de HolmesGPT |
| Herramientas de escritura en un servidor de herramientas activado por defecto | El servidor MCP de Coroot incluye herramientas de escritura, el servidor de Glances está abierto |
| Un buffer de eventos fijo que una sola carga de trabajo puede inundar | Auditoría de Inspektor Gadget |

## Lo que Sysora tiene que demostrar {#what-sysora-has-to-prove}

Son las afirmaciones para las que el sector no ofrece evidencia, y cada una se corresponde con un experimento.

| Afirmación | Por qué sigue abierta | Experimento |
|---|---|---|
| Un agente de 5 MiB con juicio en el host supera al monitoreo basado solo en umbrales en fallos reales | No se encontró ningún benchmark público a nivel de host con incidentes de recursos etiquetados | E0, E2 |
| Prever el agotamiento en el host da una antelación útil | La previsión comercial se hace del lado del servidor | E5 |
| Un encoder compacto generaliza a cargas de trabajo que nunca vio | La literatura sobre la personalización por host de la predicción de fallos es escasa | E6, E7 |
| Elegir evidencias por ganancia de información por costo resuelve casos más barato que un playbook fijo | No se encontró ningún sistema comparable a nivel de host | E9 |
| Un enfoque local-first reduce el uso del modelo sin perder diagnósticos | Solo afirmaciones de proveedores | E10 |
| Un agente de código pequeño puede corregir defectos vinculados al runtime con pruebas verificadas | Consulta abajo | E13 a E15 |

## Runtimes de agentes y agentes de código {#agent-runtimes-and-coding-agents}

Esta revisión aporta información a tres cuestiones abiertas del [runtime de agentes](agent-runtime.md#open-questions): cómo llegar a muchos proveedores de modelos, cómo aislar el código que ejecuta el Coder y cómo expresar la política. No decide ninguna de ellas.

Las versiones, las licencias, el estado de los repositorios, los registros de CVE, los títulos de artículos y las licencias de datasets se volvieron a leer el 2026-12-11 en crates.io, GitHub, la National Vulnerability Database, arXiv y la API de Hugging Face. Lo que hace un harness o un sandbox proviene de su documentación, y cada afirmación de ese tipo es una pista que hay que confirmar antes de que un diseño dependa de ella.

### Bibliotecas de proveedores en Rust {#provider-libraries-in-rust}

| Biblioteca | Licencia | Alcanza | Leído el 2026-12-11 |
|---|---|---|---|
| `genai` | MIT OR Apache-2.0 | OpenAI, Anthropic, Gemini, Ollama, Bedrock y más | 0.7.7, y 0.8.0-alpha.1 el 2026-12-03 |
| `rig-core` | MIT | Muchos proveedores, con vector stores y una capa de agentes | 0.47.2 el 2026-12-02 |
| `async-openai` | MIT | OpenAI y servidores con una interfaz compatible | 0.43.0 el 2026-11-01 |
| `ollama-rs` | MIT en el repositorio, un campo de licencia no estándar en crates.io | Ollama | 0.3.7 el 2026-11-28 |
| `aws-sdk-bedrockruntime` | Apache-2.0 | Bedrock, incluida la Converse API | 1.160.0 el 2026-12-09 |
| `async-anthropic` | MIT | Anthropic, mantenida por la comunidad | 0.7.0 el 2026-11-30 |

- **Todavía no hay un crate oficial de Anthropic.** La documentación de Claude Platform enumera SDKs de cliente para Python, TypeScript, C#, Go, Java, PHP y Ruby. El nombre de crate `anthropic` se transfirió a Anthropic: su release 0.0.9 del 2026-12-03 solo marca el antiguo SDK no oficial como obsoleto y dice que las versiones futuras las publicará Anthropic. Esto puede cambiar en cualquier momento, así que se vuelve a comprobar cuando se escriba el adaptador.
- **El mismo peso en todas partes.** Los manifiestos de `genai`, `async-openai` y `ollama-rs` enumeran todos `tokio`, `reqwest` y `rustls`. Las bibliotecas se diferencian en amplitud y no en peso, así que el tamaño no resuelve la cuestión.
- **Evoluciona rápido.** `genai` publicó 0.7.6, 0.7.7 y 0.8.0-alpha.1 entre el 2026-11-28 y el 2026-12-03. Un adaptador sobre un formato de transmisión es pequeño y cambia cuando el proveedor cambia el formato. Adoptar una biblioteca traslada ese trabajo al calendario de releases de otra persona.
- **La auditoría necesita lo que viaja por la red.** El registro de auditoría guarda lo que se envió y se recibió ([procedencia y auditoría](agent-runtime.md#provenance-and-audit)), y las bibliotecas que normalizan a todos los proveedores pueden ocultar parte de ello. Es una consideración de diseño y no se ha medido.

La evidencia se inclina hacia adaptadores delgados detrás del trait de proveedor, sobre un único cliente HTTP, para las interfaces compatibles con OpenAI y la de Anthropic, y hacia el AWS SDK para Bedrock detrás de una feature opcional, porque no vale la pena reimplementar la firma de solicitudes. `genai` es la alternativa de respaldo si el calendario obliga a adoptarlo, y seguiría detrás del mismo trait. `rig-core` se solapa con el harness que construye Sysora, así que encaja mal como dependencia. El ADR sobre adaptadores de proveedores toma la decisión.

### El Model Context Protocol {#the-model-context-protocol}

- **El SDK oficial de Rust.** `rmcp`, en `modelcontextprotocol/rust-sdk`, está en la 3.13.0 (2026-12-09). Su README declara compatibilidad con la revisión estable 2026-07-28 de la especificación y con la 2025-11-25 y anteriores, con los transportes stdio y streamable HTTP y compatibilidad con OAuth. crates.io indica Apache-2.0. El archivo de licencia describe una transición de MIT a Apache-2.0: las nuevas contribuciones son Apache-2.0, y las contribuciones cuyos autores no han aceptado relicenciar siguen siendo MIT. Ambas son compatibles con Apache-2.0, y ambas exigen conservar sus avisos.
- **La revisión 2026-07-28.** Su changelog elimina las sesiones a nivel de protocolo y el encabezado `Mcp-Session-Id`, de modo que el protocolo no tiene estado, y elimina `ping`, `logging/setLevel` y `notifications/roots/list_changed`. Un cliente escrito para la 2025-11-25 necesita cambios.
- **Lo que dice la especificación sobre la confianza.** Los clientes deben tratar las anotaciones de herramientas como no confiables a menos que provengan de servidores confiables, y un servidor debe comprobar que un token de acceso se emitió para él como audiencia (RFC 8707).

El registro público de ataques a clientes y servidores MCP, con cada entrada releída en su fuente:

| Clase | Registro |
|---|---|
| Un servidor envenena la descripción de una herramienta, o la cambia después de la aprobación | Notificación de Invariant Labs del 2025-04-01 |
| Una configuración de confianza cambia después de la aprobación | CVE-2025-54136, Cursor: ejecución persistente de código mediante un archivo de configuración en un repositorio compartido. CVSS 7,2 según el aviso, 8,8 en el NVD |
| Un servidor malicioso ataca a su cliente | CVE-2025-6514, `mcp-remote`: inyección de comandos desde la URL del endpoint de autorización. CVSS 9,6 |
| Una herramienta para desarrolladores sin autenticación | CVE-2025-49596, MCP Inspector antes de la 0.14.1: ejecución remota de código porque el cliente y el proxy no se autenticaban. CVSS 9,4 (v4.0) |
| Un servidor de referencia que sale de su directorio | CVE-2025-53109, servidor Filesystem: acceso a archivos no previstos mediante symlinks. CVSS 7,3 (v4.0) |
| Revisión | [arXiv 2603.22489](https://arxiv.org/abs/2603.22489) (2026-03-23), modelado de amenazas de la inyección de prompts con envenenamiento de herramientas |

Los insumos de diseño para un proveedor de herramientas se desprenden de ese registro. Aplica un hash al nombre, la descripción, el esquema y las anotaciones de la herramienta cuando se apruebe un servidor, y pon el servidor en cuarentena cuando cambie cualquiera de ellos. No apruebes nunca de forma automática, y muestra el comando exacto de un servidor stdio. Trata las anotaciones, las descripciones y los resultados como datos no confiables. Ejecuta los servidores stdio en un sandbox, da a cada servidor sus propias credenciales y no reenvíes nunca un token a otro servicio. Limita el tiempo y el tamaño de la salida, y audita cada llamada. La propuesta es usar `rmcp` detrás de un trait de Sysora que haga cumplir estas reglas, y no exponer ningún servidor MCP por HTTP a menos que un caso de uso lo requiera.

### Harnesses de agentes de código {#coding-agent-harnesses}

| Harness | Licencia, lenguaje | Qué describe la documentación | Adoptado |
|---|---|---|---|
| Codex CLI | Apache-2.0, Rust | Modos de sandbox (read-only, workspace-write, danger-full-access) separados de la política de aprobación. En Linux, un programa auxiliar usa bubblewrap para el aislamiento del sistema de archivos y de los namespaces y seccomp para las llamadas al sistema, establece `no_new_privs` y bloquea `io_uring` y `AF_VSOCK`. Las reglas de comandos se escriben en Starlark, deciden entre permitir, preguntar o prohibir, y gana la coincidencia más restrictiva | El sandbox separado de las aprobaciones, reglas como datos, gana la coincidencia más restrictiva |
| mini-swe-agent | MIT, Python | `bash` es la única herramienta, cada acción es una llamada a un subproceso, y el historial es una lista lineal de mensajes que también es la trayectoria. El README afirma más del 74% en SWE-bench Verified, una cifra del proveedor | Un bucle mínimo y una transcripción que admite replay |
| OpenHands | MIT, Python y TypeScript | Conversaciones persistidas y un condensador de contexto que resume los turnos más antiguos | Un log de eventos y un condensador |
| Goose | Apache-2.0, Rust | Modos de aprobación autónomo, manual e inteligente, y compactación automática al 80% del límite de tokens o a los 225.000 tokens, lo que ocurra primero | Componentes en Rust |
| Aider | Apache-2.0, Python | Un mapa del repositorio y un commit de git por cada cambio. Último push el 2026-05-22 | El mapa del repositorio y la facilidad para deshacer cambios |
| Claude Code | Propietario | Reglas de permisos evaluadas en el orden denegar, preguntar, permitir, hooks que se ejecutan alrededor de las llamadas a herramientas, y un sandbox opcional para comandos de shell en Linux construido sobre bubblewrap | Precedencia de denegar primero |

OpenCode (MIT) y Cline (Apache-2.0), ambos en TypeScript, están activos y no se estudiaron más allá de sus licencias y su actividad. Roo Code se archivó el 2026-05-15 y no es una fuente de diseño.

Los benchmarks requieren cuidado:

- **SWE-bench Verified.** Los datos del leaderboard enumeran 180 entradas. La mejor tiene un 79,2%, y la entrada más reciente es del 2026-02-26. OpenAI dejó de evaluarlo: una auditoría de un subconjunto del 27,6% de los problemas que los modelos a menudo no lograban resolver encontró que al menos el 59,4% tenía pruebas defectuosas que rechazan soluciones correctas, y el conjunto está, en sus palabras, cada vez más contaminado. Un artículo se pregunta si el benchmark mide la capacidad del agente o la memoria del modelo ([arXiv 2512.10218](https://arxiv.org/abs/2512.10218)).
- **Modelos pequeños.** Entre las entradas cuyos nombres de modelo indican un tamaño de 8B o menos, la mejor tiene un 23,2% (MCTS-Refine-7B, no verificada por los mantenedores). Las entradas construidas sobre Qwen3-Coder-30B-A3B-Instruct, un modelo mixture-of-experts con 30B de parámetros en total, puntúan entre un 51,6% y un 60,4%, y ninguna de las tres está verificada por los mantenedores. Buscar tamaños en los nombres es una heurística.
- **Tareas nuevas.** SWE-rebench y SWE-bench-Live publican tareas más recientes y están menos expuestos a la memorización. Sus puntuaciones no se copian aquí porque cambian.

Por eso el plan no asume que un modelo local pequeño pueda reparar un repositorio de principio a fin. El modelo del Coder se elige mediante la configuración del proveedor, y un modelo local pequeño es útil primero para pasos acotados, como localizar código ([E13](research-plan.md#e13-code-localization-from-runtime-evidence)). E14 y E15 informan resultados por tamaño de modelo y comparan con un modelo alojado, y sus criterios de aceptación ya lo dicen.

### Aislar el código que ejecuta el Coder {#isolating-the-code-that-the-coder-runs}

| Mecanismo | Qué limita | Requiere | Leído el 2026-12-11 |
|---|---|---|---|
| Landlock | El acceso al sistema de archivos y, desde la ABI 4, TCP. No filtra llamadas al sistema | Un proceso sin privilegios. La versión de la ABI depende del kernel, así que el proceso detecta lo que ofrece el kernel en ejecución. Landlock llegó por primera vez en Linux 5.13 | El crate `landlock` 0.4.8 del 2026-11-20, MIT OR Apache-2.0 |
| seccomp | Llamadas al sistema | Un proceso sin privilegios que ha establecido `no_new_privs` | `seccompiler` 0.5.0 del 2025-03-07, Apache-2.0 OR BSD-3-Clause |
| bubblewrap | Namespaces de mount, PID, red e IPC | Namespaces de usuario sin privilegios | Un programa LGPL-2.1 que Sysora ejecutaría y no enlazaría. Su README dice que no es un sandbox completo y listo para usar. Aviso de seguridad GHSA-pxhw-h44j-8pfx (CVE-2026-87766, CVSS 8,8, 2026-08-26): un symlink traversal mientras se preparaba el sandbox permitía escrituras fuera de él, corregido en la 0.12.0. Un segundo aviso del 2026-04-23 cubre el modo setuid |
| Namespaces de usuario sin privilegios en Ubuntu | No es un límite sino un requisito previo de las filas anteriores | Ubuntu 24.04 los restringe por defecto mediante AppArmor, así que hace falta un perfil | Qualys informó tres bypasses el 2025-03-27 y nueve vulnerabilidades de AppArmor (CrackArmor) el 2026-03-12 |
| gVisor | Un kernel en espacio de usuario entre la carga de trabajo y el kernel del host | `runsc` | Un informe técnico del 2026-12-08 describe cuatro fallos encadenados que permitían a una imagen de contenedor hostil ejecutar código como root del host. Las notas de release del proyecto indican qué release los corrigió |
| Firecracker, Cloud Hypervisor | Invitados virtualizados por hardware que no comparten el kernel del host | KVM | Ambos han publicado avisos de seguridad de alta gravedad: dos para Firecracker y tres para Cloud Hypervisor, todos en 2026 |

Los límites de recursos corresponden a cgroups v2, que se puede delegar a un servicio sin privilegios. Los valores de `rlimit` por proceso no bastan: `RLIMIT_NPROC` cuenta por usuario real y no se aplica a los procesos privilegiados, así que `pids.max` es el control para el número de procesos.

Una propuesta de niveles, que se decidirá en el ADR sobre backends de sandbox:

| Nivel | Trabajo | Aislamiento |
|---|---|---|
| 0 | Análisis de solo lectura | Landlock con reglas de solo lectura, seccomp, `no_new_privs`, límites de un scope de servicio, sin red y sin privilegios |
| 1 | Pruebas de un repositorio no confiable | bubblewrap o Podman rootless con namespaces de usuario, PID y red, una raíz de solo lectura, únicamente un workspace con permiso de escritura, seccomp, límites de cgroup y egress a través de un proxy con lista de permitidos. Donde los namespaces de usuario están bloqueados, Landlock y seccomp, y el informe lo indica |
| 2 | Binarios hostiles | Una microVM con una imagen desechable y sin mounts del host. Un contenedor que dependa solo de namespaces de usuario no es suficiente |

Sysora detecta la ABI de Landlock y la disponibilidad de namespaces de usuario al arrancar, y rechaza el trabajo que necesite más aislamiento del que encuentra.

### Motores de políticas y defensas contra la inyección {#policy-engines-and-defenses-against-injection}

- **Lenguajes de políticas.** `cedar-policy` 4.15.0 (Apache-2.0) deniega por defecto, y una política de prohibición anula cualquier permiso (según su documentación). El artículo de sus autores ([arXiv 2403.04651](https://arxiv.org/abs/2403.04651), 2024-03-07) describe un lenguaje diseñado para ser ergonómico, rápido, seguro y analizable, y reporta benchmarks que son mediciones del proveedor de una versión anterior. OPA está escrito en Go, y `regorus` 0.15.0, de Microsoft, es un evaluador en Rust para su lenguaje. `starlark` 0.14.3 (Apache-2.0) es el lenguaje de las reglas de comandos de Codex, y `cel` 0.16.1 (MIT) implementa el Common Expression Language. Los enums tipados de Rust no necesitan dependencia, y las entradas de decisión del ejecutor son pocas: la herramienta, la ruta, la red y las etiquetas de los datos involucrados.
- **Defensas contra la inyección.**

| Idea | Fuente | Uso en Sysora |
|---|---|---|
| Nunca combinar datos privados, contenido no confiable y una vía para comunicarse con el exterior | Willison, "The lethal trifecta" (2025-06-16) | Una barrera determinista que rechaza o pregunta cuando una sesión llegaría a reunir los tres |
| A lo sumo dos de estas: entrada no confiable, acceso a sistemas sensibles o a datos privados, y capacidad de cambiar el estado o de comunicarse con el exterior | Meta, "Agents Rule of Two" (2025) | La misma barrera. Necesita etiquetas de procedencia en los elementos de contexto |
| Patrones de diseño que impiden que una entrada no confiable desencadene acciones con consecuencias, como planificar y luego ejecutar | Beurer-Kellner et al., [arXiv 2506.08837](https://arxiv.org/abs/2506.08837) (2025-06-10) | Planificar y luego ejecutar en las investigaciones: el plan se fija antes de leer evidencia no confiable |
| Rastrear el flujo de datos y aplicar la política en las llamadas a herramientas | CaMeL, [arXiv 2503.18813](https://arxiv.org/abs/2503.18813): 77% de las tareas de AgentDojo resueltas con seguridad demostrable, frente al 84% de un sistema sin defensa | Un insumo de diseño: etiquetas y política en el punto de llamada. El diseño completo, en el que un modelo escribe un programa que ejecuta un intérprete, es un sistema de investigación |
| Detectar texto inyectado | OWASP LLM01:2025: no está claro si existen métodos de prevención infalibles | Solo telemetría, nunca una barrera |
| Limitar la funcionalidad, los permisos y la autonomía | OWASP LLM06:2025, Agencia Excesiva | Herramientas tipadas y concesiones, como en el [motor de herramientas](agent-runtime.md#tool-engine) |

La evidencia se inclina primero hacia reglas tipadas en Rust, con reglas de prefijo de comando en un archivo de datos al estilo de Codex, y hacia un lenguaje existente como Cedar solo si los operadores tienen que escribir y analizar las políticas ellos mismos. También se inclina hacia etiquetas de procedencia, una barrera para la trifecta y la Regla de los Dos, y planificar y luego ejecutar en las investigaciones. CaMeL aporta ideas al diseño y no es una dependencia. El ADR sobre el lenguaje de políticas toma la decisión.

### Qué toma, qué evita y qué deja sin verificar esta sección {#what-this-section-takes-avoids-and-leaves-unverified}

- **Adoptado.** Un sandbox separado de las aprobaciones, reglas como datos en las que gana la coincidencia más restrictiva, una transcripción que admite replay como trayectoria, un condensador y un log de eventos, precedencia de denegar primero y etiquetas de procedencia con una barrera determinista.
- **Evitado.** Una puntuación de riesgo asignada por un modelo o un detector de inyección como única barrera, un servidor de herramientas activado por defecto, los prompts de aprobación como único control, un framework de agentes como dependencia del harness, y una firma de solicitudes reimplementada.
- **No verificado.** Si alguna cláusula de algún proveedor se aplica a Sysora. El comportamiento de las bibliotecas, que se leyó en READMEs y manifiestos y no se ejecutó. Las puntuaciones en Multi-SWE-bench, SWE-rebench y SWE-bench-Live. Las vulnerabilidades de Landlock del lado del kernel. Las licencias por archivo de Cloud Hypervisor. El funcionamiento rootless de Firecracker y Cloud Hypervisor. La numeración de la lista OWASP de 2026.
