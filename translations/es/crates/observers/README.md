# sysora-observers {#sysora-observers}

Todo lo que vigila un host es un `Observer`. Los detectores estadísticos y los modelos pequeños entrenados implementan el mismo trait, se ejecutan en el mismo `Pipeline` y emiten los mismos hallazgos (`Finding`), así que un modelo es un observador más junto a los umbrales, no un sistema aparte.

```text
samples ──▶ SeriesStore ──▶ Pipeline ──▶ findings ──▶ IncidentTracker ──▶ incidents
                              │
                              ├─ ThresholdObserver   limits and counter increases
                              ├─ ForecastObserver    time to exhaustion from a trend
                              ├─ AnomalyObserver     spikes against a robust baseline
                              ├─ ShiftObserver       sustained level changes (CUSUM)
                              └─ ModelObserver       a small model scoring a window of features
```

- En cada ronda, cada observador recibe un `Update` con la hora, las muestras de la ronda y todo el `SeriesStore`, y escribe hallazgos y muestras derivadas en un `Output`.
- Un hallazgo pasa por `Raised`, opcionalmente por `Updated` cuando cambia su severidad, y por `Cleared`. `Episodes` implementa la histéresis que evita que una sola ronda ruidosa haga oscilar el hallazgo: una condición debe mantenerse durante `raise_after` rondas para generar el hallazgo y estar ausente durante `clear_after` rondas para cerrarlo, y la escalada es inmediata.
- El `Pipeline` aísla a los observadores. Un pánico se captura, se reporta como un `Fault`, y tras tres seguidos el observador se desactiva y los hallazgos que tenía abiertos se cierran, así que un único modelo defectuoso no puede tumbar al agente.
- `IncidentTracker` agrupa los hallazgos simultáneos del mismo dominio (memory, cpu, storage, network, kernel, container, agent, other) en un incidente que sigue abierto durante recuperaciones breves.
- Un `ModelObserver` también publica su puntuación como la serie `model.score`, para que los umbrales, las previsiones y otros observadores puedan vigilar un modelo como cualquier otra métrica.

```rust
use sysora_event_engine::{SeriesStore, StoreLimits};
use sysora_observers::{
    Comparison, Domain, Observer, Output, Phase, ThresholdObserver, ThresholdRule, Update,
};
use sysora_telemetry::{Metric, Sample, Timestamp, Unit};

const MEMORY_USED: Metric = Metric::gauge("mem.used_percent", Unit::Percent);

let rule = ThresholdRule::new(
    "memory.high_usage",
    "Memory usage is high",
    "mem.used_percent",
    Domain::Memory,
    Comparison::Above,
)
.warn(90.0)
.crit(97.0)
.sustain(2, 2);
let mut observer = ThresholdObserver::new(vec![rule]);

let mut store = SeriesStore::new(StoreLimits::default());
let mut raised = None;
for round in 0..3_u64 {
    let at = Timestamp::from_unix_millis(round * 10_000);
    let samples = [Sample::new(&MEMORY_USED, 93.0, at)];
    store.ingest(&samples);
    let mut output = Output::new();
    observer.observe(&Update::new(at, &samples, &store), &mut output);
    raised = raised.or_else(|| output.findings().first().cloned());
}

let finding = raised.unwrap();
assert_eq!(finding.phase, Phase::Raised);
assert_eq!(finding.summary, "Memory usage is high: mem.used_percent is 93 (above 90)");
```

## Detectores {#detectors}

| Observador | Pregunta que responde | Principales parámetros |
| --- | --- | --- |
| `ThresholdObserver` | ¿El último valor, el aumento desde la última ronda o, en el caso de `onset`, una lectura que acaba de empeorar, supera un límite? | `comparison`, `warning`, `critical`, `signal` (`latest`, `delta` o `onset`), `labels` |
| `ForecastObserver` | Con la tendencia actual, ¿cuándo alcanzará la serie un límite? | `limit`, `warning_within`, `critical_within`, `min_r_squared`, `window` |
| `AnomalyObserver` | ¿El valor más reciente está lejos de la mediana del historial reciente, medido en desviaciones robustas? | `warning_z`, `critical_z`, `direction`, `min_scale`, `window` |
| `ShiftObserver` | ¿Se ha desplazado el nivel y se ha quedado desplazado? Un CUSUM sobre los puntos más recientes frente a un baseline más antiguo. | `baseline`, `recent`, `drift`, `warning_h`, `critical_h`, `direction` |
| `ModelObserver` | ¿Qué dice un modelo pequeño entrenado sobre una ventana de características? | el manifiesto del modelo: `window`, `features`, `thresholds` |

Los detectores de anomalía y de cambio usan la mediana y la desviación absoluta mediana, así que unos pocos valores atípicos en el baseline no ocultan el siguiente. `min_scale` es la desviación más pequeña que merece atención, y evita que una serie perfectamente plana convierta el ruido en una alarma.

## Reglas y configuración {#rules-and-configuration}

Las reglas son datos simples y se pueden escribir en TOML. Sysora incluye valores por defecto para las reglas de umbral, de previsión y de anomalía. Se puede desactivar una sección, se pueden desactivar reglas por defecto concretas por su id, y una regla personalizada con el id de una regla por defecto la reemplaza.

```toml
[observers.threshold]
disable = ["cpu.iowait"]

[[observers.threshold.rules]]
id = "custom.disk"
description = "Disk is busy"
metric = "disk.busy_percent"
domain = "storage"
comparison = "above"
warning = 80.0
critical = 95.0
raise_after = 6

[observers.incidents]
cooldown = "5m"
```

`ObserversConfig::pipeline` valida cada regla, reporta el id de la primera no válida y construye el pipeline junto con los modelos cargados, si los hay.

## Modelos {#models}

```rust,ignore
let loaded = ModelPack::open(dir)?.load(MemoryBudget::from_megabytes(100));
let pipeline = config.pipeline(loaded.loaded)?;
```

Un modelo solo se evalúa cuando cada característica tiene una ventana completa de puntos. Hasta entonces no publica nada, así que un modelo nunca adivina a partir de datos parciales. Si el modelo devuelve un error, el pipeline registra un fallo y mantiene en marcha a los demás observadores.

La histéresis cuenta rondas, no segundos. Con el intervalo por defecto de diez segundos, `raise_after = 3` significa treinta segundos.
