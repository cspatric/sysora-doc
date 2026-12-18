# sysora-event-engine {#sysora-event-engine}

Almacenamiento acotado en memoria para muestras, con las ventanas y las estadísticas que necesitan los detectores y los modelos.

- `RingBuffer` conserva los elementos más recientes y cuenta lo que tuvo que descartar.
- `Series` es un buffer circular de puntos que rechaza valores no finitos y timestamps hasta un segundo más antiguos que su punto más reciente (`CLOCK_STEP_TOLERANCE`). Un retroceso mayor se acepta e interrumpe la serie con el motivo `ClockStep`.
- `Window` es una instantánea de una serie con `mean`, `std_dev`, `median`, `mad`, `min`, `max` y una `trend` de mínimos cuadrados.
- `SeriesStore` indexa las series por `SeriesKey`, limita el número de series y elimina las series que dejaron de reportar.

```rust
use sysora_event_engine::{SeriesStore, StoreLimits};
use sysora_telemetry::{Metric, Sample, SeriesKey, Timestamp, Unit};

const AVAILABLE: Metric = Metric::gauge("mem.available_bytes", Unit::Bytes);

let mut store = SeriesStore::new(StoreLimits::default());
for step in 0..10_u32 {
    let at = Timestamp::from_unix_millis(u64::from(step) * 10_000);
    let value = 1_000_000.0 - 50_000.0 * f64::from(step);
    store.ingest(&[Sample::new(&AVAILABLE, value, at)]);
}

let series = store.get(&SeriesKey::bare("mem.available_bytes")).unwrap();
let trend = series.window_last(10).trend().unwrap();
let seconds_left = trend.seconds_until(0.0).unwrap();

assert!(trend.slope_per_second < 0.0);
assert!((seconds_left - 110.0).abs() < 1.0);
```

## Límites {#limits}

La memoria está acotada a `capacity_per_series * max_series` puntos. Una muestra de una serie nueva se rechaza cuando se alcanza `max_series`, y el rechazo se cuenta, así que un conjunto de etiquetas descontrolado aparece en los totales en lugar de en el tamaño del proceso.
