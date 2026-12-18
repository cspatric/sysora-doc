# sysora-telemetry {#sysora-telemetry}

Tipos de medición compartidos por todos los componentes de Sysora: timestamps, métricas, etiquetas, claves de serie y muestras.

Una `Sample` es una observación de una `Metric` en un `Timestamp`. Las `Labels` distinguen series de la misma métrica, por ejemplo una por punto de montaje. Una `SeriesKey` identifica una serie: el nombre de la métrica más sus etiquetas.

```rust
use sysora_telemetry::{Labels, Metric, Sample, Timestamp, Unit};

const AVAILABLE: Metric = Metric::gauge("fs.avail_bytes", Unit::Bytes);

let at = Timestamp::from_unix_millis(1_700_000_000_000);
let sample = Sample::new(&AVAILABLE, 4096.0, at).labeled(Labels::single("mount", "/var"));

assert_eq!(sample.key().to_string(), r#"fs.avail_bytes{mount="/var"}"#);
```

## Duraciones {#durations}

La configuración y las líneas de comandos escriben las duraciones como texto: `500ms`, `10s`, `1m 30s` o `2d 4h`. `duration::parse` lee esa forma y `duration::format` la escribe, así que un valor sobrevive a una ida y vuelta. Las unidades son `ns`, `us`, `ms`, `s`, `m`, `h`, `d` y `w`, los números son enteros, y un número sin unidad es un error. `duration::text` conecta la misma forma a `#[serde(with = "...")]`.

```rust
use std::time::Duration;

use sysora_telemetry::duration;

assert_eq!(duration::parse("1m 30s")?, Duration::from_secs(90));
assert_eq!(duration::format(Duration::from_secs(90)), "1m 30s");
assert!(duration::parse("90").is_err());
# Ok::<(), duration::ParseDurationError>(())
```

## Convenciones {#conventions}

- Los nombres de las métricas van separados por puntos, en minúsculas, y terminan con la unidad cuando no es un simple recuento, por ejemplo `mem.available_bytes` o `cpu.usage_percent`. Hay dos excepciones: los promedios de presión, como `pressure.some_avg10` y `cgroup.pressure_full_avg10`, terminan con su ventana de promedio y tienen la unidad `percent`, y `model.score` tiene la unidad `ratio`.
- Los valores son `f64`. Los contadores conservan su total bruto; las tasas son gauges aparte.
- Las etiquetas están acotadas por los recolectores que las crean, así que el número de series se mantiene predecible.
- El crate no tiene ninguna dependencia aparte de `serde` y no realiza ninguna E/S.
