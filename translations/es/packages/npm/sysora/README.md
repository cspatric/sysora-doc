# sysora {#sysora}

Sysora es un observador de solo lectura para hosts Linux. Lee procfs, sysfs y cgroup v2, conserva un historial acotado de cada serie y escribe hallazgos e incidentes como líneas JSON. No necesita OpenTelemetry Collector, Grafana, Prometheus ni acceso a la red.

Este paquete instala el comando `sysora`. El comando es un pequeño launcher de Node que inicia el binario nativo distribuido en un paquete de plataforma, `@sysora/cli-linux-x64` o `@sysora/cli-linux-arm64`. El binario está enlazado estáticamente, así que funciona igual en distribuciones glibc y musl.

## Instalación {#install}

```bash
npm install -g sysora
sysora init
sysora doctor
```

Mientras las versiones sean preversiones, pide la etiqueta `next`: `npm install -g sysora@next`.

`sysora init` hace unas preguntas sobre el host y escribe un archivo de configuración. Instalar no ejecuta ningún script, así que la configuración empieza cuando ejecutas `sysora`: sin argumentos, en una terminal, antes de que exista cualquier archivo de configuración, abre un menú que ofrece la configuración y una comprobación del host.

Requisitos: Linux en x86_64 o aarch64, y Node.js 20 o superior para el launcher. Instalar en otro sistema operativo falla con un error `EBADPLATFORM`.

Instalar no ejecuta ningún script y no descarga nada aparte de los paquetes de npm. No instales con `--omit=optional`: el binario nativo es una dependencia opcional, y el launcher se detiene con un mensaje que lo indica cuando falta.

## Uso {#use}

```bash
sysora snapshot
sysora run
sysora status
```

`sysora run` sigue funcionando hasta SIGINT o SIGTERM. El agente lee el archivo indicado por `--config` o `SYSORA_CONFIG`. Sin ninguno de los dos, lee el primer archivo que exista entre `$XDG_CONFIG_HOME/sysora/sysora.toml` o `~/.config/sysora/sysora.toml` (root nunca lo lee) y `/etc/sysora/sysora.toml`. Se ejecuta en modo de solo lectura y no ejecuta comandos en el host.

El launcher pasa sus argumentos al binario sin un shell. Pasa SIGHUP, SIGINT, SIGQUIT, SIGTERM, SIGUSR1, SIGUSR2 y SIGALRM al binario, y sale con el mismo código de salida, o termina con la misma señal. Los argumentos deben ser UTF-8 válido: Node los decodifica antes de que el launcher los vea, así que otros bytes llegan al binario como U+FFFD.

## Ejecutar como servicio {#running-as-a-service}

Ejecuta el binario nativo bajo un gestor de servicios, no el launcher.

- El launcher permanece residente junto al binario. Un launcher iniciado con Node 22.22.2 ocupó unos 44 MiB de memoria residente.
- Bajo `MemoryDenyWriteExecute=yes`, el ajuste de la unit reforzada del repositorio, Node se detiene al arrancar con un error fatal de V8.
- `nohup sysora run` no protege el binario de un hangup. El binario arranca con las disposiciones de señales por defecto, así que un SIGHUP ignorado no se hereda, y el launcher reenvía el SIGHUP que recibe.

Los tarballs del release y la imagen de contenedor llevan el binario sin Node. El paquete de plataforma que npm instala para el launcher contiene el mismo archivo.

## Modelos {#models}

El paquete de plataforma lleva el paquete de modelos `sysora-trained`: tres redes neuronales pequeñas, `nano-memory`, `nano-cpu` y `nano-io`, 69 KiB en total. El agente las carga al arrancar, junto con sus reglas estadísticas, sin ninguna descarga, y `sysora models list` las muestra. Necesitan el intervalo por defecto de 10 segundos, y el agente las rechaza con cualquier otro intervalo. Se entrenaron y se probaron con fallos inyectados en cuatro máquinas virtuales, no en hosts de producción. La ficha del modelo contiene los datos, los resultados y los límites: https://github.com/cspatric/sysora/blob/main/models/sysora-trained/README.md

Una configuración que define `models.dir`, o un paquete instalado en `/usr/share/sysora/models`, ocupa el lugar de este.

## Qué no incluye este release {#what-this-release-does-not-include}

La remediación, el Hub y el Reasoner todavía no existen.

## Documentación {#documentation}

- Comandos: https://github.com/cspatric/sysora/blob/main/docs/cli.md
- Configuración: https://github.com/cspatric/sysora/blob/main/docs/configuration.md
- Despliegue, incluidos systemd y Kubernetes: https://github.com/cspatric/sysora/blob/main/docs/deployment.md
- Código fuente e issues: https://github.com/cspatric/sysora

Licenciado bajo Apache-2.0.
