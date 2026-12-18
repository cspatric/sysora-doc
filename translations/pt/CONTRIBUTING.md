# Contribuindo {#contributing}

O Sysora é uma proposta com uma parte construída: o agente observador v0.1. O código é um workspace Rust, e contribuições ao código, à documentação e aos [ADRs](docs/adr/README.md) são bem-vindas. O [docs/roadmap.md](docs/roadmap.md) diz o que está construído e o que está planejado.

## Idioma {#language}

Toda a documentação, as mensagens de commit e as issues são escritas em **inglês**. O código não tem comentários, veja [Desenvolvimento](#development). A especificação original, [Sysora.md](Sysora.md), está em português e é mantida como material de origem.

## Desenvolvimento {#development}

### Toolchain {#toolchain}

- **Rust.** O `rust-toolchain.toml` seleciona o canal estável com `rustfmt` e `clippy`. O workspace usa a edição 2024, e a versão mínima suportada do Rust é a 1.88, que o CI verifica com `cargo check`.
- **Python.** Apenas o `ml/` o usa, com Python 3.11 ou superior e o [uv](https://docs.astral.sh/uv/). Veja o [ml/README.md](ml/README.md#development) para os testes, o `ruff` e o `mypy`.
- **Ferramentas opcionais.** O `make deny` precisa do `cargo-deny`, e o `make docker` precisa do Docker.

### Alvos do make {#make-targets}

O `make help` imprime esta lista.

| Alvo | O que executa |
|---|---|
| `make build` | `cargo build --workspace --locked` |
| `make release` | Um build otimizado do binário `sysora` |
| `make test` | Todos os testes e doctests do workspace |
| `make fmt` | `cargo fmt --all` |
| `make fmt-check` | Falha quando o código não está formatado |
| `make lint` | `fmt-check`, depois `cargo clippy` com os avisos tratados como erros |
| `make doc` | `cargo doc` com os avisos do rustdoc tratados como erros |
| `make deny` | `cargo deny check`: licenças, avisos de segurança, proibições e fontes |
| `make run`, `make snapshot` | `sysora run` e `sysora snapshot` por meio do cargo |
| `make footprint` | Compila o binário de release e mede a CPU e a memória dele com `scripts/footprint.sh`, veja [Observabilidade](docs/observability.md#first-measurement) |
| `make cross-check` | Compila o binário de release e compara as suas métricas com `free`, `df`, `vmstat`, `ss` e `/proc`, e com `iostat` quando ele está instalado, neste host, com `scripts/cross-check.sh`, veja [Observabilidade](docs/observability.md#cross-checking-the-values) |
| `make docker` | Constrói a imagem de contêiner como `ghcr.io/cspatric/sysora:dev` |
| `make clean` | `cargo clean` |

Rode `make lint` e `make test` antes de abrir um pull request. O CI executa as mesmas verificações, mais `make doc`, `make deny`, a versão mínima do Rust, as verificações Python do `ml/` e os testes do `packages/npm`, em `.github/workflows/ci.yml`. Um segundo workflow, `.github/workflows/nightly.yml`, executa o [teste de robustez](#the-robustness-test) com muito mais seeds todos os dias.

### O teste de robustez {#the-robustness-test}

O `crates/collectors/tests/robustness.rs` danifica os arquivos que os coletores leem e verifica que nada quebra. Para cada seed, ele escreve um host falso em um diretório temporário e executa os coletores por três rodadas. Antes de cada rodada, aplica de uma a seis mutações a arquivos escolhidos ao acaso: trunca um arquivo, sobrescreve até oito bytes, troca uma palavra por um valor hostil, como `NaN`, `-1` ou `18446744073709551616`, repete ou remove uma linha, esvazia o arquivo ou acrescenta até 63 bytes aleatórios. O teste falha quando um coletor entra em pânico, e quando uma amostra não é finita, é negativa, é uma porcentagem acima de 100 ou não carrega o horário da sua rodada. As porcentagens das métricas `kernel.`, `cgroup.` e `agent.` podem passar de 100 e estão isentas. Um segundo teste no arquivo substitui todos os arquivos do host falso por bytes aleatórios, uma vez.

Isto é teste de mutação aleatória dos parsers. Não é fuzzing guiado por cobertura: um gerador com seed escolhe o dano, nada mede que código o dano alcança, nenhum corpus é mantido, e apenas os arquivos desse host falso são mutados. Os fuzz targets guiados por cobertura para os parsers continuam em aberto. O [roadmap](docs/roadmap.md#m0-honest-data-and-a-versioned-record) lista a hora noturna de fuzzing guiado por cobertura como não feita, e a [análise de lacunas](docs/gap-analysis.md#testing-and-evaluation) lista a lacuna como TE-1. Este teste ocupa o lugar deles até que existam, e a execução noturna não os substitui.

O `make test` executa o teste com 400 seeds, a partir da seed 0. `SYSORA_ROBUSTNESS_SEEDS` define a quantidade e `SYSORA_ROBUSTNESS_FIRST_SEED` define a primeira seed. Um valor que não seja um inteiro sem sinal é ignorado, e então o teste usa o padrão sem avisar.

### A execução noturna {#the-nightly-run}

O `.github/workflows/nightly.yml` executa o teste de robustez em modo release com 150.000 seeds todos os dias, e sob demanda, pela aba Actions, com uma quantidade de seeds e uma primeira seed que você escolhe. Ele nunca roda em um pull request, só pode ler o repositório (`contents: read`), não guarda credenciais depois do checkout e não usa segredos. A etapa que lê os dois números aceita apenas um inteiro de 1 a 999999999 para a quantidade e de 0 a 9999999999999999 para a primeira seed, de modo que um erro de digitação vira um erro e não uma execução silenciosa com os padrões.

Se você não informar uma primeira seed, a execução noturna começa no número de dias desde 1970-01-01 vezes a quantidade de seeds. Cada noite pega então uma nova faixa de seeds, e duas noites só se sobrepõem se a quantidade mudar entre elas. Isso explora danos novos de uma noite para a outra, com os mesmos tipos de mutação. Continua sendo mutação aleatória com seed, e não é o fuzzing guiado por cobertura que o roadmap pede.

A quantidade padrão foi dimensionada para levar cerca de 30 minutos em um runner de 2 núcleos. Isso é uma estimativa, não uma medição de um runner. Em modo release em uma máquina de desenvolvimento, 150.000 seeds levaram 661 segundos, e supõe-se que o runner seja 2,5 vezes mais lento, o que dá cerca de 28 minutos. Mais de quatro quintos desse tempo foram tempo de sistema, então o disco e o sistema de arquivos do runner vão importar. A primeira execução no GitHub, em 2026-12-16, passou em 47,5 minutos, contra o limite de 60 minutos do job, o que está bem acima da estimativa. O build e o teste são uma única etapa do job, então não se sabe o tempo do build sozinho, e se as execuções seguintes são mais rápidas é Verify. Olhe o tempo das próximas execuções antes de aumentar a quantidade de seeds.

### Reproduzir uma seed que falha {#reproducing-a-failing-seed}

Uma falha informa a seed e a rodada: `a collector panicked: seed 1234, round 1` para um pânico, e `seed 1234, round 1: <metric> <labels> = <value>` para um valor impossível. A seed fixa o dano. O gerador parte da seed vezes 31 mais a rodada, com aritmética modular, e o host falso é escrito pelo mesmo código, então o mesmo código encontra os mesmos arquivos. Um teste verifica que uma seed causa o mesmo dano toda vez, inclusive as seeds grandes.

O teste para na primeira falha da sua faixa, então a seed que ele informa é a menor que falha nessa faixa. Rode essa seed sozinha:

```console
$ SYSORA_ROBUSTNESS_FIRST_SEED=1234 SYSORA_ROBUSTNESS_SEEDS=1 cargo test --release --locked -p sysora-collectors --test robustness
```

Use o modo release, como faz a execução noturna. Um build de debug verifica o estouro aritmético, então uma falha pode ser diferente entre os dois perfis. Depois de uma correção, adicione um teste de regressão com um `FakeHost` que contenha o arquivo danificado, e rode a faixa inteira de novo, porque a próxima seed que falha só aparece quando a primeira passa.

### Regras que as ferramentas impõem {#rules-that-the-tooling-enforces}

- **Nenhum código unsafe.** O workspace define `unsafe_code = "forbid"`.
- **Nenhum `unwrap`, `expect` nem `panic!` fora dos testes.** O Clippy avisa sobre `unwrap_used`, `expect_used`, `panic`, `todo`, `unimplemented` e `dbg_macro`, e o `make lint` transforma os avisos em erros. O `clippy.toml` os permite nos testes. Retorne um erro tipado no lugar deles.
- **Sem impressão.** `print_stdout` e `print_stderr` geram avisos. A linha de comando escreve pelos handles que recebe, e o agente registra logs com `tracing`.
- **Clippy `all` e `pedantic`** estão ativados, com alguns lints pedantic desligados no `Cargo.toml` do workspace. Os tipos públicos implementam `Debug`, porque `missing_debug_implementations` avisa.
- **A formatação** segue o `rustfmt.toml`: largura máxima de 100 colunas. O `.editorconfig` define o resto.
- **A documentação é gerada sem avisos.** O `make doc` falha em um link quebrado em um comentário de documentação ou em um README.
- **Doctests dos READMEs.** O `lib.rs` de cada crate começa com `#![doc = include_str!("../README.md")]`, então cada bloco `rust` no README de um crate é compilado e executado pelo `make test`. Um exemplo de README precisa funcionar. Marque um bloco como `rust,ignore` apenas quando ele não puder ser executado.
- **As dependências** são verificadas pelo `cargo-deny` contra as licenças e as fontes em `deny.toml`. Adicione uma dependência apenas quando ela merecer o seu lugar, e registre o motivo na mensagem do commit.

### Regras que a revisão impõe {#rules-that-review-enforces}

Nenhum lint verifica estas regras, então um revisor vai verificar.

- **Nenhum comentário no código.** Nomes e tipos dizem o que o código faz. Um motivo pertence à mensagem do commit, ao README do crate ou a um ADR. O mesmo vale para o código Python, onde o `ruff` também sinaliza código comentado.
- **Estrutura de nível de biblioteca.** Cada crate tem um README que o explica, com um exemplo que roda. Os itens públicos são pequenos e tipados. Os erros são enums com `thiserror`.
- **Os testes constroem árvores de diretórios falsas** com `HostPaths::under`, como faz o `FakeHost` em `crates/collectors/src/testing.rs`, para que deem o mesmo resultado em qualquer host. Não faça um teste depender do próprio `/proc` da máquina.
- **A configuração é estrita.** Uma chave nova tem um valor padrão, uma regra de validação quando pode estar errada e uma entrada em [docs/configuration.md](docs/configuration.md). Chaves desconhecidas continuam sendo erros ([ADR 0009](docs/adr/0009-toml-configuration.md)).
- **O agente só lê.** Uma mudança que escreva fora do arquivo de status, dos sinks e dos logs, ou que abra uma conexão de rede ou um socket para outro processo, precisa antes de um ADR ([ADR 0008](docs/adr/0008-cloud-native-agent-contract.md), [ADR 0017](docs/adr/0017-container-names-from-the-runtime-socket.md)).

### Adicionar um coletor {#adding-a-collector}

Um coletor lê arquivos do kernel e retorna amostras. Os 13 que existem estão em `crates/collectors/src`, e `load.rs` é o menor exemplo.

1. **Declare as métricas** na lista `define_metrics!` em `crates/collectors/src/metric.rs`: uma constante, um nome, um tipo e uma unidade. Os testes desse arquivo exigem nomes únicos em snake case minúsculo separado por pontos, uma unidade que corresponda ao sufixo (`_bytes`, `_percent`, `_seconds`, `_per_second`, `_bytes_per_second`), e `_total` apenas em contadores.
2. **Escreva o coletor** em um arquivo novo. Implemente `Collector`: `name` retorna o nome do coletor, e `collect` monta as amostras de uma rodada. Leia todo arquivo por meio de `context.paths` (`proc_path`, `sys_path`), nunca por um caminho absoluto, para que um contêiner e um teste possam redirecioná-lo. Use `SampleBuffer` para montar as amostras com o timestamp da rodada, e `RateTracker` para transformar um contador em uma taxa. Uma taxa não tem valor na primeira rodada. Um arquivo ausente vira um `CollectError`, e um coletor que nunca funcionou é então reportado como `unavailable` e não como uma falha.
3. **Registre-o** em `crates/collectors/src/settings.rs`: adicione uma variante de `CollectorKind`, coloque-a em `ALL` (cujo tamanho muda) e em `as_str`, e adicione-a ao `match` em `CollectorsSettings::collector`. Os testes ali verificam o número de coletores, então atualize-os. Adicione o `mod` e o `pub use` ao `lib.rs`. Se ele precisar de limites, adicione uma struct de configurações com `#[serde(default, deny_unknown_fields)]` como campo de `CollectorsSettings`, que a configuração do agente incorpora.
4. **Teste-o** com um `FakeHost` que contenha os arquivos, cobrindo uma leitura normal, um arquivo ausente e um malformado. Estenda `crates/collectors/tests/full_host.rs` quando o coletor fizer parte de um host completo.
5. **Documente-o:** a tabela de coletores em `crates/collectors/README.md`, a tabela de fontes e as chaves em [docs/configuration.md](docs/configuration.md#collectors), a tabela de métricas em [docs/observability.md](docs/observability.md#what-the-v01-agent-collects) e uma entrada em [CHANGELOG.md](CHANGELOG.md).

### Adicionar uma regra padrão {#adding-a-default-rule}

As regras padrão são funções Rust em `crates/observers/src/defaults.rs`, agrupadas por domínio: `memory_rules`, `cpu_rules`, `storage_rules`, `network_rules`, `kernel_rules`, `container_rules` e `agent_rules` para as regras de limiar, e depois `default_forecast_rules` e `default_anomaly_rules`.

1. **Adicione a regra** com o builder que as regras vizinhas usam: um id da forma `<domain>.<name>`, uma descrição de uma linha, a métrica, o domínio e os limites com `.warn()` e `.crit()`. Adicione `.labeled(key, value)` para selecionar uma série, `.on_delta()` para um contador, e `.sustain(raise, clear)` quando 3 e 3 rodadas não servirem.
2. **Observe uma métrica que existe.** O `crates/agent/tests/catalog.rs` falha quando uma regra padrão observa uma métrica que nenhum coletor nem nenhum indicador vital do agente produz (`every_default_rule_watches_a_metric_the_agent_produces`). O mesmo arquivo verifica que os nomes de métricas dos coletores e do agente nunca colidem, e que a configuração padrão monta um pipeline. Uma regra para uma métrica que ainda não existe precisa antes do seu coletor.
3. **Mantenha o conjunto de regras válido.** Os testes em `defaults.rs` exigem que toda regra seja válida, que os ids sejam únicos entre os conjuntos de limiar, previsão e anomalia, e que toda janela de previsão caiba na capacidade padrão das séries.
4. **Documente-a** nas tabelas de regras padrão de [docs/configuration.md](docs/configuration.md#default-rules) à mão, e atualize a contagem de regras onde ela aparece: `README.md`, `docs/architecture.md`, `docs/roadmap.md` e `docs/configuration.md`.

Um novo tipo de detector, em vez de uma nova regra, é um `Observer`. O [docs/observers.md](docs/observers.md#adding-a-detector) mostra como.

### Publicação de versões {#releasing}

Um release é um pull request de versão, uma tag e uma execução de workflow. Os passos, as verificações depois de cada um e o que não pode ser desfeito estão em [docs/releasing.md](docs/releasing.md). Enviar uma tag que começa com `v` inicia o workflow `release`, e uma versão publicada no npm nunca pode ser reutilizada, então crie a tag apenas a partir de um `main` cujo CI esteja verde.

## Mensagens de commit {#commit-messages}

Este projeto usa [Conventional Commits](https://www.conventionalcommits.org/).

```text
<type>(<optional scope>): <short summary in the imperative mood>

<optional body explaining what and why, wrapped at ~72 columns>
```

- Resumo: modo imperativo, minúsculas depois do tipo, sem ponto final, idealmente ≤ 72 caracteres.
- Uma mudança lógica por commit.

| Tipo | Use para |
|---|---|
| `docs` | Apenas documentação |
| `feat` | Uma nova funcionalidade |
| `fix` | Uma correção de bug |
| `refactor` | Mudança de código que não corrige um bug nem adiciona uma funcionalidade |
| `perf` | Melhoria de desempenho |
| `test` | Adição ou correção de testes |
| `build` | Sistema de build ou dependências |
| `ci` | Configuração do CI |
| `chore` | Manutenção que não se encaixa em outro lugar |

Exemplos:

```text
docs(architecture): clarify Hub failure behavior
feat(agent): add cgroups v2 memory collector
docs(adr): propose collection strategy
```

## Convenções de documentação {#documentation-conventions}

- Informe o status com honestidade. Tudo o que não está implementado é descrito como uma proposta e marcado como Conceptual.
- Apresente números como **metas**, nunca como resultados, até que sejam medidos por um benchmark real.
- Marque como *verify* os fatos externos que precisam de verificação (licenças, disponibilidade de nomes, revisões de modelos).
- Não descreva um modelo derivado como pré-treinado do zero.
- Registre as decisões importantes como ADRs em vez de editar o histórico.
- Todo comando, flag, chave e valor padrão da documentação vem do código. Os blocos de configuração e de comandos não têm comentários. Explique no texto.
- Um bloco TOML apresentado como funcional precisa ser lido pelo parser e passar no `sysora config check`. Marque com `toml conceptual` um bloco que mostra um design que não existe.
- Mantenha o changelog em [CHANGELOG.md](CHANGELOG.md) atualizado: um item em Unreleased para cada capacidade que você adicionar.

## Registros de decisão de arquitetura {#architecture-decision-records}

Copie [docs/adr/template.md](docs/adr/template.md), numere-o em sequência e adicione-o ao índice de ADRs. Não edite um ADR aceito para mudar a sua decisão; substitua-o por um novo.

## Conduta {#conduct}

Todas as pessoas que participam seguem o [código de conduta](CODE_OF_CONDUCT.md).

## Licença {#license}

O Sysora é licenciado sob [Apache-2.0](LICENSE). Salvo indicação em contrário, qualquer contribuição que você enviar é licenciada sob os mesmos termos (seção 5 da licença). Registre a licença de qualquer modelo, dataset ou dependência de terceiros que você adicionar; para modelos, veja [docs/third-party-models.md](docs/third-party-models.md).

## Segurança {#safety}

Não adicione código nem documentação que normalize ações privilegiadas, a publicação de pacotes ou o envio de dados para fora sem autorização explícita. A injeção de falhas pertence apenas ao laboratório isolado, nunca à produção. Para reportar uma vulnerabilidade, siga o [SECURITY.md](SECURITY.md) e não abra uma issue pública.
