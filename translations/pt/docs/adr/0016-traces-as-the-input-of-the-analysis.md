# 0016. Traces como entrada da análise {#0016-traces-as-the-input-of-the-analysis}

- **Status:** Aceito
- **Data:** 2026-12-14
- **Decisores:** Dono do projeto

## Contexto {#context}

O [Experimento E0](../research-plan.md#e0-recorder-replay-and-baselines) precisa que uma execução seja gravada e reproduzida, para que cada afirmação sobre um detector, um baseline ou um modelo possa ser conferida de novo e para que exista o primeiro dado de treinamento. O replay precisa ser determinístico, barato o bastante para ficar sempre ligado e pequeno o bastante para ser guardado por dias em um host com 2 a 4 GB de RAM.

A rodada do agente tem duas metades. Os coletores leem o kernel e produzem amostras. A análise, que é o armazenamento, os observadores, o rastreador de incidentes e os sinks, transforma amostras e um instante em registros. A análise recebe o tempo como argumento e não depende de nada além da sua configuração. O ponto em que se faz o corte decide o que um replay consegue testar.

## Decisão {#decision}

Vamos gravar a entrada da análise: para cada rodada, as amostras e as interrupções de séries, escritas como linhas JSON, com cada série declarada uma única vez e referenciada por número. Um replay executa a análise sobre essas rodadas com qualquer configuração, por meio de `Agent::replay`, com o identificador de boot, o recurso e o intervalo tirados do cabeçalho do trace.

Cada arquivo contém as rodadas de uma execução e começa com um cabeçalho, de modo que qualquer arquivo rotacionado possa ser reproduzido sozinho. O gravador nunca acrescenta dados ao arquivo de uma execução anterior. O leitor recusa o que não consegue interpretar e tolera apenas uma última linha cortada.

## Alternativas consideradas {#alternatives-considered}

- **Gravar os arquivos que os coletores leem.** Um replay testaria também os coletores. Foi rejeitado por enquanto: os snapshots são muito maiores, dependem da versão do kernel, e os coletores têm suas próprias fixtures e testes com arquivos danificados. É na análise que estão as perguntas de pesquisa.
- **Gravar os registros.** Os sinks já fazem isso. Um replay de registros não testa nada, porque os observadores não rodam de novo.
- **Uma linha por amostra.** Simples, mas cada linha repete o nome da métrica, a unidade e os rótulos, o que dá cerca de cem bytes contra um par de números. Com o dicionário, uma rodada fica em cerca de dois quilobytes, e o arquivo continua legível com `jq` e algumas linhas de Python.
- **Um formato binário ou colunar.** Menor e mais rápido de ler. Acrescenta uma dependência e tira a inspeção a olho. O tamanho medido é de 19 megabytes por dia no intervalo padrão, o que ainda não o justifica.
- **Replay executando o agente real contra um host falso.** Reproduz os coletores, mas exige uma fixture por cenário e roda no ritmo do tempo real.

## Consequências {#consequences}

- **Positivo:** uma execução pode ser reproduzida quantas vezes se quiser, com regras, limiares e pacotes de modelos diferentes, com saída idêntica para entradas idênticas. O custo é de cerca de 23 microssegundos por rodada. O mesmo arquivo serve de dado de treinamento para o encoder autossupervisionado e pode ser lido sem Rust.
- **Negativo:** um replay não consegue encontrar um defeito em um coletor. Um trace carrega valores de rótulos, como pontos de montagem e nomes de hosts, e por isso é sensível. O formato é um compromisso: o número do esquema existe para que ele possa mudar, e leitores antigos recusam um esquema mais novo.
- **Desdobramentos:** medir a velocidade do replay em um trace de vários dias e a memória do gravador com uma ferramenta mais precisa. Acrescentar eventos de entidade quando a camada de entidades existir. Decidir sobre compressão e verificações de integridade dos arquivos rotacionados antes de compartilhar traces. Rever o formato se o tamanho diário virar uma restrição.
