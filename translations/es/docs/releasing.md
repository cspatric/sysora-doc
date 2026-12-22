# Publicación de versiones {#releasing}

Cómo una versión de Sysora llega de `main` a GitHub, `ghcr.io` y npm. Sigue lo que hizo el primer release, `v0.1.0-alpha.1`, y dice qué partes todavía no se han ejecutado.

Un release tiene una sola versión. El `version` de `[workspace.package]` en `Cargo.toml` es también la versión de los tarballs, del tag de la imagen y de los tres paquetes de npm. Una versión con guion, como `0.1.0-alpha.2`, es una preversión: GitHub marca el release como preversión, y npm la publica bajo el dist-tag `next`.

## Qué produce un release {#what-a-release-produces}

| Artefacto | Dónde | Hecho por |
| --- | --- | --- |
| Un tarball y un archivo `.sha256` para `x86_64-unknown-linux-musl` y para `aarch64-unknown-linux-musl` | El release de GitHub del tag | Los jobs `build` y `release` |
| La imagen `ghcr.io/cspatric/sysora:<version>` para `linux/amd64` y `linux/arm64` | `ghcr.io` | El job `image` |
| Los paquetes `sysora`, `@sysora/cli-linux-x64` y `@sysora/cli-linux-arm64` | npm | El job `npm`, o un mantenedor a mano |

En la primera ejecución, `verify` tardó 0,1 minutos, cada build nativo cerca de un minuto, `release` 0,3 minutos y el job `image` 14,5 minutos, porque la mitad arm64 se compila bajo emulación. El workflow tardó 15,5 minutos, y el job `npm` se omitió.

## Pasos {#steps}

### 1. Preparar la versión en un pull request {#1-prepare-the-version-in-a-pull-request}

Crea la rama `chore/release-<version>` a partir de un `main` actualizado y haz estos cambios, un commit para cada uno:

1. Define `version` en `[workspace.package]` de `Cargo.toml` y ejecuta `cargo update --workspace` para que `Cargo.lock` lo siga.
2. Cierra la versión en `CHANGELOG.md`: renombra `[Unreleased]` a `[<version>] - <date>`, pon un `[Unreleased]` vacío encima y actualiza las referencias de enlaces al final del archivo.
3. Actualiza los lugares que describen la versión actual: el `newTag` de la imagen en `deploy/kubernetes/kustomization.yaml`, la línea de estado y los párrafos de instalación de `README.md`, el tag de los ejemplos de contenedor de `docs/deployment.md` y la versión de `docs/cli.md`. `grep -rn "<old version>" --exclude-dir=.git --exclude-dir=target .` lista los candidatos. Deja los que describen un release pasado, que están en `docs/distribution.md`, la hoja de ruta, el análisis de brechas, el changelog y los literales de las pruebas.

El CI ejecuta el formato, clippy, las pruebas, la compilación de la documentación, la versión mínima de Rust, `cargo-deny`, las comprobaciones de Python y las pruebas de npm en el pull request. Para ver el mismo resultado antes de hacer el push, ejecuta `make lint`, `make test`, `make doc` y `make deny` ([Objetivos de make](../CONTRIBUTING.md#make-targets)). Haz el merge cuando el CI esté en verde.

### 2. Crear el tag {#2-tag}

Espera a que el CI pase en el commit de merge de `main`, luego crea el tag en ese commit y súbelo:

```console
$ git switch main && git pull --ff-only
$ git tag -a v<version> -m "v<version>"
$ git push origin v<version>
```

El push inicia el workflow `release`. Su primer job, `verify`, falla cuando el tag difiere de la versión de `sysora-cli`, o cuando `Cargo.lock` no concuerda con los manifiestos.

### 3. Seguir el workflow {#3-watch-the-workflow}

El orden es `verify`, luego `build` para las dos arquitecturas, luego `image` y `release` en paralelo, luego `npm`. Cada binario ejecuta `sysora version` una vez en un runner de su propia arquitectura antes de empaquetarse.

- Si `verify` o `build` falla, no se publica nada, porque todos los jobs posteriores los esperan. Corrige `main`, borra el tag con `git push --delete origin v<version>` y `git tag -d v<version>`, y crea el tag de nuevo.
- El release no espera a la imagen. Si `image` falla, el release de GitHub y sus tarballs existen, y el job que falló se puede volver a ejecutar solo.
- Si `release` falla, vuelve a ejecutarlo. Crea el release a partir de los artefactos de `build`.

### 4. Publicar en npm {#4-publish-to-npm}

El job `npm` se ejecuta solo cuando la variable de repositorio `NPM_PUBLISH` es `true`. Espera la aprobación del entorno `npm`, prepara los paquetes a partir de los tarballs del release y los publica con una declaración de procedencia. Eso requiere la configuración única de [Publicar en npm](distribution.md#publishing-to-npm). Este camino todavía no se ha ejecutado, así que **Verify** cada pantalla con la documentación actual de npm.

Sin esa configuración, publica a mano a partir de los tarballs del release, como hizo la primera versión. Los comandos están en la misma sección. `publish.js` espera a que cada paquete se sirva antes de publicar el siguiente. El primer paquete de `0.1.0-alpha.1` se sirvió unos dos minutos después de la subida, y npm pidió el segundo factor en esa subida. Mientras se procesa un paquete, el registry ya responde por su nombre con una versión provisional, `0.0.0-stage`, así que una respuesta para el nombre no demuestra que la versión se sirva: pide `<name>@<version>`.

### 5. Comprobar lo que se publicó {#5-check-what-was-published}

```console
$ sha256sum --check sysora-v<version>-x86_64-unknown-linux-musl.tar.gz.sha256
$ docker run --rm ghcr.io/cspatric/sysora:<version> version
$ docker run --rm ghcr.io/cspatric/sysora:<version> models list
$ npm view sysora@<version> version
```

Luego instala el launcher en un directorio vacío con `npm install sysora@next` y ejecuta allí `./node_modules/.bin/sysora doctor` y `./node_modules/.bin/sysora models list`. Desde `0.1.0-alpha.3`, los dos `models list` muestran los tres modelos de `sysora-trained`, y una lista que dice que no hay ningún paquete de modelos significa que el paquete se quedó fuera de la imagen o de los paquetes de plataforma.

### 6. Registrar el release {#6-record-it}

Actualiza los documentos que dicen qué está publicado: las líneas de estado de `README.md` y de [Distribución](distribution.md), y el elemento del release de la [hoja de ruta](roadmap.md).

## Lo que no se puede deshacer {#what-cannot-be-undone}

- Un número de versión en npm nunca se reutiliza. Una versión se puede despublicar dentro de las 72 horas si nada depende de ella, y después solo se puede declarar obsoleta.
- Los metadatos que el registry sirve para un paquete incluyen la dirección de correo electrónico de la cuenta que lo publicó. Elige la dirección que muestra la cuenta antes de la primera publicación de un paquete.
- Un tag que ha iniciado un release tiene archivos publicados. Borrar el tag no elimina el tag de imagen que subió el workflow, y el release de GitHub requiere el mismo cuidado, así que revisa ambos y elimina a mano lo que esté mal.
