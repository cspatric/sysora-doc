# 0004. Orçamento de memória de 100 MB para os modelos no host {#0004-host-model-memory-budget-of-100-mb}

- **Status:** Aceito
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

O Sysora roda modelos pequenos em cada host monitorado, que pode ser tão modesto quanto uma máquina Ubuntu com 4 GB de RAM, e as aplicações nunca devem depender do agente. A especificação sugeria começar com modelos de 10k a 100k parâmetros (até cerca de 1M) e uma meta de ≤ 100 MB de RSS para o daemon completo, sem separar o consumo do agente do consumo dos seus modelos.

O dono do projeto declarou que os modelos podem usar até 100 MB no host. Isso é muito mais do que um modelo de 1M de parâmetros precisa (cerca de 4 MB em FP32) e abre a porta para modelos de terceiros de séries temporais e de embeddings, mas não abre espaço para nenhum LLM prático: os menores modelos instruct encontrados já têm cerca de 105 MB (SmolLM2-135M, Q4_K_M) ou mais.

## Decisão {#decision}

Os modelos no host podem usar, **em conjunto, até 100 MB de memória residente** (pesos, ativações e buffers de inferência). Esse valor é um **teto, não uma meta**.

- O orçamento é configurável (`models.host_budget_mb`, teto padrão de 100) e **aplicado pelo agente**: um modelo que não cabe não é carregado.
- A meta de baseline do próprio agente é acompanhada em separado: o agente sem modelos opcionais no host deve ficar com ≤ 100 MB de RSS. O código do runtime de inferência conta para esse baseline, não para o orçamento dos modelos.
- O orçamento limita apenas a memória. A meta de CPU (≤ 1% de um núcleo em média) continua valendo, então modelos maiores no host rodam com pouca frequência e fora do caminho das requisições da aplicação.
- LLMs não rodam nos hosts. O Reasoner continua sendo um componente central e opcional.
- O menor continua sendo o preferido: um modelo maior só é aceito quando os benchmarks mostram que ele supera um modelo menor ou um baseline estatístico.

## Alternativas consideradas {#alternatives-considered}

- **Manter os modelos do host com ≤ ~1M de parâmetros** — coerente com a orientação original, mas exclui sem necessidade bons modelos pequenos pré-treinados e um Predictor maior, caso os benchmarks os favoreçam.
- **Nenhum limite explícito** — corre o risco de um crescimento sem limites do agente em hosts pequenos e quebra a promessa de que o agente é leve.
- **100 MB no total para o agente mais os modelos** — mais rígido e mais simples de enunciar, mas deixaria muito pouco para os modelos depois de contado o consumo do próprio agente. Este ADR parte do princípio de que os 100 MB valem só para os modelos; se a intenção era um limite combinado, este ADR precisa ser revisado.

## Consequências {#consequences}

- **Positivo:** espaço para um Predictor maior e para modelos de terceiros, como um gerador de embeddings de texto quantizado ou um pequeno modelo de fundação para séries temporais, com um limite claro e aplicável.
- **Negativo:** no pior caso, a memória residente do agente mais a dos modelos chega a cerca de 200 MB, aproximadamente 5% de um host de 4 GB; isso precisa ser justificado por benchmarks, e o orçamento precisa ser testado sob pressão de memória.
- **Desdobramentos:** definir exatamente o que conta para os 100 MB quando o runtime de inferência for escolhido (Candle, tract ou ONNX Runtime); medir a memória residente real em um host de 4 GB; decidir o comportamento quando o orçamento for excedido (ignorar o modelo, recorrer às estatísticas do nível 0 e informar isso).
