# Distribuição e produto {#distribution-and-product}

> Proposta. As únicas coisas publicadas são os pré-lançamentos `v0.1.0-alpha.1` e `v0.1.0-alpha.2`, no GitHub com suas imagens de contêiner no `ghcr.io`, e os três pacotes npm da `0.1.0-alpha.1`. Nada é publicado no crates.io. Os nomes dos pacotes não foram verificados e podem mudar.
>
> Status. O repositório constrói um binário estático e uma imagem de contêiner, e o workflow de release publicou os dois para a `v0.1.0-alpha.1` e a `v0.1.0-alpha.2`. Um mantenedor publicou à mão, a partir dos tarballs, os três pacotes npm da `0.1.0-alpha.1`. O repositório também tem uma unit do systemd e manifestos do Kubernetes. [O que existe hoje](#what-exists-today) separa esses itens do job `npm` do workflow de release, que não rodou, e da assinatura, do `sysora models pull` e do Hub, que são Conceptual.

## Ecossistema {#ecosystem}

Sysora Core (daemon), Nano (microagentes), Predictor, Reasoner/Cortex, Verifier, Hub, Lab, Bench, SDK e Console.

## Canais {#channels}

| Canal | Conteúdo | Status |
|---|---|---|
| GitHub | Código-fonte e releases, em um único monorepo ([ADR 0005](adr/0005-single-monorepo-under-apache-2-0.md)) | O código-fonte está publicado. O workflow de release rodou para as tags `v0.1.0-alpha.1` em 2026-12-14 e `v0.1.0-alpha.2` em 2026-12-15, e criou para cada uma um pré-lançamento com dois tarballs e seus arquivos SHA-256. |
| crates.io | Crates do Rust | Conceptual. O workspace define `publish = false`. |
| npm | O launcher `sysora` e um pacote com o binário para cada plataforma. O SDK é Conceptual. | Construído e testado a partir dos artefatos do release em [`packages/npm`](../packages/npm/README.md). A `0.1.0-alpha.1` foi publicada à mão em 2026-12-14, sob a dist-tag `next`, e o registry também aponta `latest` para ela. As versões seguintes devem vir do workflow de release, que ainda não rodou, veja [Publicando no npm](#publishing-to-npm). |
| Hugging Face | Pesos de modelos, adapters e datasets | Conceptual. Os pesos do `sysora-trained` vão dentro dos pacotes abaixo, e nada é publicado no Hugging Face. |
| Docker Hub / outro registry | Imagens do Hub e do Lab | Conceptual. A imagem do agente está em `ghcr.io/cspatric/sysora`, veja abaixo. |
| Site do projeto | Documentação, instalação, arquitetura, fichas de modelos, benchmarks, guias de segurança | Conceptual. A documentação está em `docs/`. |

## O que existe hoje {#what-exists-today}

| Artefato | Status |
|---|---|
| Binário estático `sysora` para `x86_64-unknown-linux-musl` e `aarch64-unknown-linux-musl` | O `.github/workflows/release.yml` o constrói quando uma tag `v*` é enviada, em um tarball com `LICENSE`, `README.md`, o arquivo da unit e a configuração de exemplo, e um arquivo SHA-256. A partir da `v0.1.0-alpha.3`, o tarball também traz o pacote de modelos `sysora-trained` em `share/sysora/models`, que o workflow confere com o binário que acabou de construir. O workflow rodou para a `v0.1.0-alpha.1` e a `v0.1.0-alpha.2`. Os dois builds passaram todas as vezes, e cada binário rodou `sysora version` em um runner da própria arquitetura. O binário x86_64, linkado como `static-pie`, também rodou `sysora version` e `sysora doctor` em um host de desenvolvimento. O binário aarch64 não rodou nada além desse passo. |
| Imagem de contêiner `ghcr.io/cspatric/sysora` para `linux/amd64` e `linux/arm64` | O `Dockerfile` a constrói sobre uma base distroless nonroot, e o mesmo workflow a publica. A `0.1.0-alpha.1` e a `0.1.0-alpha.2` estão publicadas, e uma requisição sem credenciais lista as tags delas. Para a `0.1.0-alpha.1`, ela também leu o manifesto. O manifesto é um índice com uma imagem para cada plataforma e um manifesto de attestation para cada imagem, cujo conteúdo não foi lido. A imagem amd64 tem cerca de 11 MB e rodou com o seu comando padrão em um host Docker: o `sysora doctor` passou e a verificação de saúde reportou saudável. A imagem arm64 não foi executada. O job `image` levou 14,5 minutos, 13,9 deles no passo de build, em que a metade arm64 é compilada sob emulação QEMU, o provável motivo. O build nativo de cada tarball levou cerca de um minuto. A partir da `0.1.0-alpha.3`, a imagem traz o pacote de modelos `sysora-trained` em `/usr/share/sysora/models`. Um build amd64 dela, feito com o Docker 29 em uma máquina virtual, listou e verificou os três modelos, o `sysora doctor` os reportou carregados e o agente os carregou na inicialização. A imagem arm64 com o pacote de modelos não foi construída. |
| Unit do systemd | `deploy/systemd/sysora.service`, no tarball. |
| DaemonSet do Kubernetes | `deploy/kubernetes/`, somente no repositório. |
| Configurações de exemplo | `deploy/config/sysora.toml` e `deploy/kubernetes/sysora.toml`. |
| Pacotes npm `sysora`, `@sysora/cli-linux-x64` e `@sysora/cli-linux-arm64` | O `packages/npm` contém o launcher, o script que prepara os pacotes a partir dos tarballs do release, o script que os publica e os testes deles, que rodam no CI. O job `npm` do workflow de release publica depois de uma aprovação, quando a variável de repositório `NPM_PUBLISH` é `true`. O script de build e um dry run do script de publicação rodaram nos tarballs da `v0.1.0-alpha.1`, e o launcher e o pacote x86_64 preparados, instalados offline a partir de tarballs locais, rodaram `sysora version` e `sysora doctor`. Um mantenedor então publicou os três pacotes à mão em 2026-12-14, e o registry serve os checksums dos pacotes preparados. O `npm install -g sysora@next` a partir do registry, com o cache do npm vazio e em um prefixo descartável, rodou `sysora version` e `sysora doctor` no Node 22.22.2 e no Node 24.24.0, no host de desenvolvimento x86_64. O pacote aarch64 não foi instalado em um host arm64. A partir da `0.1.0-alpha.3`, o workflow de release prepara o pacote de modelos `sysora-trained` nos dois pacotes de plataforma, onde a linha de comando o encontra ao lado do binário ([ADR 0021](adr/0021-model-pack-next-to-the-binary.md)). Um ensaio desse build usou substitutos locais para os dois tarballs e o binário estático x86_64 de `af0ed9b`. Com `--models models/sysora-trained`, o build preparou o pacote de modelos nos dois pacotes de plataforma, o dry run do script de publicação listou os cinco arquivos dele em cada um e, com o launcher e o pacote x86_64 instalados offline a partir de tarballs locais, `sysora models list` e `sysora doctor` carregaram os três modelos com um diretório home vazio e sem configuração. O pacote aarch64 foi preparado e não foi executado, e nenhum pacote npm com um pacote de modelos foi publicado. O job `npm` não rodou. |
| Releases assinados e artefatos assinados | Conceptual. O workflow de release publica arquivos SHA-256 e não assina nada, então um checksum detecta um download danificado e não um adulterado. |
| Pesos de modelos | O pacote de modelos `sysora-trained` em `models/sysora-trained`, três modelos Nano de 69 KiB no total, com licença Apache-2.0. A partir da `v0.1.0-alpha.3`, os tarballs do release, a imagem de contêiner e os pacotes de plataforma do npm o trazem ([sua ficha](../models/sysora-trained/README.md)). |
| `sysora models pull` | Conceptual |
| Imagens do Hub e do Lab | Conceptual |

[Implantação](deployment.md) explica como instalar e rodar o que existe.

## Licença {#license}

**Apache-2.0** para o código e a documentação do próprio Sysora, com o texto padrão em [LICENSE](../LICENSE) ([ADR 0005](adr/0005-single-monorepo-under-apache-2-0.md)). As licenças de dependências, modelos e datasets são separadas: cada uma é revisada por conta própria e deve ser preservada e atribuída. Os pesos que o Sysora treina do zero também são Apache-2.0, como são os do `sysora-trained`. Um derivado de um modelo de terceiros mantém os termos originais ([third-party-models.md](third-party-models.md)), e as licenças de datasets ainda não foram decididas.

## O que você instala e o que você conecta {#what-you-install-and-what-you-connect}

Conceptual. Esta é a instalação-alvo. Na v0.1, o binário é o agente e a linha de comando, sem um Hub, o empacotamento é um tarball, uma imagem, um arquivo de unit e o npm, e os pesos que acompanham são os três modelos Nano do `sysora-trained`.

A instalação inclui todos os modelos, menos um. Você instala uma vez, o agente funciona offline na primeira inicialização, e a única configuração relacionada a modelos é conectar o modelo grande, o Reasoner ([ADR 0006](adr/0006-ship-small-models-with-the-install.md)).

```mermaid
flowchart TD
  NPM["npm install -g sysora"] --> WRAP["Wrapper JS mínimo<br/>(spawn, sem shell)"]
  NPM --> BIN["Binário Rust por plataforma<br/>agente, CLI, Hub"]
  NPM --> W12["Pesos: Nano do nível 1,<br/>Predictor do nível 2"]
  NPM --> W3["Pesos: Embed, Verifier<br/>do nível 3 (Hub)"]

  subgraph BUNDLED["Incluído na instalação: funciona offline desde a primeira inicialização"]
    T0["Detectores estatísticos do nível 0<br/>(código no binário)"]
    T1["Microagentes Nano do nível 1"]
    T2["Predictor do nível 2"]
    T3["Embed, Verifier do nível 3"]
  end

  BIN --> T0
  W12 --> T1
  W12 --> T2
  W3 --> T3

  subgraph CONNECT["Você conecta: a única configuração de modelo"]
    T4["Reasoner do nível 4<br/>1,5B-4B, 1-3 GB em Q4"]
  end

  CFG["Configuração do Hub:<br/>models.reasoner"] -. "opcional" .-> T4
  PULL["sysora models pull reasoner-4b<br/>(explícito, revisão fixada, verificação de hash)"] -. "opcional" .-> T4
```

Instalar o pacote nunca baixa modelos pesados e nunca instala um serviço privilegiado. Os modelos pequenos são arquivos dentro dos pacotes, e não o resultado de um script de instalação. Os níveis de modelos são explicados em [models.md](models.md#model-tiers-what-runs-where).

## Primeira execução {#first-run}

No repositório, existem a instalação, a configuração, a verificação de um host e o início e a parada do agente em segundo plano. O pacote npm `0.1.0-alpha.1` tem a instalação e as verificações. Enquanto toda versão for um pré-lançamento, peça ao npm a tag `next`:

```console
$ npm install -g sysora@next
$ sysora version
$ sysora doctor
```

O npm não executa nenhum script de instalação e não baixa nada além dos pacotes, então nada é configurado na hora da instalação. Em um build do repositório, a configuração é um comando: o `sysora init` faz algumas perguntas e escreve um arquivo de configuração, e o `sysora` sozinho em um terminal, antes de existir qualquer arquivo de configuração, abre um menu que oferece a mesma configuração. Ele oferece apenas as opções que o agente lê hoje, veja [cli.md](cli.md#init). A `0.1.0-alpha.1`, a única versão no npm antes da `0.1.0-alpha.3`, não tem nem `init` nem o menu, e não tem nenhum destes: `agent start`, `agent stop`, `stop`, `incidents`, `diagnose` e `models install`. Um build a partir do código-fonte tem todos eles. O `sysora agent start` roda o agente em segundo plano como o usuário atual, e o `sysora stop` o para, veja [cli.md](cli.md#agent-start). Sob um gerenciador de serviços, é a unit que inicia o agente, veja [Implantação](deployment.md#bare-metal-or-vm-with-systemd).

Conceptual. A primeira execução deve terminar com um agente que já tem seus modelos pequenos, porque eles vêm no pacote:

```bash
npm install -g sysora
sysora init
sysora agent start
sysora doctor
```

O agente inicia com os níveis 0 a 2 carregados e não precisa de nenhum download nem de rede. O `sysora doctor` reporta os modelos carregados e `reasoner: not configured`. Isso basta para observar, detectar e prever. O diagnóstico em linguagem natural precisa do Reasoner. Uma parte ainda não é verdadeira: o `doctor` não tem uma linha para o Reasoner.

A partir de um build do código-fonte, o que funciona hoje é:

```console
$ cargo build --release --locked -p sysora-cli
$ target/release/sysora init
$ target/release/sysora doctor
$ target/release/sysora agent start
$ target/release/sysora status
$ target/release/sysora stop
```

O `sysora run`, em vez disso, roda o agente em primeiro plano. O `sysora diagnose` roda uma verificação curta sem um agente, e o `sysora incidents` lista os incidentes que um agente escreveu. A partir da `0.1.0-alpha.3`, o agente também inicia os três modelos Nano do `sysora-trained` quando a sua instalação traz o pacote de modelos, e um build a partir do código-fonte começa só com o nível 0. O `sysora doctor` reporta o pacote de modelos em uma linha `models` e não tem uma linha para o Reasoner. Não precisa de nenhum download nem de rede. Veja o [README](../README.md#quick-start) e [Implantação](deployment.md).

## Conectando o Reasoner {#connecting-the-reasoner}

Conceptual. Não há Hub nem Reasoner, e o `sysora models pull` não existe.

O Reasoner é opcional e é o único modelo que você configura. Ele é configurado **no Hub**: os agentes nunca o contatam. Conectar agentes a um Hub (enrollment, mTLS) é um passo separado, necessário só com mais de um host.

```mermaid
flowchart TD
  Q{"Você quer um diagnóstico<br/>em linguagem natural?"}
  Q -- não --> N["Deixe o Reasoner desativado.<br/>Todo o resto continua funcionando."]
  Q -- sim --> W{"Onde o modelo vai rodar?"}
  W -- "No host do Hub" --> L["Baixe o reasoner-4b;<br/>o Hub o serve"]
  W -- "Em um servidor que você opera" --> E["Defina o endpoint<br/>(compatível com a OpenAI)"]
  W -- "Em um provedor de terceiros" --> X["Defina o endpoint e aceite<br/>enviar evidências mascaradas"]
```

| Opção | O que você faz | Para onde vai a evidência do incidente |
|---|---|---|
| **Não configurado** (padrão) | Nada. A detecção, a previsão e as recomendações baseadas em regras continuam funcionando nos níveis de autonomia L0–L2. | Para lugar nenhum |
| **Modelo local** | `sysora models pull reasoner-4b`. O Hub o serve com o llama.cpp. Precisa de cerca de 2–3 GB de disco para os pesos Q4, e de RAM ou uma GPU dimensionadas por medição. | Fica na sua rede |
| **Um endpoint que você opera** | Defina o endpoint de um servidor compatível com a OpenAI, por exemplo o servidor do llama.cpp. | Fica na sua rede, se o servidor ficar |
| **Uma API externa** | Defina o endpoint e aceite explicitamente. | **Sai da sua rede.** A evidência é mascarada antes. Leia os termos do provedor. |

Illustrative. Configurações do Hub. O esquema real não é final, e o Hub não existe:

```toml conceptual
[reasoner]
enabled = true
endpoint = "http://localhost:8080/v1"
model = "reasoner-4b"
api_key_env = "SYSORA_REASONER_KEY"
```

O `api_key_env` nomeia uma variável de ambiente, então a chave não é guardada no arquivo. Com `enabled = false`, o padrão, o Hub não contata nenhum modelo. O Predictor faz parte da instalação e não precisa de nenhuma configuração.

O agente tem a sua própria configuração, e o orçamento de modelos do host que há nela é real. Uma tabela `[reasoner]` não é aceita pelo agente, que recusa chaves que não conhece:

```toml
[models]
enabled = true
dir = "/usr/share/sysora/models"
memory_budget_mb = 100
```

As chaves do agente estão em [Configuração](configuration.md#models). O esboço anterior desta página usava YAML e a chave `host_budget_mb`. O formato implementado é TOML ([ADR 0009](adr/0009-toml-configuration.md)), e a chave é `memory_budget_mb`.

## Binários e npm {#binaries-and-npm}

- Linux **x86_64** e **ARM64**. O workflow de release constrói os dois como binários musl estáticos. Ele rodou para a `v0.1.0-alpha.1`, e cada binário rodou `sysora version` em um runner da própria arquitetura.
- Os pacotes npm são o `sysora`, um launcher em Node, e um pacote com o binário para cada plataforma, `@sysora/cli-linux-x64` e `@sysora/cli-linux-arm64`. O launcher lista os pacotes de plataforma como dependências opcionais fixadas na própria versão, então o npm instala apenas o que corresponde ao host. O launcher repassa os seus argumentos ao binário **sem um shell**, repassa SIGHUP, SIGINT, SIGQUIT, SIGTERM, SIGUSR1, SIGUSR2 e SIGALRM, e termina com o código de saída do binário ([`packages/npm`](../packages/npm/README.md)). Ele serve para uso interativo e para CI. Um serviço roda o binário nativo, porque o launcher fica residente (cerca de 44 MiB) e o Node não inicia sob o `MemoryDenyWriteExecute=yes` da unit reforçada.
- Nenhum pacote executa um script de instalação nem baixa nada. Instalar com `--omit=optional` não deixa nenhum binário, e o launcher avisa. Em outro sistema operacional, o npm recusa a instalação com `EBADPLATFORM`, porque o pacote do launcher é limitado a `linux`.
- O `packages/npm/scripts/build.js` prepara os pacotes a partir dos tarballs do release. Ele recusa um checksum que não confere, um artefato ausente e um binário que não seja um executável ELF de 64 bits para a plataforma ou que peça um interpretador de programa, e registra o SHA-256 de cada binário no manifesto. Com `--models <directory>`, ele também prepara um pacote de modelos verificado em `share/sysora/models` de cada pacote de plataforma ([ADR 0021](adr/0021-model-pack-next-to-the-binary.md)). O `packages/npm/scripts/publish.js` primeiro confere se os pacotes preparados, e os arquivos de modelos dentro deles, são os do manifesto, com os digests que o build registrou, e então publica primeiro os pacotes de plataforma, espera até o registry servir cada um e pula o que já está publicado. Uma versão com hífen é publicada sob a dist-tag `next`.
- Conceptual: o pacote do SDK e a assinatura além da declaração de proveniência que o npm gera para uma publicação feita pelo CI. O workflow publica tarballs não assinados com arquivos SHA-256.
- Os nomes `sysora`, `@sysora/cli-linux-x64` e `@sysora/cli-linux-arm64` retornaram 404 do registry em 2026-12-14, antes da primeira publicação ([nome do projeto](naming.md)).

## Publicando no npm {#publishing-to-npm}

Cada um dos três pacotes tem uma versão publicada, `0.1.0-alpha.1`, que um mantenedor publicou à mão. O caminho pelo CI não rodou. Os passos abaixo seguem a documentação do npm conforme lida em 2026-12-14. O npm mudou suas regras de tokens, de autenticação de dois fatores e de staged publishing várias vezes em 2025 e 2026, então compare cada tela com a documentação atual. Verifique cada passo que menciona uma configuração do npm.

**Uma vez, pelo mantenedor**

1. Uma conta npm com e-mail verificado e autenticação de dois fatores. O npm pede uma chave de segurança ou uma passkey. Mantenha o modo padrão, que também pede o segundo fator ao publicar, e guarde os códigos de recuperação offline, porque entrar com um deles deixa a publicação em espera.
2. Uma organização npm chamada `sysora`. Ela é dona do escopo `@sysora/` e é gratuita para pacotes públicos.
3. A busca de marca que o [nome do projeto](naming.md#trademarks) recomenda antes do primeiro release.
4. Node 24 na máquina que publica à mão. O npm dele é a versão 11.15 ou mais nova, que é o que o `npm trust` e o fluxo de login exigem. O Node 22 traz um npm mais antigo.

**A primeira versão é publicada à mão.** O npm só configura um trusted publisher para um pacote que já existe, então os três pacotes recebem a primeira versão a partir do terminal do mantenedor, com o segundo fator. A entrada são os tarballs do release, então os binários são os que o CI construiu e para os quais calculou checksums.

1. Defina `version` na tabela `[workspace.package]` do `Cargo.toml` e rode `cargo update --workspace`, para que o `Cargo.lock` acompanhe, e defina o `newTag` da imagem em `deploy/kubernetes/kustomization.yaml` com a mesma versão. O workflow de release recusa uma tag diferente da versão e compila com `--locked`. Faça o merge em `main` com o CI verde e envie a tag `v<version>`. O job `npm` é ignorado enquanto a variável de repositório `NPM_PUBLISH` não for `true`. O job `image` roda ao lado do job `release` e não o segura: quando a imagem falha, o release do GitHub e seus tarballs continuam existindo, e o job que falhou pode ser executado de novo sozinho. Para a `0.1.0-alpha.1`, este passo está concluído.
2. Baixe os dois tarballs e os arquivos `.sha256` deles do release do GitHub para um diretório vazio.
3. Prepare os pacotes a partir de um checkout da tag `v<version>`, para que o `--models` copie o pacote de modelos daquela versão para os dois pacotes de plataforma, como faz o job `npm`. Sem `--models`, eles não levam nenhum pacote de modelos:

   ```bash
   node packages/npm/scripts/build.js --version <version> --artifacts <downloads> \
     --models models/sysora-trained --out <staged>
   ```

4. Entre com `npm login` e publique. A proveniência só existe para publicações feitas pelo GitHub Actions, então esta primeira versão não tem nenhuma:

   ```bash
   node packages/npm/scripts/publish.js --manifest <staged>/npm-manifest.json --no-provenance
   ```

5. Confira o resultado: `npm view sysora@<version>`, instale-o em um diretório vazio e rode `sysora version`, `sysora doctor` e `sysora models list`, que mostra os três modelos do `sysora-trained` a partir da `0.1.0-alpha.3`.

Para a `0.1.0-alpha.1`, os passos 2 a 5 estão concluídos.

**Depois, o CI publica as versões seguintes**

1. No npmjs.com, adicione um trusted publisher nas configurações de cada um dos três pacotes: GitHub Actions, proprietário `cspatric`, repositório `sysora`, arquivo de workflow `release.yml`, ambiente `npm`. Permita a publicação se o npm oferecer uma escolha entre publicar e fazer staging. O nome do arquivo de workflow diferencia maiúsculas de minúsculas, e o npm faz expirar uma configuração que nunca foi usada.
2. Nas configurações do repositório, crie o ambiente `npm`, exija o mantenedor como revisor, limite-o às tags `v*` e defina a variável de repositório `NPM_PUBLISH` como `true`. Não guarde um token do npm como segredo. Com um único mantenedor, deixe desativada a opção "Prevent self-review" do ambiente, ou ninguém poderá aprovar a implantação (**Verify** a opção nas configurações atuais do GitHub).
3. Para cada versão seguinte, suba a versão, faça o merge e crie a tag. Depois do job de release, o job `npm` espera a aprovação do ambiente, prepara os pacotes a partir dos artefatos do release e os publica com proveniência.
4. Depois da primeira publicação feita pelo CI, configure cada pacote para exigir autenticação de dois fatores e não permitir tokens. O trusted publishing continua funcionando.

**Limites**

- O `publish.js` passa `--tag` em toda publicação, como o npm 11 exige para um pré-lançamento. O registry apontou `latest` para a primeira versão de cada um dos três pacotes, além de `next`, então `npm install sysora` instala o pré-lançamento até existir uma versão estável, e um pré-lançamento posterior move apenas `next`. Peça `sysora@next` para obter o mais novo.
- Enquanto o npm processa um pacote novo, o registry já serve uma entrada para o nome dele com uma versão provisória, `0.0.0-stage`, que continua na lista de versões. Uma requisição pelo nome tem sucesso antes de a versão existir, então peça `<name>@<version>`. O primeiro pacote da `0.1.0-alpha.1` foi servido cerca de dois minutos depois do upload.
- Os metadados do registry de uma versão listam o endereço de e-mail da conta que a publicou, então o endereço é público desde a primeira publicação.
- Uma requisição por um tarball que ainda não é servido pode ficar em cache como 404 na CDN por cinco minutos (`cache-control: public, max-age=300` estava na resposta). Uma instalação que falha com 404 logo depois de uma publicação funciona quando é repetida alguns minutos depois.
- O npm analisa um pacote novo antes de servi-lo, o que pode levar minutos. O `publish.js` espera cada pacote antes de publicar o próximo, para que o launcher nunca entre no ar antes dos seus binários. A espera é de 900 segundos por pacote, a menos que `--wait` diga outra coisa, para que três pacotes caibam no limite de 60 minutos do job. Um pacote que ainda não é servido depois disso interrompe o release, e rodar o job de novo pula o que já está publicado.
- Um número de versão publicado nunca é reutilizado. Uma versão pode ser despublicada em até 72 horas se nada depender dela, e depois disso só pode ser declarada obsoleta.
- Se um job falhar depois de publicar alguns pacotes, rode-o de novo: o que já está no registry é pulado.

## Segurança da instalação {#installation-safety}

- O `npm install` **não** deve baixar modelos pesados nem instalar um serviço privilegiado. Os modelos pequenos são arquivos dentro dos pacotes, e nenhum script de instalação busca nada.
- Os pesos incluídos vêm com um manifesto de hashes. O agente os verifica ao carregar um modelo e não carrega um que falhe na verificação.
- Tudo o que é obtido por pull (o Reasoner, modelos maiores opcionais ou de terceiros) é baixado **explicitamente**, a partir de uma **revisão fixada**, com verificação de hash/assinatura.
- A configuração guiada é um comando que o usuário executa, `sysora init`, e nunca um script de instalação. O [ADR 0019](adr/0019-interactive-setup-in-the-cli.md) a propõe.
- O usuário autoriza uma instalação com systemd, que usa um usuário dedicado. A unit em `deploy/systemd/sysora.service` usa `DynamicUser=yes`, um usuário transitório sem privilégios que o systemd cria, e não concede nenhuma capacidade.
- A instalação offline é suportada: os modelos pequenos não precisam de nada além dos pacotes, e um modelo obtido por pull pode ser instalado a partir de um cache. A desinstalação é clara. O agente v0.1 não precisa de rede nenhuma. [Implantação](deployment.md#uninstalling) lista o que remover.

Implementado na v0.1: o manifesto de hashes e a verificação do digest antes de um peso ser lido, o `sysora models install`, que verifica um pacote em um diretório antes de copiá-lo, o orçamento de memória, um agente somente leitura que não abre nenhuma porta e nenhum script de instalação. Conceptual: modelos obtidos por pull, revisões fixadas e verificação de assinatura.

## Tamanho dos pesos dos modelos (estimativas) {#model-weight-sizes-estimates}

Apenas os pesos. A RAM real depende do tamanho do contexto e do runtime.

| Modelo | Tamanho aprox. | Na instalação? |
|---|---|---|
| Microagentes Nano (ONNX) | 10–100 KB em INT8, 40–400 KB em FP32, cada um | Sim |
| Predictor (ONNX) | Cerca de 1 MB em INT8 ou 4 MB em FP32, com ~1M de parâmetros | Sim |
| Embed, Verifier (Hub) | Dezenas de MB, no máximo | Sim, com o Hub |
| Reasoner 1,5B Q4 | ~1 GB | Não |
| Reasoner 3B Q4 | ~2 GB | Não |
| Reasoner 4B Q4 | ~2–3 GB | Não |
| Reasoner 7B Q4 | ~4–5 GB | Não |

O Hub é dimensionado por medição, e não por estas estimativas.

Um pacote de modelos da v0.1 guarda pesos FP32 em arquivos `safetensors`, então valem os números de FP32. INT8 e ONNX são Conceptual.

## SDK e integrações {#sdk-and-integrations}

Conceptual. Nada disto existe.

- O SDK do npm permite que as aplicações se inscrevam em previsões e incidentes por meio de APIs sobre um socket Unix ou gRPC. Ele **não replica modelos** em cada processo.
- Webhooks, Slack, Teams e e-mail são opcionais e exigem autenticação, novas tentativas e mascaramento.
- O Console mostra evidências, riscos, a ação executada, antes/depois e o histórico.
