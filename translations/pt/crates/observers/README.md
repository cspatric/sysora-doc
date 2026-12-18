# sysora-observers {#sysora-observers}

Tudo o que vigia um host é um `Observer`. Os detectores estatísticos e os modelos pequenos treinados implementam a mesma trait, rodam no mesmo `Pipeline` e emitem os mesmos achados (`Finding`), então um modelo é só mais um observador ao lado dos limiares, não um sistema separado.

```text
samples ──▶ SeriesStore ──▶ Pipeline ──▶ findings ──▶ IncidentTracker ──▶ incidents
                              │
                              ├─ ThresholdObserver   limits and counter increases
                              ├─ ForecastObserver    time to exhaustion from a trend
                              ├─ AnomalyObserver     spikes against a robust baseline
                              ├─ ShiftObserver       sustained level changes (CUSUM)
                              └─ ModelObserver       a small model scoring a window of features
```

- A cada rodada, cada observador recebe um `Update` com o instante, as amostras da rodada e o `SeriesStore` inteiro, e escreve achados e amostras derivadas em um `Output`.
- Um achado passa por `Raised`, opcionalmente por `Updated` quando a sua severidade muda, e por `Cleared`. `Episodes` implementa a histerese que impede que uma única rodada ruidosa faça o achado oscilar: uma condição precisa persistir por `raise_after` rodadas para gerar o achado e ficar ausente por `clear_after` rodadas para encerrá-lo, e a escalada é imediata.
- O `Pipeline` isola os observadores. Um pânico é capturado, reportado como um `Fault`, e depois de três seguidos o observador é desativado e os achados que ele tinha abertos são encerrados, então um único modelo com defeito não derruba o agente.
- `IncidentTracker` agrupa achados simultâneos do mesmo domínio (memory, cpu, storage, network, kernel, container, agent, other) em um incidente que permanece aberto durante recuperações curtas.
- Um `ModelObserver` também publica a sua pontuação como a série `model.score`, para que limiares, previsões e outros observadores possam vigiar um modelo como qualquer outra métrica.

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

| Observador | Pergunta que responde | Principais parâmetros |
| --- | --- | --- |
| `ThresholdObserver` | O último valor, o aumento desde a última rodada ou, no caso de `onset`, uma leitura que acabou de piorar, passou de um limite? | `comparison`, `warning`, `critical`, `signal` (`latest`, `delta` ou `onset`), `labels` |
| `ForecastObserver` | Na tendência atual, quando a série vai atingir um limite? | `limit`, `warning_within`, `critical_within`, `min_r_squared`, `window` |
| `AnomalyObserver` | O valor mais recente está longe da mediana do histórico recente, medido em desvios robustos? | `warning_z`, `critical_z`, `direction`, `min_scale`, `window` |
| `ShiftObserver` | O nível se deslocou e continuou deslocado? Um CUSUM sobre os pontos mais recentes contra um baseline mais antigo. | `baseline`, `recent`, `drift`, `warning_h`, `critical_h`, `direction` |
| `ModelObserver` | O que um modelo pequeno treinado diz sobre uma janela de features? | o manifesto do modelo: `window`, `features`, `thresholds` |

Os detectores de anomalia e de mudança usam a mediana e o desvio absoluto mediano, então alguns valores atípicos no baseline não escondem o próximo. `min_scale` é o menor desvio com o qual vale a pena se preocupar, e impede que uma série perfeitamente plana transforme ruído em alarme.

## Regras e configuração {#rules-and-configuration}

As regras são dados simples e podem ser escritas em TOML. O Sysora traz padrões para as regras de limiar, de previsão e de anomalia. Uma seção pode ser desligada, regras padrão individuais podem ser desativadas pelo id, e uma regra customizada com o id de uma regra padrão a substitui.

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

`ObserversConfig::pipeline` valida cada regra, reporta o id da primeira inválida e monta o pipeline junto com quaisquer modelos carregados.

## Modelos {#models}

```rust,ignore
let loaded = ModelPack::open(dir)?.load(MemoryBudget::from_megabytes(100));
let pipeline = config.pipeline(loaded.loaded)?;
```

Um modelo só é avaliado quando toda feature tem uma janela completa de pontos. Até lá ele não publica nada, então um modelo nunca adivinha a partir de dados parciais. Se o modelo retorna um erro, o pipeline registra uma falha e mantém os outros observadores rodando.

A histerese conta rodadas, não segundos. Com o intervalo padrão de dez segundos, `raise_after = 3` significa trinta segundos.
