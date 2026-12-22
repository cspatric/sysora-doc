# Nombres y disponibilidad {#naming-and-availability}

Esta página registra si el nombre Sysora, y los nombres que derivan de él, pueden usarse para paquetes, una organización y un dominio, y qué más lleva ya ese nombre. Responde a una cuestión abierta de la [hoja de ruta](roadmap.md#open-questions).

> Estas son consultas hechas el 2026-12-11 en registros y sitios web públicos. La disponibilidad cambia cada hora. Una consulta a un registro no dice nada sobre las marcas, y esta página no es asesoramiento legal.
>
> Desde las consultas, el 2026-12-14, el proyecto publicó la preversión `0.1.0-alpha.1`: los paquetes npm `sysora`, `@sysora/cli-linux-x64` y `@sysora/cli-linux-arm64`, la imagen `ghcr.io/cspatric/sysora` y un release de GitHub. Esos nombres de npm ahora los ocupa el proyecto. Los demás resultados de abajo no han cambiado, y la búsqueda de marcas no se ha hecho.

## Resumen {#summary}

| Dónde | Resultado |
|---|---|
| crates.io | El nombre `sysora` y diez nombres `sysora-*`, entre ellos nueve de los diez crates del workspace, estaban libres el 2026-12-11. `sysora-prompt`, el décimo crate, se agregó después y no se ha comprobado |
| npm | `sysora`, `sysora-cli`, `@sysora/sdk` y `@sysora/cli` estaban libres el 2026-12-11. No se pudo determinar si existía el scope `@sysora`. Desde el 2026-12-14 el proyecto publica `sysora` y dos paquetes en el scope `@sysora` |
| PyPI | `sysora` y `sysora-ml` están libres |
| Hugging Face | Ninguna cuenta u organización llamada `sysora`, y ningún modelo bajo ese autor |
| Docker Hub | Ninguna organización, usuario ni repositorio `sysora/hub` |
| GitHub | `github.com/sysora` está ocupado, por una cuenta personal creada en 2020 que tiene un repositorio público |
| Dominios | `sysora.com`, `.dev`, `.org`, `.ai`, `.app`, `.net`, `.com.br` y `.io` están todos registrados |
| Otros productos | Al menos tres productos o negocios no relacionados usan el nombre Sysora, uno de ellos para un software que se ejecuta en Linux |
| Marcas | No se han buscado |

Los nombres libres son una ventana de oportunidad, no un derecho. Nadie los guarda para el proyecto hasta que este los publique o los reserve.

## Registros de paquetes {#package-registries}

Cómo se comprobó: la API pública de cada registro, en la que un 404 significa que no existe tal paquete, usuario u organización, y una búsqueda del nombre.

| Registro | Nombres comprobados | Resultado |
|---|---|---|
| crates.io | `sysora`, `sysora-core`, `sysora-agent`, `sysora-cli`, `sysora-telemetry`, `sysora-event-engine`, `sysora-collectors`, `sysora-cloud`, `sysora-host`, `sysora-models`, `sysora-observers` | Todos libres. Una búsqueda de `sysora` no devuelve nada. `sysora-prompt` no está en esta lista: el crate se agregó después de las consultas, y su nombre no se ha comprobado |
| npm | `sysora`, `sysora-cli`, `@sysora/sdk`, `@sysora/cli` | Libres el 2026-12-11. Una búsqueda de `sysora` no devolvió nada. La página de la organización está bloqueada para solicitudes automatizadas, así que podría haber existido un scope `@sysora` sin ningún paquete dentro. El proyecto publicó `sysora`, `@sysora/cli-linux-x64` y `@sysora/cli-linux-arm64` el 2026-12-14 |
| PyPI | `sysora`, `sysora-ml` | Libres |
| Hugging Face | `sysora` como usuario u organización | Libre |
| Docker Hub | Organización `sysora`, usuario `sysora`, repositorio `sysora/hub` | Libre |

Las publicaciones previstas que dependen de estos nombres son los crates de Rust, el paquete npm `sysora` y su SDK, los modelos y datasets en Hugging Face, y la imagen del Hub. El workspace tiene hoy diez crates y cada uno se convierte en un nombre de crates.io si se publica. Se comprobaron nueve de ellos, y `sysora-prompt` no. Los nombres de crate que todavía no hacen falta, como `sysora-hub` y `sysora-harness`, no se comprobaron.

Publicar un placeholder para reservar un nombre es una acción pública que alguien tiene que decidir realizar. No se hace aquí.

## GitHub {#github}

El repositorio está en `github.com/cspatric/sysora`, que no se ve afectado. El nombre de cuenta `sysora` corresponde a una cuenta personal que ya está ocupada, así que una organización con ese nombre no está disponible. Nombres candidatos para la organización que estaban libres el 2026-12-11: `sysora-project`, `sysora-oss`, `sysoraproject`, `sysora-io` y `sysora-labs`. `sysora-dev` está ocupado. Pasar a una organización es opcional y no hace falta mientras haya un solo repositorio ([ADR 0005](adr/0005-single-monorepo-under-apache-2-0.md)).

## Dominios {#domains}

Todos los dominios comunes están registrados. Se obtuvo una página de cada uno para ver para qué se usa el nombre.

| Dominio | Qué sirve |
|---|---|
| sysora.io | Una consultora de soluciones empresariales, en español. El servicio habitual de consulta de registro lo reportó por error como no registrado, y el sistema de nombres de dominio y el servicio del propio registro muestran que está registrado |
| sysora.app | Un producto llamado Sysora Office Kit, anunciado para Windows, Ubuntu y Linux, y macOS |
| sysora.com.br | Un producto brasileño de clientes, agenda y mensajería |
| sysora.dev | Un sitio no relacionado |
| sysora.org | Una página titulada "Home" |
| sysora.com, sysora.ai, sysora.net | Registrados, sin título de página |

El proyecto no necesita un dominio para funcionar. Si se quiere uno, una variante como `sysora-project.org` tiene que comprobarse por separado, y no se consultó nada sobre ella.

## Otros productos con el nombre {#other-products-with-the-name}

La misma palabra la usan un producto de software para Windows, Linux y macOS, una herramienta empresarial brasileña y una consultora. Ninguno de ellos es software de observabilidad, y el de Linux es el que con más probabilidad causará confusión en los gestores de paquetes y en los resultados de búsqueda. Si esto es un problema es una cuestión legal y de marketing, y no de ingeniería.

## Marcas {#trademarks}

No se hizo ninguna búsqueda de marcas. Una búsqueda adecuada abarca las clases de software y de software como servicio (9 y 42), las jurisdicciones donde se distribuirá el proyecto, y nombres y grafías similares, al menos en estas bases de datos:

- el registro brasileño (INPI), si el proyecto se va a distribuir en Brasil;
- el registro de Estados Unidos (USPTO);
- el registro de la Unión Europea (EUIPO);
- la base de datos global de marcas de la OMPI.

Encarga la búsqueda a una persona calificada antes del primer release público, junto con la revisión de licencias de los [modelos de terceros](third-party-models.md).

## Opciones {#options}

| Opción | A favor | En contra |
|---|---|---|
| Mantener Sysora y reservar los nombres restantes en los registros | Sin costo de cambio de nombre, y los nombres de npm ya los usa el proyecto | El nombre de cuenta de GitHub y todos los dominios comunes están ocupados, tres productos no relacionados comparten el nombre, y se desconoce la situación de la marca |
| Mantener el nombre del repositorio y distribuir bajo un nombre calificado, como `sysora-agent`, en los registros | Evita confusión en la búsqueda de paquetes | Sigue compartiendo la palabra |
| Elegir otro nombre | Cambiar de nombre cuesta menos cuantas menos personas usan la preversión | Los paquetes de npm y la imagen de la preversión tienen que marcarse como obsoletos y reemplazarse, se pierde el trabajo ya hecho con el nombre, y un nombre nuevo necesita las mismas comprobaciones |

**Recomendación.** La primera preversión salió el 2026-12-14, antes de la búsqueda de marcas, así que cambiar el nombre ahora cuesta más que hace unos días. Haz la búsqueda ahora y decide entre mantener o cambiar el nombre según su resultado. Si el nombre se queda, reserva los nombres de crates.io y de Hugging Face cuando el proyecto esté listo para mantenerlos, y no antes.
