# 0013. Plano del host, plano de inteligencia y plano de ejecución {#0013-host-plane-intelligence-plane-and-execution-plane}

- **Estado:** Propuesto
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

El agente v0.1 es pequeño por lo que deja fuera: no tiene runtime asíncrono, ni stack de HTTP o TLS, ni cliente de modelos, ni parser de código fuente. Ocupa unos 5 MiB residentes y 3,5 MB en disco, y el [ADR 0004](0004-host-model-memory-budget.md) y los [presupuestos](../budgets.md) están escritos en torno a eso.

La nueva dirección necesita mucho que no cabe ahí: proveedores de modelos con TLS y streaming, un harness con almacenamiento de sesiones, un motor de herramientas, inteligencia de código con parsers de sintaxis, un runner de sandbox para código no confiable, MCP en ambos sentidos y, más adelante, un ejecutor con privilegios. También exige que ese código se mantenga lejos de los lugares donde reside la autoridad. Incorporar todo eso al agente de cada host haría que cada máquina monitoreada cargara un cliente de modelos, un parser de código y un gran árbol de dependencias, y pondría las credenciales de los proveedores de modelos junto a un proceso que lee `/proc`.

## Decisión {#decision}

Vamos a dividir el sistema en tres planos, que son artefactos de build distintos y no solo módulos distintos.

1. **El plano del host** es el agente de cada host: recolectores, almacén, evaluadores, modelos compactos, el grafo de entidades, los agentes del host y sus probes tipados de solo lectura. No tiene proveedor de modelos, ni harness, ni parser de código, ni sandbox. Habla con el Hub mediante un protocolo tipado y estrecho.
2. **El plano de inteligencia** se ejecuta donde el operador elige: en el Hub, en una estación de trabajo o en un runner. Reúne proveedores, credenciales, el harness, el motor de herramientas, la inteligencia de código, el Coder y MCP. No tiene autoridad sobre la infraestructura. No puede ejecutar una acción en un host.
3. **El plano de ejecución** es el motor de políticas, el ejecutor y el runner de sandbox. Es pequeño, no lee texto de modelos y su lista de dependencias es cerrada.
4. Los planos solo se encuentran a través de dos crates: `sysora-protocol`, para registros y probes, y `sysora-tool`, para el trait de herramienta. [Módulos](../modules.md) lo convierte en crates, capas y reglas, y una prueba en CI las hace cumplir.
5. El binario del host tiene un presupuesto de dependencias y de tamaño que se comprueba en CI. Un cambio que haga crecer el binario requiere un ADR.

## Alternativas consideradas {#alternatives-considered}

- **Un único binario con todo detrás de feature flags, instalado en todas partes.** Rechazado como opción por defecto. Una flag quita código del build, pero el artefacto que instalaría la mayoría de los operadores seguiría siendo el grande, y la configuración segura dependería de que cada operador eligiera las flags correctas. Las features siguen existiendo dentro de cada plano para adaptadores opcionales.
- **Poner el harness en el agente del host para que cada host razone por su cuenta.** Rechazado. Multiplica las credenciales de modelos y el costo por host, rompe el presupuesto de consumo de recursos y convierte a un host comprometido en poseedor de acceso a los proveedores.
- **Un repositorio aparte por plano.** Rechazado por el [ADR 0005](0005-single-monorepo-under-apache-2-0.md). Los cambios en el protocolo y en las herramientas atraviesan los planos y pertenecen a un único pull request.
- **Un microservicio por componente.** Rechazado por prematuro. Los planos son procesos solo donde la autoridad o el consumo de recursos lo exigen.

## Consecuencias {#consequences}

- **Positivo:** el agente del host conserva su presupuesto y su pequeña superficie de ataque. Las credenciales de los proveedores y de los repositorios viven solo en el plano de inteligencia. El código que puede actuar sobre un sistema se puede revisar por separado, con una lista de dependencias que una prueba mantiene cerrada.
- **Negativo:** más artefactos que compilar, firmar, versionar y documentar, y un protocolo que mantener compatible entre versiones. Una funcionalidad que necesita ambos planos requiere antes un cambio en el protocolo.
- **Riesgos:** los dos planos divergen en lo que creen sobre una herramienta o un registro. Se mitiga con las pruebas de golden files en ambos contratos y con la versión del esquema en cada registro.
- **Seguimiento:** sigue abierto, en el [runtime del agente](../agent-runtime.md#open-questions), si los artefactos del host y los artefactos centrales comparten una sola línea de comandos con features o se entregan como programas separados. El protocolo de comunicación necesita su propio ADR antes de M10, como ya estaba previsto en el [índice de ADRs](README.md#planned).
