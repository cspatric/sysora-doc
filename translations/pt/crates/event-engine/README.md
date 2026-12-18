# sysora-event-engine {#sysora-event-engine}

Armazenamento limitado em memória para amostras, com as janelas e as estatísticas de que os detectores e os modelos precisam.

- `RingBuffer` guarda os itens mais recentes e conta o que precisou descartar.
- `Series` é um buffer circular de pontos que rejeita valores não finitos e timestamps até um segundo mais antigos que o seu ponto mais recente (`CLOCK_STEP_TOLERANCE`). Um recuo maior é aceito e interrompe a série com o motivo `ClockStep`.
- `Window` é uma captura de uma série com `mean`, `std_dev`, `median`, `mad`, `min`, `max` e uma `trend` de mínimos quadrados.
- `SeriesStore` indexa as séries por `SeriesKey`, limita o número de séries e remove as séries que pararam de reportar.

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

## Limites {#limits}

A memória é limitada a `capacity_per_series * max_series` pontos. Uma amostra de uma série nova é rejeitada quando `max_series` é atingido, e a rejeição é contada, então um conjunto de rótulos descontrolado aparece nos totais em vez de aparecer no tamanho do processo.
