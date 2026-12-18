# 0007. Modelos e detectores estatísticos são observadores {#0007-models-and-statistical-detectors-are-observers}

- **Status:** Aceito
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

O Sysora encontra problemas com dois tipos de componente. Os **detectores estatísticos** são código sem pesos: um limiar, uma previsão linear de esgotamento, um desvio robusto em relação a um baseline, uma mudança de nível sustentada. Os **modelos pequenos** são redes treinadas que atribuem uma pontuação a uma janela de medições recentes ([models.md](../models.md)). Ambos precisam das mesmas coisas:

- um histórico limitado de séries como entrada, lido em janelas;
- achados como saída, cada um com uma severidade e evidências;
- histerese, para que uma única rodada ruidosa não dispare e encerre um alerta;
- agrupamento dos achados em incidentes e entrega aos mesmos sinks;
- isolamento, para que um bug ou um arquivo de pesos ruim não derrube o agente e o host continue sendo observado.

O [ADR 0006](0006-ship-small-models-with-the-install.md) entrega os modelos pequenos dentro da instalação e exige que o agente recorra à detecção estatística quando um modelo é rejeitado. A pergunta de pesquisa de [vision.md](../vision.md) exige que os modelos sejam comparados com baselines estatísticos. As duas coisas ficam mais fáceis quando os dois tipos de componente compartilham um mesmo contrato.

Ainda não há pesos treinados. O formato do pacote, o loader, as verificações de integridade e o observador existem e são testados com pesos sintéticos. Este ADR define como os modelos se encaixam no agente. Ele não afirma que algum modelo supere um limiar.

## Decisão {#decision}

Vamos transformar todo detector em um **observador** e executar os modelos pequenos como observadores.

- Existe um único trait `Observer`, com dois métodos: `name` e `observe(update, output)`. A cada rodada, um observador recebe um `Update` (o instante, as amostras da rodada e todo o armazenamento de séries) e grava achados, amostras derivadas e falhas em um `Output`.
- Existe um único `Pipeline`. Ele executa os observadores em uma ordem fixa a cada rodada, captura panics e combina a saída deles. Primeiro vêm os detectores estatísticos, depois os modelos na ordem do manifesto e, por fim, qualquer observador que um programa que incorpora o agente acrescente com `AgentBuilder::observer`.
- Um modelo é um `ModelObserver`. Ele lê as janelas indicadas no manifesto, normaliza-as, executa a rede e publica o resultado como a série `model.score`, rotulada com o id do modelo. A pontuação é um número em [0, 1]. Os limiares do manifesto a transformam em achados de aviso e críticos, pela mesma histerese de todos os outros detectores.
- Os achados são a forma como um observador se expressa. Eles passam pelo mesmo rastreador de incidentes, pelos mesmos sinks e pelo mesmo arquivo de status. Um modelo não tem alertas, agendamento nem armazenamento próprios.
- Um modelo só entra no agente por meio de um pacote de modelos: um manifesto de esquema 1 e pesos em safetensors, verificados por SHA-256 e carregados dentro do orçamento de memória ([ADR 0004](0004-host-model-memory-budget.md)). Um modelo ausente, adulterado, não suportado ou acima do orçamento é rejeitado com um motivo, e o agente continua rodando com os observadores estatísticos.

O funcionamento está descrito em [observers.md](../observers.md).

## Alternativas consideradas {#alternatives-considered}

- **Um runtime de modelos separado, com agendamento, armazenamento e alertas próprios** — duplicaria a histerese, a deduplicação, o tratamento de falhas e a entrega, e dois fluxos de alertas teriam de ser conciliados. A pontuação de um modelo não poderia ser avaliada por limiar nem por previsão, como uma métrica. Comparar um modelo com um baseline dependeria de código de ligação.
- **Modelos só por trás do Reasoner** — toda detecção dependeria do Hub, o que contradiz os modelos pequenos em cada host e a primeira inicialização offline do [ADR 0006](0006-ship-small-models-with-the-install.md). O Reasoner é opcional e ainda não existe.
- **Modelos em um processo Python ao lado do agente** — quebra a regra de que nenhum Python roda nos hosts monitorados ([ADR 0002](0002-rust-as-primary-runtime-language.md)).
- **Detectores estatísticos como modelos** — um modelo mapeia uma janela para um número. Um limiar ou uma previsão também carrega estado por série, rótulos, níveis de severidade e evidências, que esse formato não comporta.

## Consequências {#consequences}

- **Positivo:**
  - Um modelo defeituoso não consegue derrubar o agente. Um panic é capturado e contado, três seguidos desativam apenas aquele observador e encerram os achados abertos dele, um erro de modelo é uma falha informada, e um pacote ruim deixa o agente com os detectores estatísticos.
  - A pontuação de um modelo é uma série comum. As regras de limiar, previsão, anomalia e mudança podem acompanhar `model.score` como qualquer métrica ([um exemplo](../configuration.md#watching-a-model-score)).
  - A histerese, o agrupamento de incidentes, os sinks, o arquivo de status e os próprios sinais vitais do agente (`agent.models_loaded`, `agent.models_rejected`, `agent.observer_faults_total`) valem para os modelos sem código extra.
  - Um modelo e um baseline estatístico rodam sobre os mesmos dados e informam no mesmo formato de registro, que é o de que os benchmarks de [models.md](../models.md#benchmarks-and-methodology) precisam.
  - Um novo detector ou um novo modelo não altera o loop do agente. Um programa que incorpora o agente pode adicionar o próprio detector com `AgentBuilder::observer` e obtém o mesmo agendamento, o mesmo isolamento, o mesmo relatório de status e o mesmo agrupamento de incidentes, sem mexer nos crates.
- **Negativo:**
  - O contrato é estreito. Um modelo lê janelas fixas de séries nomeadas e retorna uma pontuação em [0, 1]. Um modelo com várias saídas, por exemplo a probabilidade de falha em vários horizontes, precisa de vários modelos ou de um novo ADR que amplie o contrato.
  - Uma feature nomeia uma única série com exatidão, pelo nome da métrica e pelo conjunto completo de rótulos. Um modelo não pode dizer "qualquer sistema de arquivos".
  - A pontuação de um modelo entra no armazenamento de séries no fim da rodada, então uma regra que a acompanha só a vê uma rodada depois.
  - Os observadores rodam um após o outro no loop único do agente. Um panic é isolado; um travamento, não. Um observador lento alonga a rodada (`agent.tick_duration_seconds` mostra isso, e a regra padrão `agent.slow_rounds` a acompanha), e um que nunca retorna impede que o arquivo de status seja atualizado, então o `sysora health` passa a falhar.
  - O orçamento de memória conta a rede carregada (seus parâmetros em f32 e sua estrutura fixa), não os buffers que uma predição aloca. O [ADR 0004](0004-host-model-memory-budget.md) diz que as ativações e os buffers contam. Para as redes pequenas a diferença é pequena, mas ela precisa ser corrigida antes que cheguem modelos maiores.
  - A histerese de um modelo é fixa no código (dispara após 2 rodadas, encerra após 3). O manifesto não tem chave para isso.
- **Desdobramentos:**
  - Os modelos treinados (v0.2 no [roadmap](../roadmap.md)) precisam superar os baselines estatísticos nos mesmos cenários, com medições, antes de serem entregues em um pacote.
  - O [ADR 0002](0002-rust-as-primary-runtime-language.md) indica o ONNX como formato de exportação dos modelos pequenos e deixa em aberto o runtime de inferência e o contrato entre Python e Rust. O primeiro formato de pacote cobre redes densas (perceptrons de várias camadas): pesos em safetensors lidos por um forward pass de algumas dezenas de linhas, que não é um runtime de tensores. As outras arquiteturas (GRU, TCN) e o ONNX ainda precisam do próprio ADR, decidido por medição.
  - Decidir se os modelos precisam de histerese configurável.
