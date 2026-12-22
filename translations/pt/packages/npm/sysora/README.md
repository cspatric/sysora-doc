# sysora {#sysora}

O Sysora é um observador somente leitura para hosts Linux. Ele lê procfs, sysfs e cgroup v2, mantém um histórico limitado de cada série e escreve achados e incidentes como linhas JSON. Não precisa de OpenTelemetry Collector, Grafana, Prometheus nem de acesso à rede.

Este pacote instala o comando `sysora`. O comando é um pequeno launcher em Node que inicia o binário nativo distribuído em um pacote de plataforma, `@sysora/cli-linux-x64` ou `@sysora/cli-linux-arm64`. O binário é vinculado estaticamente, então roda tanto em distribuições glibc quanto musl.

## Instalação {#install}

```bash
npm install -g sysora
sysora init
sysora doctor
```

Enquanto as versões forem pré-lançamentos, peça a tag `next`: `npm install -g sysora@next`.

`sysora init` faz algumas perguntas sobre o host e escreve um arquivo de configuração. A instalação não executa nenhum script, então a configuração começa quando você executa `sysora`: sem argumento, em um terminal, antes de existir qualquer arquivo de configuração, ele abre um menu que oferece a configuração e uma verificação do host.

Requisitos: Linux em x86_64 ou aarch64, e Node.js 20 ou superior para o launcher. Instalar em outro sistema operacional falha com um erro `EBADPLATFORM`.

A instalação não executa nenhum script e não baixa nada além dos pacotes npm. Não instale com `--omit=optional`: o binário nativo é uma dependência opcional, e o launcher para com uma mensagem que diz isso quando ele está ausente.

## Uso {#use}

```bash
sysora snapshot
sysora run
sysora status
```

`sysora run` continua rodando até SIGINT ou SIGTERM. O agente lê o arquivo indicado por `--config` ou `SYSORA_CONFIG`. Sem nenhum dos dois, ele lê o primeiro arquivo que existir entre `$XDG_CONFIG_HOME/sysora/sysora.toml` ou `~/.config/sysora/sysora.toml` (o root nunca o lê) e `/etc/sysora/sysora.toml`. Ele roda em modo somente leitura e não executa comandos no host.

O launcher repassa os seus argumentos ao binário sem um shell. Ele passa SIGHUP, SIGINT, SIGQUIT, SIGTERM, SIGUSR1, SIGUSR2 e SIGALRM ao binário, e sai com o mesmo código de saída, ou termina com o mesmo sinal. Os argumentos devem ser UTF-8 válido: o Node os decodifica antes que o launcher os veja, então outros bytes chegam ao binário como U+FFFD.

## Executar como serviço {#running-as-a-service}

Execute o binário nativo sob um gerenciador de serviços, não o launcher.

- O launcher fica residente ao lado do binário. Um launcher iniciado pelo Node 22.22.2 manteve cerca de 44 MiB de memória residente.
- Sob `MemoryDenyWriteExecute=yes`, a configuração da unit reforçada do repositório, o Node para na inicialização com um erro fatal do V8.
- `nohup sysora run` não protege o binário de um hangup. O binário inicia com as disposições de sinais padrão, então um SIGHUP ignorado não é herdado, e o launcher repassa o SIGHUP que recebe.

Os tarballs do release e a imagem de contêiner trazem o binário sem o Node. O pacote de plataforma que o npm instala para o launcher contém o mesmo arquivo.

## Modelos {#models}

O pacote de plataforma traz o pacote de modelos `sysora-trained`: três redes neurais pequenas, `nano-memory`, `nano-cpu` e `nano-io`, 69 KiB no total. O agente as carrega ao iniciar, junto com as suas regras estatísticas, sem nenhum download, e `sysora models list` as mostra. Elas precisam do intervalo padrão de 10 segundos, e o agente as recusa em qualquer outro intervalo. Foram treinadas e testadas com falhas injetadas em quatro máquinas virtuais, não em hosts de produção. A ficha do modelo traz os dados, os resultados e os limites: https://github.com/cspatric/sysora/blob/main/models/sysora-trained/README.md

Uma configuração que define `models.dir`, ou um pacote instalado em `/usr/share/sysora/models`, toma o lugar deste.

## O que este release não inclui {#what-this-release-does-not-include}

A remediação, o Hub e o Reasoner ainda não existem.

## Documentação {#documentation}

- Comandos: https://github.com/cspatric/sysora/blob/main/docs/cli.md
- Configuração: https://github.com/cspatric/sysora/blob/main/docs/configuration.md
- Implantação, incluindo systemd e Kubernetes: https://github.com/cspatric/sysora/blob/main/docs/deployment.md
- Código-fonte e issues: https://github.com/cspatric/sysora

Licenciado sob Apache-2.0.
