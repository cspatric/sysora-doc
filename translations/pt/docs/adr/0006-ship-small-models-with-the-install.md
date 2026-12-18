# 0006. Entregar os modelos pequenos com a instalação; conectar apenas o Reasoner {#0006-ship-the-small-models-with-the-install-connect-only-the-reasoner}

- **Status:** Aceito
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

O Sysora usa cinco níveis de modelos ([models.md](../models.md#model-tiers-what-runs-where)). Os níveis 0 a 3 são pequenos: código sem pesos, os microagentes Nano, o Predictor e os modelos Embed e Verifier do Hub. Juntos, somam alguns MB em um host e dezenas de MB no Hub (estimativas). O nível 4, o Reasoner, é um LLM de 1,5B–4B, com cerca de 1–3 GB em Q4. Ele é central e opcional.

A proposta anterior incluía, no máximo, os modelos Nano, baixava o Predictor e os modelos do Hub com `sysora models pull` e nunca incluía pesos de terceiros.

O dono do projeto quer que o usuário instale a biblioteca **já com os modelos menores** e só precise se preocupar com o **modelo maior**: a conexão dele e as configurações em torno dele.

Restrições que continuam valendo: o `npm install` não pode baixar modelos pesados nem instalar um serviço privilegiado; tudo o que é baixado usa uma revisão fixada e verificação de hash; os modelos do host compartilham um orçamento de 100 MB ([ADR 0004](0004-host-model-memory-budget.md)); nenhum dado sai da rede por padrão.

## Decisão {#decision}

Vamos entregar todos os modelos, exceto o Reasoner, **dentro do release**, e fazer do Reasoner o **único modelo que o usuário precisa configurar**.

1. **Os níveis 0 a 3 vêm com a instalação.** Os pesos são arquivos nos pacotes publicados. Nenhum script de instalação os baixa, nada é buscado na primeira inicialização e o agente funciona offline desde a primeira execução.
2. **O nível 4 nunca é incluído.** Ele é opcional, grande e depende do hardware em que roda.
3. **Os pesos incluídos são descritos por um manifesto**: id do modelo, versão, SHA-256 de cada arquivo, licença e origem, e a versão do esquema de features que o modelo espera. O agente verifica os hashes e a versão do esquema ao carregar um modelo. Um modelo que falha na verificação, ou que não cabe no orçamento do host, não é carregado. O agente recorre às estatísticas do nível 0 e informa isso.
4. **O pipeline de release obtém os pesos, não o usuário.** Ele busca os pesos do próprio Sysora no registro de modelos e os pesos de terceiros no publicador original, na revisão fixada, verifica-os e os empacota.
5. **Um modelo de terceiros só pode ser incluído quando todas estas condições são atendidas.** A licença dele permite a redistribuição e as obrigações do §4 da Apache-2.0 são cumpridas no pacote (texto da licença, avisos, alterações indicadas; veja [third-party-models.md](../third-party-models.md#usage-patterns)). A revisão da licença está em dia para a revisão fixada. O modelo superou um baseline do Sysora ou estatístico nos benchmarks, para que nada seja entregue sem ser usado. Caso contrário, ele é baixado sob demanda.
6. **O Reasoner é configurado no Hub.** Os agentes nunca entram em contato com ele. O usuário escolhe uma de quatro opções: deixá-lo sem configurar (o padrão); baixar um modelo local com `sysora models pull reasoner-4b` e deixar o Hub servi-lo; apontar o Hub para um endpoint compatível com a OpenAI que o próprio usuário executa; ou apontá-lo para uma API externa. Um endpoint fora da rede do próprio usuário é um opt-in explícito, e a evidência enviada a ele é mascarada antes.
7. **O `sysora models pull` continua valendo para os modelos que não estão no release**: o Reasoner e qualquer variante opcional maior ou de terceiros.

## Alternativas consideradas {#alternatives-considered}

- **Baixar os modelos pequenos na primeira execução** — deixa o pacote menor, mas exige acesso à rede na primeira inicialização, acrescenta um modo de falha e inviabiliza instalações offline e air-gapped, que a especificação pede para suportar.
- **Um pacote de modelos separado, que o usuário instala** — um passo a mais, justamente o que esta decisão elimina. Dividir os pesos em pacotes que são instalados automaticamente como dependências continua possível (veja os desdobramentos).
- **Incluir também o Reasoner** — 1–3 GB por instalação para um componente que a maioria dos hosts nunca executa, e contra a regra de que o `npm install` não baixa modelos pesados.

## Consequências {#consequences}

- **Positivo:** a primeira inicialização funciona offline e não exige configuração de modelos. O único passo opcional é conectar o Reasoner. Binário e pesos são publicados e testados como uma unidade, então não podem sair de sincronia.
- **Negativo:** os pacotes ficam maiores (alguns MB em um host nos tamanhos iniciais, dezenas de MB para os modelos do Hub; ambos são estimativas). Corrigir um modelo exige um novo release. Incluir pesos de terceiros cria obrigações de redistribuição. O pipeline precisa gerar os pesos de forma reproduzível a partir de entradas fixadas.
- **Desdobramentos:**
  - Ainda **não há pesos treinados**. Até que os primeiros modelos existam (v0.2), uma instalação contém apenas o nível 0. Este ADR define como os modelos são entregues, não que eles existam.
  - Decidir se os pesos são **embutidos no binário ou entregues como arquivos** ao lado dele. Arquivos facilitam o `sysora models list` e a verificação e permitem que o Lab troque pesos sem recompilar. Embutir resulta em um único executável.
  - Separar os pesos em um **pacote do host** e um **pacote do Hub**, para que um host monitorado não carregue os modelos do Hub. Definir um orçamento de tamanho de download para o pacote do host.
  - Definir o formato do manifesto e decidir se se acrescenta uma assinatura ao hash (a especificação diz "hash/assinatura").
  - Definir as configurações do Reasoner e sua verificação de saúde, e como o `sysora doctor` as informa.
