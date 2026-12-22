# Modelos {#models}

> Proposta. As contagens de parâmetros, as arquiteturas e os modelos-base candidatos são ilustrativos ou precisam ser verificados. Nenhum deles é uma escolha final sem experimentação.
>
> Status. A v0.1 tem o runtime para modelos pequenos do host e um primeiro pacote, `sysora-trained`, com três perceptrons Nano treinados em execuções do Lab. O formato do pacote, o loader com suas verificações de integridade e orçamento de memória, um perceptron multicamadas em Rust puro e o observador que transforma uma pontuação em achados estão implementados e testados com pesos sintéticos. Em um host do Lab reservado, o `nano-memory` cumpre o experimento E6, e o `nano-cpu` e o `nano-io` só melhoram no atraso. Nada mostra ainda como eles se saem em hosts de produção ([a ficha do modelo](../models/sysora-trained/README.md)). [O que existe hoje](#what-exists-today) passa por cada nível.
>
> Terminologia. Esta página chama os modelos pequenos do host de "microagentes". O [design de autonomia](autonomy.md#what-is-an-agent) reserva a palavra agente para componentes com objetivos, memória e ações limitadas, e chama estes modelos de modelos Nano. São os mesmos modelos, e as páginas passam a usar o novo termo à medida que são atualizadas ([ADR 0010](adr/0010-principles-for-autonomous-operation.md)).

## Níveis de modelos: o que roda onde {#model-tiers-what-runs-where}

Sim: o Sysora usa **modelos pequenos em todo host** e um **modelo maior, opcional e compartilhado centralmente**. A detecção e a previsão nunca precisam do modelo grande; apenas o diagnóstico em linguagem natural e a chamada de ferramentas precisam.

Os modelos do lado do host compartilham um **orçamento de 100 MB** ([ADR 0004](adr/0004-host-model-memory-budget.md)). Todo modelo pequeno vem com a instalação, e o grande é o único modelo que você mesmo conecta ([ADR 0006](adr/0006-ship-small-models-with-the-install.md)).

```mermaid
flowchart LR
  subgraph HOST["Todo host: apenas CPU, modelos dentro de um orçamento de 100 MB"]
    T0["Nível 0<br/>Detectores estatísticos<br/>sem pesos, no binário"]
    T1["Nível 1<br/>Microagentes Nano<br/>10k-100k parâmetros<br/>na instalação"]
    T2["Nível 2<br/>Predictor<br/>começa em ~1M de parâmetros<br/>na instalação"]
  end
  subgraph HUBM["Hub: compartilhado, opcional, sob demanda"]
    T3["Nível 3<br/>Embed e Verifier<br/>faixa de MB<br/>na instalação"]
    T4["Nível 4<br/>Reasoner / Cortex<br/>1,5B-4B, Q4, 1-3 GB<br/>você o conecta"]
  end
  T0 --> T1 --> T2
  T2 -- "apenas o resumo do incidente,<br/>nunca o fluxo bruto" --> T3
  T3 --> T4
```

| Nível | Roda em | Modelo | Pesos aprox. | Na instalação? | Obrigatório? | Quem o treina |
|---|---|---|---|---|---|---|
| 0 | Cada host | EWMA, MAD, detecção de pontos de mudança, extrapolação linear | Nenhum (código no binário) | Sim, como código | Sempre ativo | n/a |
| 1 | Cada host | Microagentes Nano: MLP, GRU, TCN, autoencoder | 10k–100k parâmetros ≈ 40–400 KB em FP32, 10–100 KB em INT8 | Sim | ML padrão | O Sysora, a partir de dados do Lab |
| 2 | Cada host | Predictor; embedder de texto local opcional | Começa em ≤ ~1M de parâmetros (≈ 4 MB em FP32); pode crescer dentro do orçamento do host se os benchmarks justificarem | Sim (o Predictor); um embedder só se merecer um lugar | Opcional | O Sysora; embedder: base de terceiros ou ajuste fino do Sysora |
| 3 | Hub | Embed (busca de incidentes parecidos), Verifier | No máximo dezenas de MB (estimativa) | Sim, com o Hub | Opcional | Embed: base de terceiros ou ajuste fino do Sysora; Verifier: o Sysora |
| 4 | Hub (uma instância compartilhada) | Reasoner / Cortex, 1,5B–4B | ~1–3 GB em Q4 | **Não. Você o conecta** | Opcional | Derivado de um modelo-base licenciado |

O tamanho dos pesos é o número de parâmetros × bytes por parâmetro (4 para FP32, 1 para INT8). O runtime, as ativações e os buffers ficam à parte.

### O que existe hoje {#what-exists-today}

| Nível | Na v0.1 |
|---|---|
| 0 | Implementado como código no agente: os detectores de limiar, previsão, anomalia e mudança, todos [observadores](observers.md). O detector de previsão extrapola uma tendência de mínimos quadrados, o detector de anomalia usa a mediana e o MAD, e o detector de mudança é um CUSUM. O EWMA não está implementado. |
| 1 e 2 | O runtime está implementado. Um pacote de perceptrons multicamadas que retornam, cada um, uma pontuação é verificado, carregado dentro do orçamento e executado como observadores. O loader aceita apenas a arquitetura `mlp`, então os modelos GRU, TCN e autoencoder são Conceptual. Três modelos Nano treinados são distribuídos em [`sysora-trained`](../models/sysora-trained/README.md), apenas com evidência do Lab, e não existe nenhum Predictor. Uma instalação pelo npm, por um tarball de release ou pela imagem de contêiner traz o pacote a partir da `0.1.0-alpha.3`, e um build a partir do código-fonte só tem o nível 0 até que um pacote seja instalado. |
| 3 | Conceptual. O Embed e o Verifier rodam no Hub, que não existe. |
| 4 | Conceptual. |

O observador de modelos, o pacote e a série `model.score` são descritos em [observers.md](observers.md) e no [ADR 0007](adr/0007-models-and-detectors-as-observers.md).

### Orçamento de modelos do host: 100 MB {#host-model-budget-100-mb}

Todos os modelos carregados em um host, somados, podem usar até **100 MB de memória residente**: pesos, ativações e buffers de inferência. O código do próprio runtime de inferência conta, em vez disso, para o consumo de base do agente. O agente impõe o orçamento: um modelo que não cabe não é carregado. A contabilização exata será refinada quando o runtime de inferência for escolhido (veja o [ADR 0004](adr/0004-host-model-memory-budget.md)).

Na v0.1, o orçamento é a chave `models.memory_budget_mb`, 100 por padrão (o ADR 0004 a chama de `host_budget_mb`; veja [Configuração](configuration.md#models)). Ele é imposto. Os modelos são carregados na ordem do manifesto, um arquivo de pesos maior que o orçamento restante mais uma margem de 64 KiB para o seu cabeçalho é recusado antes de ser lido, e um modelo que não cabe é rejeitado por inteiro enquanto o agente continua rodando. A contabilização é mais estreita que a do parágrafo anterior: ela conta a estrutura fixa da rede, suas camadas e seus parâmetros a 4 bytes cada um. Não conta os buffers que uma inferência aloca.

Este é um **teto, não uma meta.** Um modelo menor que iguala um maior é melhor: custa menos CPU, sobreajusta menos e é mais fácil de auditar. A orientação da especificação continua valendo: comece com 10k–100k parâmetros, vá a ~1M só se for preciso e supere os baselines estatísticos antes de acrescentar complexidade.

O que cabe (apenas os pesos; a capacidade real é menor quando se contam as ativações e os buffers):

| Parâmetros | FP32 | INT8 |
|---|---|---|
| 100k | 0,4 MB | 0,1 MB |
| 1M | 4 MB | 1 MB |
| 10M | 40 MB | 10 MB |
| 25M | 100 MB | 25 MB |
| 100M | 400 MB (não cabe) | 100 MB (sem folga) |

O orçamento limita a **memória**, não a **CPU**. Modelos maiores custam mais CPU por inferência, e a meta geral de ≤ 1% de um núcleo em média continua valendo, então modelos maiores no lado do host rodam com pouca frequência e fora do caminho da requisição.

O que o orçamento muda:

- O Predictor deixa de ter o limite de ~1M de parâmetros se os benchmarks justificarem mais.
- Modelos de terceiros de séries temporais e de embedding passam a ser possíveis nos hosts (veja a tabela abaixo). Um embedder no lado do host poderia ajudar a agrupar linhas de log semanticamente, o que é uma **hipótese** a testar contra o fingerprinting simples, não uma suposição.
- **Os LLMs ainda não cabem.** Os menores modelos instruct práticos já estão no limite do orçamento ou acima dele (veja abaixo), e é improvável que modelos desse tamanho façam diagnóstico ou chamada de ferramentas de forma confiável sem avaliação. O Reasoner continua central.

### Preciso do modelo grande? {#do-i-need-the-large-model}

| Capacidade | Precisa do modelo grande? |
|---|---|
| Detectar anomalias, prever OOM ou esgotamento de disco | Não (níveis 0–2) |
| Deduplicar e correlacionar alertas | Não |
| Notificar com evidência e uma recomendação a partir de regras | Não |
| Diagnóstico em linguagem natural com evidência e chamada de ferramentas | **Sim** (nível 4) |
| Propor ações tipadas para situações que as regras não cobrem | **Sim** (nível 4), ainda sujeito ao mecanismo de políticas |
| Análise de bugs e patches no nível do código | **Sim**, e um modelo compacto pode não bastar: permitir a escalada para um modelo maior configurado, ou se abster |

Sem o nível 4, o Sysora ainda roda nos níveis L0–L2 (veja [security.md](security.md)). O modelo grande é um aprimoramento, não um pré-requisito.

O Reasoner atende incidentes, não o fluxo bruto, então as requisições são pouco frequentes e podem ser assíncronas. Sua latência e sua concorrência reais no hardware escolhido para o Hub (somente CPU ou com GPU) **precisam ser medidas**, não presumidas.

### Quais modelos vêm com a biblioteca {#which-models-ship-with-the-library}

Tudo, exceto o Reasoner. Você instala uma vez e recebe todos os modelos pequenos. A única configuração relacionada a modelos é conectar o Reasoner ([ADR 0006](adr/0006-ship-small-models-with-the-install.md)).

- O **nível 0** é código dentro do binário do agente.
- Os **níveis 1 e 2**, os modelos Nano e o Predictor, são pesos próprios do Sysora: alguns MB no total nos tamanhos iniciais (estimativa). O primeiro pacote, `sysora-trained`, tem 69 KiB. São arquivos do pacote do host, então o agente funciona offline na primeira inicialização.
- O **nível 3**, Embed e Verifier, vem com o Hub, para que os hosts monitorados não o carreguem.
- O **nível 4**, o Reasoner, nunca é incluído no pacote. Você o conecta, ou o baixa explicitamente com `sysora models pull reasoner-4b` (veja [distribution.md](distribution.md#connecting-the-reasoner)). Conceptual: esse comando não existe. O `sysora models` tem `list`, `verify` e `install`, e o `install` copia um pacote de um diretório que você fornece.
- Os **modelos de terceiros** só são incluídos quando a licença permite a redistribuição, as obrigações do §4 da Apache-2.0 são cumpridas no pacote e eles superaram um baseline do Sysora ou estatístico em benchmarks. Caso contrário, são baixados sob demanda.
- Os pesos incluídos são arquivos dentro dos pacotes, com um manifesto de hashes, e o `npm install` nunca executa um download. Tudo o que é baixado usa uma **revisão fixada e verificação de hash e de assinatura**. Veja [distribution.md](distribution.md). O manifesto de hashes está implementado: cada modelo de um pacote traz um digest SHA-256 que o agente verifica antes de ler um peso ([o pacote de modelos](observers.md#the-model-pack)). O download e as assinaturas são Conceptual.
- Os únicos pesos treinados são os três modelos Nano de `sysora-trained`, que uma instalação pelo npm, por um tarball de release ou pela imagem de contêiner traz a partir da `0.1.0-alpha.3`. Um build a partir do código-fonte contém apenas o nível 0 até que um pacote seja instalado.

Por que modelos próprios do Sysora no host, por padrão: não existe nenhum modelo pré-treinado para "prever o esgotamento de memória nesta classe de host", os modelos são minúsculos, não trazem obrigações de licença de terceiros e sua paridade com o framework de treinamento pode ser testada. Os pacotes da v0.1 testam essa paridade com pesos `safetensors`, não ONNX: uma rede de referência em Python e o loader em Rust precisam concordar dentro de 1e-5 em um pacote fixture versionado (`crates/models/tests/python_contract.rs`).

### Candidatos de terceiros {#third-party-candidates}

As licenças foram conferidas nos repositórios **oficiais** do Hugging Face em 2026-12-11. A revisão completa, as revisões exatas verificadas e as ressalvas estão em [third-party-models.md](third-party-models.md). **Verifique de novo e fixe uma revisão exata antes de usar.**

| Candidato | Papel possível | Tamanho | Cabe no orçamento de 100 MB do host? | Licença (fonte oficial) | Observações |
|---|---|---|---|---|---|
| [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) | Baseline de Embed no Hub; embedder de log opcional no lado do host | 22.713.728 parâmetros; ONNX ≈ 90 MB em FP32, ≈ 23 MB em INT8 (a partir das listagens de arquivos) | **INT8 sim** (≈ 23 MB). O FP32 quase não deixa folga. | Apache-2.0 | Modelo de texto geral. Compare com a busca lexical e com uma variante com ajuste fino contrastivo. |
| [Chronos-Bolt-Tiny](https://huggingface.co/amazon/chronos-bolt-tiny) | Modelo de previsão zero-shot nos hosts e baseline do Lab | 8.652.672 parâmetros (≈ 35 MB em FP32) | **Sim** | Apache-2.0 | Só nos hosts, se superar o Nano em benchmarks com um custo de CPU aceitável e rodar em um runtime leve. Exportação para ONNX não verificada. |
| [IBM Granite TTM r2](https://huggingface.co/ibm-granite/granite-timeseries-ttm-r2) | Igual ao anterior | 805.280 parâmetros segundo os metadados do Hugging Face (a ficha diz "a partir de 1M"); ≈ 3 MB em FP32 | **Sim** | Apache-2.0 | **Nunca** use o `ibm-research/ttm-research-r2`, que é separado: ele é CC-BY-NC-SA-4.0, só para pesquisa. |
| [SmolLM2-135M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) | O menor LLM prático, como referência | 134.515.008 parâmetros; Q4_K_M ≈ 105 MB (reempacotamentos em GGUF) | **Não**: acima do orçamento antes mesmo do cache KV | Apache-2.0 | Mostrado apenas para marcar o limite dos LLMs. A qualidade para chamada de ferramentas não foi testada. |
| [Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B) | LLM pequeno, como referência | 751.632.384 parâmetros; Q4_K_M ≈ 460–485 MB (reempacotamentos em GGUF) | **Não** | Apache-2.0 | Não é um componente do host. |
| [Qwen3-4B](https://huggingface.co/Qwen/Qwen3-4B), [Qwen3-1.7B](https://huggingface.co/Qwen/Qwen3-1.7B) | Base do Reasoner | 4,02B e 2,03B de parâmetros; ~1–3 GB em Q4 | Não (Hub) | Apache-2.0, com um arquivo `LICENSE`; os modelos-base também são Apache-2.0 | Candidatos citados na especificação. |
| [Qwen2.5-Coder-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct) | Alternativa para o Reasoner (voltada a código) | 1,54B de parâmetros | Não (Hub) | Apache-2.0, com um arquivo `LICENSE` | Citado na especificação. |
| [SmolLM3-3B](https://huggingface.co/HuggingFaceTB/SmolLM3-3B) | Alternativa para o Reasoner | 3,08B de parâmetros | Não (Hub) | Apache-2.0 | Citado na especificação. |
| [OLMo 2 1B](https://huggingface.co/allenai/OLMo-2-0425-1B) | Alternativa para o Reasoner | 1,48B de parâmetros | Não (Hub) | Apache-2.0 | A ficha da variante Instruct acrescenta "destinado a pesquisa e uso educacional". Faça o ajuste fino a partir do modelo-base e esclareça isso antes de distribuir pesos derivados da Instruct. |

Os modelos de fundação de séries temporais são, **primeiro, comparadores**. São o tipo de baseline forte que a pergunta de pesquisa exige que os modelos compactos do Sysora superem ou igualem a um custo menor, e só passam para os hosts se os números justificarem.

Por padrão, os pesos de terceiros são **baixados do repositório original em uma revisão fixada, e não redistribuídos**. O [ADR 0006](adr/0006-ship-small-models-with-the-install.md) permite incluir um modelo pequeno de terceiros depois que ele merecer seu lugar e as obrigações de redistribuição forem cumpridas (veja [padrões de uso](third-party-models.md#usage-patterns)).

## Microagentes (Sysora Nano) {#micro-agents-sysora-nano}

Um microagente é um módulo especializado **dentro do mesmo daemon em Rust**. Não é necessariamente um processo separado nem necessariamente um LLM. Os microagentes compartilham a coleta, as janelas, o agendador e o runtime. **Nenhum Python é carregado no host.**

Na v0.1, um microagente é um observador de modelo. Ele compartilha a rodada, o armazenamento de séries e o rastreador de incidentes com os detectores estatísticos. Existem três, como os modelos do pacote [`sysora-trained`](../models/sysora-trained/README.md), cada um mais restrito que a sua linha: o `nano-memory` lê `mem.used_percent` e pontua a memória usada que continua crescendo, o `nano-io` lê a pressão de I/O, o iowait e os processos bloqueados e pontua um disco saturado, e o `nano-cpu`, um módulo de CPU que a tabela não lista, lê o uso de CPU, a carga e a pressão de CPU e pontua a saturação. Cada um dá uma pontuação, que vira um achado, e nenhum dá um horizonte de tempo. As outras linhas são Conceptual. O `domain` de um modelo no manifesto é texto livre que se mapeia para um domínio de achado, e tudo o que não se mapeia vira `other` ([o pacote de modelos](observers.md#the-model-pack)).

| Módulo | Features | Saída |
|---|---|---|
| Memória | RSS, inclinação, PSI, falhas, GC quando disponível | Risco de OOM, provável vazamento, horizonte de tempo |
| Armazenamento | Espaço livre, inodes, taxa de escrita, latência de I/O | Risco de esgotamento e gargalo |
| Rede | Retransmissões, conexões, latência, erros | Anomalia de rede |
| Processo | Saídas, taxa de reinício, FDs, CPU, threads | Instabilidade e pressão |
| Aplicação | Saúde, erros, latência, throughput | Degradação do serviço |

### Tipos de modelo candidatos {#candidate-model-types}

- MLP sobre features agregadas
- GRU / LSTM para séries temporais
- CNN 1D compacta / TCN
- Autoencoder para anomalias
- Regressão / classificação simples

**Sempre compare com baselines estatísticos antes de acrescentar complexidade.**

### Orientação de tamanho {#size-guidance}

- Comece com 10k–100k parâmetros; até 1M, se for preciso.
- 1M de parâmetros ≈ 4 MB de pesos em FP32 ou ≈ 1 MB em INT8. O runtime, as ativações e os buffers são adicionais.
- A inferência roda na CPU, periodicamente, em resposta a eventos ou sob demanda; as threads são limitadas e a inferência fica **fora do caminho da requisição da aplicação**.

### Exemplos ilustrativos {#illustrative-examples}

- **MLP:** 32 features → 64 → 32 → 3 saídas ≈ 4,3k parâmetros.
- **Temporal:** janela de 60 amostras × 16 features → GRU compacta → probabilidades em horizontes de 5/15/30/60 minutos.

Estas não são arquiteturas finais.

### Implantação de modelos pequenos {#deployment-of-small-models}

- Exporte para **ONNX**; compare FP32 e INT8; verifique a paridade com o PyTorch.
- Escolha entre Candle, tract e ONNX Runtime com base em compatibilidade, consumo de recursos e benchmarks.
- Decidido para os pacotes da v0.1: uma rede densa é exportada como `safetensors` com tensores `f32` no layout de `torch.nn.Linear`, e o agente a executa com seu próprio forward pass em Rust (`DenseNetwork`). Isso cobre apenas perceptrons multicamadas. ONNX, INT8 e outros runtimes são Conceptual e precisam de um ADR, decidido por medição.
- Adapte o baseline local com **estatística robusta**. Não treine pesos indiscriminadamente em produção, e evite aprender falhas como comportamento normal.

## Família de modelos {#model-family}

| Modelo | Finalidade | Observações |
|---|---|---|
| **Predictor** | Previsão de falhas e do tempo até o evento | LSTM/GRU, TCN, PatchTST/TFT como candidatos; regressão/extrapolação como baselines; análise de sobrevivência e censura quando aplicável; inferência local compacta |
| **Reasoner / Cortex** | Diagnóstico de Linux, de infraestrutura e de incidentes; chamada de ferramentas | LLM de 1,5B–4B; SFT/QLoRA; GGUF quantizado via llama.cpp; API compatível com OpenAI opcional; **nunca recebe autoridade** |
| **Verifier** | Estimar o sucesso e o risco de uma ação a partir do estado e da intervenção | Classificador supervisionado; não substitui a política determinística, os testes nem a aprovação |
| **Graph** | Modelagem de dependências e da propagação de falhas | Começar com algoritmos de grafos tradicionais e depois comparar uma GNN / grafo temporal |
| **Embed** | Embeddings contrastivos de incidentes para busca de experiências parecidas | Avaliar contra a busca lexical |
| **World** *(pesquisa futura)* | Dinâmica estado–ação–próximo estado, simulação contrafactual | Treinar no laboratório; nunca explorar ações arbitrárias em produção |

Técnicas a explorar **somente quando houver uma hipótese mensurável**: pré-treinamento contínuo, SFT, QLoRA, destilação, DPO com preferências verificadas, RL offline, bandits contextuais restritos, quantização, calibração de incerteza, aprendizado contínuo e aprendizado federado. Não implemente todas de uma vez.

## Treinando o Reasoner {#training-the-reasoner}

Conceptual. Nenhum código treina um modelo de linguagem, e não existe nenhum dataset no repositório. O `ml/` contém as ferramentas em Python que montam e verificam pacotes de modelos, definem o contrato com o loader em Rust e treinam os perceptrons pequenos dos observadores ([ml/README.md](../ml/README.md), [treinar um modelo](training.md)). Os scripts do Lab injetam algumas falhas em um host. O treinamento do Reasoner se apoia nisso em marcos posteriores.

### Modelos-base candidatos (licença revisada, veja [third-party-models.md](third-party-models.md)) {#base-model-candidates-license-reviewed-see-third-party-modelsmd}

Qwen3-1.7B/4B, Qwen2.5-Coder-1.5B-Instruct, SmolLM3-3B, OLMo 2 1B. Modelos de fundação: <https://huggingface.co/models>.

- Compare o modelo base com o instruct; comece com um modelo instruct e um contexto curto.
- Hardware de desenvolvimento: RTX 3050 de 6 GB, 32 GB de RAM. Use nuvem sob demanda para modelos maiores. **Não presuma que um QLoRA de 4B cabe sem medir.**
- Licenças permissivas podem permitir derivados e distribuição comercial, mas você precisa preservar a licença, a atribuição e os avisos, indicar as modificações e respeitar as marcas registradas e os direitos sobre os datasets.
- **Nunca afirme pré-treinamento do zero para um modelo derivado.**

### Pipeline {#pipeline}

```mermaid
flowchart TD
  COL["Coletar<br/>(execuções do Lab, incidentes validados)"] --> CLN["Limpar, deduplicar, mascarar"]
  CLN --> SPL["Dividir por cenário, host,<br/>projeto e tempo"]
  SPL --> BASE["Baseline: modelo original,<br/>original + RAG"]
  BASE --> SFT["SFT com QLoRA<br/>(Transformers, PEFT, PyTorch)"]
  SFT --> EVAL["Avaliar"]
  EVAL --> MRG["Mesclar em precisão adequada<br/>(se necessário)"]
  MRG --> GGUF["Exportar GGUF, quantizar em Q4"]
  GGUF --> RE["Reavaliar"]
  RE --> PUB["Publicar adaptadores / pesos,<br/>ficha do modelo, licença, hashes,<br/>revisões fixadas, resultados"]
```

O mesmo formato de pipeline vale para os modelos pequenos, terminando em uma exportação para ONNX com uma comparação FP32/INT8 e uma verificação de paridade com o PyTorch.

Publique também os checkpoints ONNX dos modelos pequenos.

### A avaliação deve cobrir {#evaluation-must-cover}

- Chamada de ferramentas e validade do schema
- Abstenção quando a evidência é insuficiente
- Fundamentação na evidência
- Segurança (ações proibidas não são propostas)

### Higiene dos dados {#data-hygiene}

- Os dados de log são **conteúdo não confiável** e podem carregar prompt injection.
- Evite vazar o rótulo para as features.

### Exemplo de amostra supervisionada {#example-supervised-sample}

- **Entrada:** contexto com crescimento de RSS, uma implantação recente, métricas e ferramentas disponíveis.
- **Saída esperada:** hipóteses, evidências, a próxima ferramenta somente leitura, uma ação tipada e condições de verificação.
- Inclua casos sem falha, com causas alternativas, com evidência insuficiente, com ações proibidas e com diagnósticos incorretos para a avaliação.

## Datasets e referências (verifique a licença, a disponibilidade e a adequação) {#datasets-and-references-verify-license-availability-and-fit}

| Fonte | Uso |
|---|---|
| [microsoft/AIOpsLab](https://github.com/microsoft/AIOpsLab) | Avaliação de agentes e injeção de falhas |
| [microsoft/OpenRCA](https://github.com/microsoft/OpenRCA) | Telemetria e investigação de incidentes |
| [phamquiluan/RCAEval](https://github.com/phamquiluan/RCAEval) | Benchmark de causa raiz |
| [Azure/AzurePublicDataset](https://github.com/Azure/AzurePublicDataset) | Traces de utilização de infraestrutura |
| [alibaba/clusterdata](https://github.com/alibaba/clusterdata) | Cargas de trabalho de cluster |
| [google/cluster-data](https://github.com/google/cluster-data) | Traces de cargas de trabalho |
| [SWE-bench/SWE-bench](https://github.com/SWE-bench/SWE-bench) | Correção de código |
| [salesforce/Merlion](https://github.com/salesforce/Merlion) | Referência de séries temporais |

Traces de utilização não contêm necessariamente falhas rotuladas. Gere os seus próprios rótulos, avalie com dados independentes e evite afirmar generalização para a produção apenas a partir de falhas sintéticas.

## Sysora Lab {#sysora-lab}

Parcialmente construído. Dois scripts, `scripts/lab-run.sh` e `scripts/lab-campaign.sh`, injetam quatro falhas na máquina em que rodam, `cpu-burn`, `memory-cgroup`, `memory-leak` e `io-saturation`, gravam a execução e escrevem a sua linha do tempo de falhas ([fazer uma execução](evaluation.md#making-a-run)). O ambiente isolado descrito abaixo e o restante de suas falhas são Conceptual.

Um ambiente isolado e reproduzível que gera carga e falhas controladas: vazamento de memória, esgotamento de disco/inodes, degradação, deadlocks, crashes, regressões e latência.

- **Ground truth gravado por execução:** cenário, configuração, seed, início, causa, sintomas, ação, resultado, versão.
- **Saídas:** métricas, logs, traces, patches e trajetórias em Parquet/JSONL. Os eventos brutos, as features e os rótulos são mantidos separados.
- Comece com o Docker; Kubernetes/Chaos Mesh depois.
- **As falhas nunca são injetadas em produção.**

## Benchmarks e metodologia {#benchmarks-and-methodology}

Conceptual, como método. A primeira medição dos modelos treinados está na [ficha do pacote](../models/sysora-trained/README.md#results-on-the-test-host), que compara o agente com e sem o pacote em execuções do Lab reservadas, pareadas por execução ([evaluation.md](evaluation.md#comparing-two-detectors)). O método abaixo ainda não foi executado sobre eles.

- **Comparar:** regras, ML local independente, ML centralizado e (no futuro) ML distribuído/federado. Para o LLM: o original, o original + RAG, o QLoRA e o sistema completo com ferramentas.
- **Ablações:** sem observabilidade adaptativa, sem o predictor, sem correlação, sem o verifier.
- **Segmentar por** tipo de incidente, ambiente, hardware e carga.
- **Métricas:** PR-AUC, precisão/recall/F1, alarmes falsos por host por dia, antecedência da previsão, erro de horizonte, calibração/score de Brier, causa raiz top-k, sucesso das ferramentas, fundamentação, taxa de remediação segura, regressões, MTTR, tokens por episódio, CPU/RSS, p95/p99 da aplicação, perda de eventos, tráfego e latência de inferência.
- **Rigor:** divisões temporais e por host/cenário, seeds fixas, intervalos de confiança. Publique scripts, hardware, versões e **resultados negativos**.
