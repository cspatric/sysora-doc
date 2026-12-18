# 0002. Rust para o runtime, Python para IA e modelos {#0002-rust-for-the-runtime-python-for-ai-and-models}

- **Status:** Aceito
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

O agente do Sysora roda em hosts Linux de produção, inclusive em máquinas com 4 GB de RAM, ao lado de aplicações que nunca devem depender dele. Ele precisa ter um consumo de recursos pequeno e previsível, nenhuma pausa de coleta de lixo no caminho crítico, forte segurança de memória (ele interpreta logs não confiáveis e trata entradas de rede) e bom suporte a eBPF, I/O assíncrono e gRPC. Metas a validar: o agente, sem modelos opcionais no host, com ≤ 100 MB de RSS (os modelos no host têm o próprio orçamento de 100 MB, veja o [ADR 0004](0004-host-model-memory-budget.md)) e ≤ 1% de um núcleo em média.

O treinamento de modelos, por outro lado, depende do ecossistema de ML do Python (PyTorch, Transformers, PEFT).

O dono do projeto confirmou a divisão em 2026-12-11: Python para IA e modelos, Rust para todo o resto.

## Decisão {#decision}

- **Python** é usado para tudo o que diz respeito a IA e a modelos: preparação de dados, treinamento, ajuste fino, avaliação, quantização e exportação dos artefatos de modelo (ONNX para os modelos pequenos, GGUF para o Reasoner).
- **Rust** é usado para todo o resto: o daemon, a CLI, o runtime, a coleta, o processamento, o gateway, a orquestração, o mecanismo de políticas, o executor e os componentes de segurança.
- **Nenhum Python roda nos hosts monitorados.** O Rust consome os artefatos exportados; o Python nunca fica no caminho de execução.
- O único código não Rust permitido nas bordas é o mínimo de código de ligação que um ecossistema exige, como o launcher em JavaScript de que um pacote npm precisa. Qualquer outra exceção exige um novo ADR.

## Alternativas consideradas {#alternatives-considered}

- **Go** — rápido de escrever e bom para programação de rede, mas um runtime com coleta de lixo dificulta um consumo de recursos enxuto e previsível, e os ecossistemas de eBPF e de inferência estão menos alinhados aos objetivos.
- **C/C++** — consumo de recursos adequado, mas garantias de segurança de memória mais fracas para um componente que interpreta entradas não confiáveis.
- **Python para o agente** — rejeitado: pelo consumo de recursos e pela exigência de que nenhum Python seja carregado no host.

## Consequências {#consequences}

- **Positivo:** consumo de recursos pequeno, segurança de memória, um único binário estático por plataforma, bom encaixe com Tokio, Aya, tonic e rustls, e todo o ecossistema de ML para o treinamento.
- **Negativo:** uma barreira de contribuição mais alta; o código de treinamento e o código do runtime ficam em linguagens diferentes e precisam concordar nos formatos de modelo (ONNX) e nas definições das features.
- **Pontos em aberto:**
  - O pacote npm precisa de um launcher mínimo em JavaScript. É a exceção do código de ligação citada acima.
  - O Console é servido pelo Hub e exibido em um navegador. Ainda não está decidido se o front end dele pode evitar JavaScript escrito à mão (por exemplo, com páginas renderizadas no servidor), e isso deve ser resolvido quando o Console for projetado.
  - As metas de consumo de recursos ainda precisam ser validadas pelos testes de overhead da v0.1. Se não puderem ser cumpridas, este ADR será revisto.
- **Desdobramentos:** escolher o runtime de inferência (Candle, tract ou ONNX Runtime) por medição, em um ADR posterior, e definir o contrato entre as exportações do Python e o loader do Rust (esquema de features, dimensões, hashes, metadados de licença).
