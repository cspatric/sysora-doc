# 0017. Nombres de contenedores a partir del socket del runtime, desactivado por defecto {#0017-container-names-from-the-runtime-socket-off-by-default}

- **Estado:** Propuesto
- **Fecha:** 2026-12-14
- **Responsables:** Propietario del proyecto

## Contexto {#context}

El recolector de cgroup etiqueta las series de un contenedor con la ruta de su scope, como `system.slice/docker-<64 hexadecimal digits>.scope`. Un hallazgo sobre ese scope nombra un identificador, y quien lo lee tiene que traducirlo con las herramientas propias del runtime. El identificador también cambia cada vez que el contenedor se crea de nuevo, así que una lista de rutas escrita a mano queda desactualizada después del siguiente despliegue. El recolector acepta `*` en un componente de la ruta, lo que encuentra los scopes nuevos, y deja los nombres sin resolver.

El nombre de un contenedor solo lo conoce el runtime. La ruta del cgroup y `/proc` llevan el identificador. Los archivos que el runtime guarda en su directorio de datos también llevan el nombre, pero su estructura pertenece al runtime y a su versión, y por defecto solo root puede leerlos.

El [ADR 0008](0008-cloud-native-agent-contract.md), punto 5, dice que el agente lee archivos y llama a `statvfs`, no hace ninguna llamada de red y no abre ningún puerto. El [CONTRIBUTING.md](../../CONTRIBUTING.md) pide un ADR antes de un cambio que abra una conexión de red. Una solicitud por un socket Unix no es una llamada de red, pero sí es una solicitud a otro proceso, respondida con la autoridad del socket. En Docker, el permiso para abrir su socket equivale a ser root en el host.

## Decisión {#decision}

Vamos a agregar una consulta opcional, `collectors.cgroup.names`, y a dejarla desactivada por defecto. Cuando está activada, el recolector de cgroup envía una única solicitud fija, `GET /containers/json`, por el socket Unix que indica `socket` (`/var/run/docker.sock` por defecto), y de la respuesta conserva solo el identificador y los nombres. La etiqueta `container` se agrega a las series de un scope al que el runtime le da nombre. La etiqueta `cgroup` se mantiene.

La consulta está acotada y no puede interrumpir la ronda:

- La solicitud es una constante. Ningún valor del host llega a ella, y no se envía ningún otro verbo ni ruta.
- Todo el intercambio tiene un plazo (`timeout`, 500 ms por defecto) y la respuesta está limitada a 4 MiB.
- Un nombre solo se acepta si coincide con `[A-Za-z0-9][A-Za-z0-9_.-]{0,127}`. Todo lo demás se ignora, porque la respuesta es una entrada no confiable.
- Se ejecuta en un solo hilo, y una consulta que todavía no ha regresado nunca se inicia dos veces.
- Los nombres se guardan en caché, y un contenedor que el runtime no listó solo se vuelve a consultar después de `retry` (30 s por defecto).
- Un fallo deja las series sin nombre y aparece como una nota en el recolector, con el motivo: el socket no existe, no se puede abrir, no respondió a tiempo o respondió otra cosa.

Esta es una excepción al punto 5 del ADR 0008 y a nada más en él. El agente sigue sin abrir ningún puerto, sin hacer ninguna llamada de red y sin escribir nada nuevo.

## Alternativas consideradas {#alternatives-considered}

- **Leer los archivos del runtime en el disco.** La estructura es privada de cada runtime y versión, las instalaciones rootless la guardan en otro lugar, y leerla exige el mismo privilegio que el socket, sin una interfaz que el runtime se comprometa a mantener.
- **Una tabla de identificadores y nombres en la configuración.** Necesita que un operador la mantenga, y queda desactualizada después del siguiente despliegue. Es también el tipo de mapeo predefinido que el proyecto evita.
- **Ejecutar el cliente de línea de comandos del runtime.** El ADR 0008 mantiene los subprocesos fuera del agente, la imagen necesitaría el cliente y el permiso del socket hace falta de todos modos.
- **La interfaz de runtime de contenedores o la API de Kubernetes.** Ambas necesitan credenciales y una conexión con un servidor. En Kubernetes, los nombres del pod, del namespace y del nodo ya vienen de la downward API, como decidió el ADR 0008. Los scopes con la forma `cri-containerd-<id>.scope` deliberadamente no se consultan.
- **Un proxy de filtrado delante del socket.** Limita lo que el agente podría pedir, y la guía de despliegue recomienda uno donde el socket no es aceptable. El agente no entrega ninguno.
- **Dejar todos los scopes sin nombre.** Esto sigue siendo lo que ocurre por defecto, y el operador traduce a mano.

## Consecuencias {#consequences}

- **Positivo:**
  - Los hallazgos y las series sobre un contenedor llevan su nombre, sin un mapeo que mantener.
  - Un host que no activa la opción queda sin cambios.
- **Negativo:**
  - **Activar la opción amplía lo que puede hacer un agente comprometido.** El agente normalmente se ejecuta sin privilegios y sin ninguna capacidad, y puede leer lo que su usuario puede leer. Con acceso al socket de Docker, puede pedirle cualquier cosa al runtime, y mientras la opción esté activada, el daño de un bug en el agente es root en el host. La documentación lo dice y recomienda un proxy de filtrado de solo lectura donde eso no sea aceptable.
  - La lista que responde el runtime también contiene el comando y las etiquetas de cada contenedor. El agente lee esa respuesta en memoria, conserva el identificador y los nombres, y descarta el resto. No escribe el resto en logs ni en registros.
  - La serie de un contenedor cambia de identidad una vez, cuando se conoce su nombre, y la nueva serie empieza sin el historial de la anterior.
  - Los nombres de contenedores pueden ser sensibles. Los registros los llevan, y no hay enmascaramiento.
  - Existe un hilo más mientras la opción está activada. Un connect a un socket cuyo backlog está lleno no tiene un timeout propio: la ronda deja de esperar al vencer el plazo, y el hilo puede quedar bloqueado. Esto se desprende del código y no se probó.
- **Seguimiento:**
  - Verificar y, hasta entonces, mantener marcados como Verify: la API compatible de Podman en un host real (solo la cubre un servidor falso), Podman rootless, el driver `cgroupfs` con un runtime real, containerd y CRI-O.
  - Verificar la opción bajo la unit de systemd reforzada, con `SupplementaryGroups=` y `DynamicUser=yes`. Solo se probó un usuario normal en el grupo `docker`, sin la unit.
  - Decidir si se publica una receta para un proxy de filtrado de solo lectura.
  - El propietario del proyecto decide si este ADR se acepta. Hasta entonces la opción sigue desactivada por defecto, y la consulta se puede quitar sin tocar el resto del recolector.
