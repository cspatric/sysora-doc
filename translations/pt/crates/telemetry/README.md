# sysora-telemetry {#sysora-telemetry}

Tipos de medição compartilhados por todos os componentes do Sysora: timestamps, métricas, rótulos, chaves de série e amostras.

Uma `Sample` é uma observação de uma `Metric` em um `Timestamp`. Os `Labels` distinguem séries da mesma métrica, por exemplo uma por ponto de montagem. Uma `SeriesKey` identifica uma série: o nome da métrica mais os seus rótulos.

```rust
use sysora_telemetry::{Labels, Metric, Sample, Timestamp, Unit};

const AVAILABLE: Metric = Metric::gauge("fs.avail_bytes", Unit::Bytes);

let at = Timestamp::from_unix_millis(1_700_000_000_000);
let sample = Sample::new(&AVAILABLE, 4096.0, at).labeled(Labels::single("mount", "/var"));

assert_eq!(sample.key().to_string(), r#"fs.avail_bytes{mount="/var"}"#);
```

## Durações {#durations}

A configuração e as linhas de comando escrevem durações como texto: `500ms`, `10s`, `1m 30s` ou `2d 4h`. `duration::parse` lê essa forma e `duration::format` a escreve, então um valor sobrevive a uma ida e volta. As unidades são `ns`, `us`, `ms`, `s`, `m`, `h`, `d` e `w`, os números são inteiros, e um número sem unidade é um erro. `duration::text` encaixa a mesma forma em `#[serde(with = "...")]`.

```rust
use std::time::Duration;

use sysora_telemetry::duration;

assert_eq!(duration::parse("1m 30s")?, Duration::from_secs(90));
assert_eq!(duration::format(Duration::from_secs(90)), "1m 30s");
assert!(duration::parse("90").is_err());
# Ok::<(), duration::ParseDurationError>(())
```

## Convenções {#conventions}

- Os nomes de métricas são separados por pontos, em minúsculas, e terminam com a unidade quando ela não é uma simples contagem, por exemplo `mem.available_bytes` ou `cpu.usage_percent`. Há duas exceções: as médias de pressão, como `pressure.some_avg10` e `cgroup.pressure_full_avg10`, terminam com a sua janela de média e têm a unidade `percent`, e `model.score` tem a unidade `ratio`.
- Os valores são `f64`. Os contadores guardam o total bruto; as taxas são gauges separados.
- Os rótulos são limitados pelos coletores que os criam, então o número de séries continua previsível.
- O crate não tem nenhuma dependência além de `serde` e não executa nenhum I/O.
