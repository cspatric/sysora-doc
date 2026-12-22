# Política de seguridad {#security-policy}

## Versiones admitidas {#supported-versions}

Sysora aún no ha llegado a la versión 1.0. Hasta entonces, solo se admite el último commit de la rama `main`. No se hace backport de las correcciones a commits, tags ni releases anteriores.

| Versión | Admitida |
| --- | --- |
| El último `main` | Sí |
| Cualquier otra | No |

## Qué hace Sysora hoy {#what-sysora-does-today}

Estos hechos definen la superficie de ataque con la que se evalúa un reporte.

- El agente es de solo lectura. Lee `/proc`, `/sys` y la jerarquía de cgroup v2, y escribe únicamente sus propios registros (en stdout y, de forma opcional, en un archivo rotativo), sus logs y su archivo de estado.
- No abre ningún puerto ni hace ninguna llamada de red.
- No necesita ninguna capacidad y se ejecuta como un usuario sin privilegios.
- Una configuración opcional, `collectors.cgroup.names`, está desactivada por defecto. Cuando se activa, el agente envía una solicitud de lectura al socket Unix del runtime de contenedores. Eso no abre ningún puerto ni hace ninguna llamada de red, pero el permiso para abrir un socket de Docker equivale a ser root en el host.
- No existen funciones de remediación. Sysora no puede reiniciar un servicio, cambiar una configuración ni ejecutar un comando en un host.
- Los componentes que la documentación describe como propuestas, como el Hub, el transporte autenticado y el Reasoner, no están implementados.

## Cómo reportar una vulnerabilidad {#reporting-a-vulnerability}

No abras un issue, un pull request ni una discusión públicos ante una posible vulnerabilidad.

Repórtala de forma privada con la función de reporte privado de vulnerabilidades de GitHub:

1. Abre la pestaña Security del repositorio en https://github.com/cspatric/sysora/security.
2. Elige **Report a vulnerability**.
3. Describe el problema y envía el formulario.

Detalles útiles:

- la versión o el commit (`sysora version`) y cómo se ejecuta: paquete npm, binario de release, servicio systemd, contenedor o DaemonSet de Kubernetes
- los pasos o la prueba de concepto que reproducen el problema
- el impacto tal como lo entiendes y, si tienes alguna, una corrección sugerida

Si el formulario no está disponible para ti, abre un issue público que diga solo que necesitas un canal privado para un reporte de seguridad, sin ningún detalle técnico, y un mantenedor te responderá ahí.

## Alcance {#scope}

Dentro del alcance:

- el binario `sysora` y los crates de este repositorio: agente, recolectores, observadores, motor de eventos, modelos, detección de nube y de host, y la línea de comandos
- las comprobaciones de integridad del paquete de modelos: cualquier forma de cargar un archivo de modelo que no pase la comprobación del digest SHA-256, de eludir el presupuesto de memoria o de hacer que el parser de un manifiesto o de un archivo de pesos se comporte de forma incorrecta
- el launcher de npm y los scripts que preparan y publican los paquetes de npm
- la imagen de contenedor, los manifiestos de Kubernetes y la unit de systemd, incluido el refuerzo de seguridad que no surte efecto o las configuraciones que otorgan más acceso del necesario
- los workflows de `.github`, por ejemplo la inyección de scripts, los permisos de token demasiado amplios o cualquier cosa que pueda manipular un artefacto de release

El DaemonSet comparte los namespaces de PID y de red del nodo y monta el sistema de archivos del nodo en solo lectura para poder observarlo. Es intencional: un reporte debería mostrar un acceso que vaya más allá de ese.

Fuera del alcance:

- funciones que aún no existen, incluidos el Hub, el transporte autenticado, la remediación y el Reasoner
- vulnerabilidades en dependencias de terceros a las que Sysora no llega: repórtalas al proyecto original y avísanos si un release distribuye una versión afectada
- problemas que requieren un atacante que ya sea root en el host, o que ya pueda cambiar el archivo de configuración, el paquete de modelos junto con su manifiesto o el archivo de la unit
- denegación de servicio causada por una configuración que escribió el administrador
- reportes de escáneres automáticos sin un impacto demostrado, ingeniería social y ataques físicos

## Integridad de los releases {#release-integrity}

Las preversiones se publican en GitHub, en `ghcr.io` y en npm. El workflow de release publica cada archivo comprimido con un archivo SHA-256 y no firma nada, así que el checksum detectaría una descarga corrupta, pero no demostraría quién publicó el archivo.

## Metas de respuesta {#response-targets}

Son metas, no promesas. Sysora es un proyecto pequeño y los tiempos de respuesta pueden retrasarse.

| Paso | Meta |
| --- | --- |
| Acusar recibo del reporte | 5 días hábiles |
| Confirmar o rechazar el reporte y calificar su gravedad | 10 días hábiles |
| Corregir o mitigar un problema confirmado | 90 días, antes en los problemas graves |

Te mantendremos al tanto mientras trabajamos en ello, te daremos crédito en el aviso de seguridad, salvo que prefieras que no se mencione tu nombre, y publicaremos el aviso cuando haya una corrección disponible. Te pedimos que mantengas los detalles en privado hasta entonces, y como máximo durante 90 días después del reporte. Si una corrección necesita más tiempo, lo diremos y acordaremos una fecha contigo.

## Puerto seguro {#safe-harbor}

Consideramos autorizada la investigación hecha de buena fe y dentro de esta política, y no emprenderemos ni apoyaremos acciones legales contra ella. Buena fe significa:

- solo haces pruebas en sistemas que son tuyos o que tienes permiso para probar
- accedes solo a los datos necesarios para demostrar el problema, y no modificas, eliminas ni compartes datos que no son tuyos
- no degradas el servicio de terceros, y no usas ingeniería social
- reportas con prontitud y mantienes los detalles en privado hasta que se publique el aviso de seguridad

Esta es una declaración de intenciones de los mantenedores, no un contrato. Cubre solo este proyecto: no autoriza pruebas contra GitHub, los registries de contenedores, los proveedores de nube ni ningún otro tercero, y no los obliga.
