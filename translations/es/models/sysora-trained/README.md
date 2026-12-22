# sysora-trained {#sysora-trained}

Estado: **Implementado** como paquete; **solo evidencia del Lab**. En un host del Lab que quedó fuera del entrenamiento, `nano-memory` encuentra fugas de memoria que las reglas por defecto no detectan, y `nano-cpu` y `nano-io` encuentran los mismos fallos que las reglas, antes. Nada de lo que hay aquí demuestra que se trasladen a los hosts de producción, cuyas cargas de trabajo el Lab no tiene.

| Modelo | Dominio | Fallo que aprendió | Características | Ventana | Capas ocultas | Parámetros | Archivo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `nano-memory` | memory | memoria usada que sigue creciendo | `mem.used_percent` | 12 × 10 s | 128, 64 | 9985 | 40 KB |
| `nano-cpu` | cpu | todos los núcleos ocupados | `cpu.usage_percent`, `cpu.user_percent`, `cpu.system_percent`, `load.per_core_1m`, `pressure.some_stall_percent{resource="cpu"}` | 30 × 10 s | 32, 16 | 5377 | 22 KB |
| `nano-io` | storage | el disco saturado por lecturas directas y escrituras síncronas | `pressure.some_stall_percent{resource="io"}`, `pressure.full_stall_percent{resource="io"}`, `cpu.iowait_percent`, `cpu.procs_blocked` | 12 × 10 s | 32, 16 | 2113 | 9 KB |

Cada modelo es un perceptrón multicapa con una salida sigmoide. Cada uno necesita un agente que muestree cada 10 s, el valor por defecto. Los umbrales están en `manifest.toml`: 0,99 y 0,995 para `nano-memory`, 0,5 y 0,9 para los otros dos.

## Datos {#data}

El Lab ([hacer una ejecución](../../docs/evaluation.md#making-a-run)) se ejecutó en cuatro máquinas virtuales Ubuntu 24.04 de una sola estación de trabajo: dos con 2 núcleos y 4 GiB, dos con 4 núcleos y 6 GiB, kernel 6.8, información de presión activada, sin swap. Cada VM grabó 20 ejecuciones a 10 s: 5 de cada fallo (`memory-leak`, `cpu-burn`, `io-saturation`) y 5 sin ninguno, 80 ejecuciones en total. Una ejecución consta de 6 minutos de baseline, 5 de fallo y 3 de recuperación. Las VM se turnaron para que solo una a la vez saturara el disco compartido.

| Partición | Ejecuciones | Cuáles |
| --- | --- | --- |
| entrenamiento | 36 | VM 1 a 3, rondas 1 a 3 |
| validación | 24 | VM 1 a 3, rondas 4 y 5 |
| prueba | 20 | VM 4, todas las rondas |

Una ventana es positiva mientras hay un fallo activo del dominio del modelo, desde su inicio hasta su final; las ejecuciones de los otros fallos son negativas para él.

### Ejecuciones aumentadas para `nano-memory` {#augmented-runs-for-nano-memory}

Todas las fugas grabadas parten de entre el 5 y el 15% de la memoria en uso y crecen 40 puntos en 5 minutos, y nada en las ejecuciones grabadas hace crecer la memoria por un motivo benigno. Un modelo entrenado solo con ellas aprendió una subida desde un nivel bajo: no detectó una fuga que empezaba por encima de aproximadamente el 40% en uso, y señaló como fuga un único escalón de 5 puntos. `nano-memory` se entrenó, en cambio, con 1200 ejecuciones derivadas de las 80, que conservan la partición de la ejecución de la que proceden:

- Cada ejecución en 9 copias, con su subida escalada por 1, 0,5 o 0,25 en torno a su baseline y la serie entera desplazada en una cantidad sorteada de forma uniforme entre cero y lo que la mantiene en un 98% o menos.
- Cada ejecución sin fallo de memoria en otras 8 copias, con una subida benigna añadida en un momento aleatorio y mantenida hasta el final: un escalón o una rampa de 60 segundos de 5 o 12 puntos, desplazada del mismo modo.

`mem.available_bytes` se reescribe para que sea coherente, de modo que las reglas por defecto vean un trace consistente. La presión de memoria, las paradas de reclaim y el swap se mantuvieron en cero en todas las ejecuciones grabadas, ya que la fuga nunca llega a generar presión, y los fallos de página mayores fueron casi siempre cero, así que una sola ráfaga en un host real saturaba la entrada normalizada; `nano-memory` no usa ninguno de ellos.

## Entrenamiento y selección {#training-and-selection}

`sysora-ml train` ajustó cada modelo con parada temprana sobre las ejecuciones de validación:

- `nano-cpu` y `nano-io`: cuatro tamaños (capas ocultas de 32 × 16 hasta 2048 × 1024, la mayor con 2,4 millones de parámetros o unos 9,6 MB), ventanas de 12 y 30, peso del profesor de 0 y 0,3, tres semillas, 48 modelos cada uno. El profesor fue `amazon/chronos-bolt-tiny` ([destilación](../../docs/training.md#distillation-from-a-forecasting-model)) con un contexto de 24 rondas sobre las características de cada modelo.
- `nano-memory`: tres tamaños hasta 512 × 256, ventanas de 12 y 30, sin profesor, tres semillas, 18 modelos.

Cada configuración se clasificó por su AUC medio de validación sobre las tres semillas, redondeado a tres decimales, con los empates resueltos a favor de la que tiene menos parámetros, y se conservó la semilla con el mejor AUC de validación. Todas las configuraciones alcanzaron un AUC de validación de 0,99 o más. Las redes más grandes y el profesor no mejoraron a las pequeñas, así que la selección conservó redes pequeñas sin profesor.

Los umbrales de `nano-cpu` y `nano-io` son los pisos de `--warning-floor` y `--critical-floor`, 0,5 y 0,9. Sin ellos, las tasas colocaban los umbrales dentro de las puntuaciones de las ventanas sin fallo, entre 0,003 y 0,04, y los replays de las ejecuciones de validación y de prueba generaban falsas alarmas que los pisos eliminaron. Los umbrales de `nano-memory` se eligieron sobre las ejecuciones de validación aumentadas, con la regla del agente de dos ventanas seguidas: el de aviso es la puntuación más baja que generó un hallazgo como máximo en el 1% de las 306 ejecuciones sin fuga, 0,99, y el crítico es la más baja que no generó ninguno, 0,995. Con 0,99 se encontraron las 54 fugas de validación, tras una mediana de 90 s.

## Resultados en el host de prueba {#results-on-the-test-host}

`sysora replay` ejecutó el agente sobre cada trace de prueba dos veces, con las 47 reglas por defecto solas y con las reglas y el paquete, y `sysora-ml compare` emparejó las dos por ejecución. Cada modelo se puntúa sobre las ejecuciones de su propio fallo y las ejecuciones sin fallo, y la fila `all` sobre todas las ejecuciones. Los intervalos son intervalos de bootstrap del 95% sobre las ejecuciones.

Ejecuciones grabadas, 20:

| Modelo | Fallos encontrados, paquete | Fallos encontrados, reglas | Retraso mediano, paquete | Retraso mediano, reglas | Falsas alarmas, paquete |
| --- | --- | --- | --- | --- | --- |
| `nano-memory` | 5 de 5 | 0 de 5 | 80 s | ninguno | 0 |
| `nano-cpu` | 5 de 5 | 5 de 5 | 20 s | 60 s (−40 s, [−40; −40]) | 0 |
| `nano-io` | 5 de 5 | 5 de 5 | 20 s | 30 s (−10 s, [−10; −10]) | 0 |
| all | 15 de 15 | 10 de 15 | 20 s | 45 s | 0 |

Ejecuciones aumentadas del host de prueba, 300. `nano-memory` se puntúa sobre las copias de las ejecuciones con fuga y de las ejecuciones sin fallo: 130 ejecuciones, 45 de ellas con fuga.

| | Paquete | Reglas | Diferencia |
| --- | --- | --- | --- |
| Fugas encontradas | 45 de 45 | 7 de 45 | recall +0,84, [0,74; 0,95] |
| Retraso mediano | 90 s | 270 s | −180 s, [−200; −150] |
| Falsas alarmas por día | 7,73 | 6,76 | +0,97, [0,00; 3,00] |

Las falsas alarmas de las reglas en las ejecuciones aumentadas son reglas de memoria que se disparan cuando una serie desplazada queda cerca del 98%. El paquete añade 2, ambas en una rampa de 60 segundos de 5 puntos; de las 120 subidas benignas del host de prueba, señaló esas 2 y ningún escalón. Un retraso de 20 s equivale a las dos ventanas que el agente necesita en el umbral de aviso o por encima de él antes de generar un hallazgo.

Frente al criterio de aceptación de [E6](../../docs/research-plan.md#e6-behavioral-encoder-and-zero-shot-anomaly-detection), recall al menos 0,10 por encima de las reglas con las mismas falsas alarmas, o falsas alarmas al menos un 50% menores con el mismo recall, con intervalos que excluyan el cero, `nano-memory` lo cumple tanto en las ejecuciones grabadas como en las aumentadas. `nano-cpu` y `nano-io` igualan a las reglas en recall y en falsas alarmas y solo ganan en retraso, que E6 no cuenta; se distribuyen por esa ganancia, que el [criterio de éxito del plan de entrenamiento](../../docs/model-training-plan.md#success-criterion) sí cuenta, y deberían volver a juzgarse en hosts reales. La comparación es contra B0, las reglas por defecto; B1 a B3 no se ejecutaron.

Las ejecuciones de prueba grabadas sumaban 2,8 horas sin fallo, así que cero falsas alarmas acota la tasa en unas 25 al día con un 95% de confianza, y no menos: el intervalo de bootstrap de ancho cero solo dice que ninguna ejecución tuvo una. En esta misma estación de trabajo, un host que los modelos nunca vieron, una grabación de 30 minutos a 10 s reproducida con el paquete no generó ningún hallazgo; las puntuaciones más altas fueron 0,19, 0,02 y 0,003.

## Límites {#limits}

- Una estación de trabajo, un kernel, tres fallos sintéticos. Una fuga real, una saturación real de CPU o una saturación real de disco pueden verse distintas, y un host de producción tiene cargas de trabajo que el Lab no tiene.
- Las subidas benignas de `nano-memory` son sintéticas. Señala la memoria usada que crece durante unos 90 segundos o más, sea cual sea la causa: un proceso que reserva el 12% de la memoria a lo largo de 2 minutos y luego se detiene genera un hallazgo. En series sintéticas encontró fugas de 2,4 y 4,8 puntos por minuto tras 40 a 90 s en todos los niveles del 10 al 85% en uso, y no detectó una de 1,2 puntos por minuto por encima del 50%.
- El paquete añade hallazgos y no reemplaza ninguno: las reglas siguen ejecutándose.

## Verificar {#verify}

```sh
sysora models verify --config <a file with models.dir pointing here>
sysora models list --config <the same file>
```

`models list` muestra tres modelos cargados, 69,0 KiB de 100 MiB. Desde la `0.1.0-alpha.3`, los paquetes de plataforma de npm y los tarballs del release llevan este directorio en `share/sysora/models` ([ADR 0021](../../docs/adr/0021-model-pack-next-to-the-binary.md)), y la imagen de contenedor lo lleva en `/usr/share/sysora/models`. `crates/models/tests/shipped_pack.rs` comprueba los digests de este directorio y carga sus tres modelos con el intervalo de 10 s en cada ejecución de `cargo test`, así que un pull request que dañe el paquete hace fallar el CI.
