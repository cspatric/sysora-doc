# 0011. Qualidade de dados explícita e um registro de capacidades {#0011-explicit-data-quality-and-a-capability-registry}

- **Status:** Aceito
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

O [ADR 0010](0010-principles-for-autonomous-operation.md) exige que coletores não suportados, dados ausentes e histórico insuficiente sejam representados e nunca substituídos por um padrão. O código da v0.1 não faz isso no nível de uma métrica ou de um valor.

- Uma `Sample` carrega um `f64` e nada mais (`crates/telemetry/src/sample.rs`). A ausência é implícita: nenhuma amostra foi produzida, e ninguém consegue dizer por quê.
- A saúde existe apenas por coletor. `CollectError::Unsupported` marca o coletor inteiro como `Unavailable` (`crates/collectors/src/set.rs`). Uma métrica não suportada enquanto seu coletor está saudável não tem representação.
- Os consumidores ficam em silêncio. O `ModelObserver` não retorna nada quando uma janela é curta demais, e o observador de previsão faz o mesmo abaixo de `min_points`. Um consumidor não consegue distinguir "está tudo bem" de "não consegui avaliar".
- Um valor está errado no sentido oposto. O kernel documenta que a pressão `full` de CPU em nível de sistema é indefinida e é informada como zero por compatibilidade. O coletor de pressão a publica como `pressure.full_avg10{resource="cpu"}` com valor 0, o que parece uma medição ([documentação do PSI](https://docs.kernel.org/accounting/psi.html)).

O custo da correção é limitado por uma restrição. Um ponto tem 16 bytes, e o armazenamento guarda por padrão 4096 séries de 360 pontos. Um campo de qualidade em cada amostra aumentaria isso em metade para carregar uma informação que quase sempre é "ok".

## Decisão {#decision}

Vamos carregar a qualidade fora de banda e manter enxutos os pontos numéricos.

1. **Um registro de capacidades.** Toda fonte declara as métricas, os eventos e os tipos de entidade que pode produzir. O registro guarda um estado para cada capacidade: `Available`, `Degraded`, `Unsupported`, `Denied`, `Disabled` ou `Stuck`. Cada estado, exceto `Available`, tem um motivo e o momento da última mudança. O `sysora doctor`, o `sysora status` e os registros o expõem.
2. **Estado da série.** Cada série tem um estado ao lado de seus pontos: em aquecimento (com os pontos que tem e os que precisa), ativa, desatualizada desde um determinado momento, ou interrompida por uma lacuna ou por um reinício do contador.
3. **Consultas de janela que não podem ser confundidas com silêncio.** As APIs de janela e de estatísticas retornam `Ready`, `Insufficient { have, need }` ou `Unavailable { reason }`, e não um `Option`. Avaliadores e modelos informam uma entrada insuficiente ou indisponível como um resultado contado e visível.
4. **As taxas nunca inventam um zero.** A primeira amostra de um contador, um reinício do contador e um estouro do contador não produzem nenhum ponto. Eles interrompem a série e incrementam um contador nela.
5. **Campos indefinidos do kernel não são emitidos.** Um campo que o kernel documenta como indefinido em um contexto é omitido, e o registro de capacidades o marca como `Unsupported`, com o motivo documentado.
6. **Os registros carregam a qualidade de suas entradas.** Um achado lista toda entrada que não estava `Available` ou ativa quando ele foi disparado, com o motivo.

## Alternativas consideradas {#alternatives-considered}

- **`NaN` como marcador de ausência.** Rejeitado. O armazenamento já rejeita valores não finitos, e um marcador não consegue dizer por quê.
- **`Option<f64>` ou um campo de status em `Sample`.** Rejeitado. Isso acrescenta memória a cada ponto e ainda assim não carrega nenhum motivo.
- **Um byte de qualidade em cada ponto.** Rejeitado por causa da memória: 24 bytes em vez de 16 por ponto, cerca de 11 MiB a mais nos limites padrão, para uma informação que quase nunca é necessária.
- **Manter o comportamento atual e documentá-lo.** Rejeitado. É a falha silenciosa que a direção proíbe.

## Consequências {#consequences}

- **Positivo:** os consumidores conseguem distinguir o que está saudável do que está cego. A saída de status pode dizer quais sinais o host não consegue fornecer. Modelos e agentes podem levar em conta o que é desconhecido. O zero da pressão `full` de CPU desaparece.
- **Negativo:** as APIs de janela e de estatísticas mudam, e isso afeta `event-engine`, `observers`, `models` e `agent`. Todo avaliador precisa de um resultado definido para cada estado. Os testes se multiplicam, porque cada estado é um caso.
- **Implementação:** o registro de capacidades e seus seis estados, os estados das séries, os resultados de janela, o tratamento honesto de cada estado nos detectores e no observador de modelos, o cabeçalho dos registros e a saída de status estão implementados, com testes. O custo do registro por rodada não foi medido. Os achados carregam as janelas em que se apoiam, com a interrupção que encurtou uma janela, mas ainda não listam uma entrada cuja capacidade estava degradada ou negada; portanto, o ponto 6 está feito apenas em parte.
- **Desdobramentos:** o marco que implementa isso é o M0 do [roadmap](../roadmap.md). Os estados e os motivos do registro precisam de um vocabulário estável antes que o esquema dos registros seja versionado. Verificar, na primeira medição, que as atualizações do registro não custam mais do que alguns microssegundos por rodada.
