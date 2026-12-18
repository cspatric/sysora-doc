# 0021. O pacote de modelos é entregue como arquivos ao lado do binário {#0021-the-model-pack-ships-as-files-next-to-the-binary}

- **Status:** Proposto
- **Data:** 2026-12-16
- **Decisores:** Dono do projeto

## Contexto {#context}

O [ADR 0006](0006-ship-small-models-with-the-install.md) decidiu que os modelos pequenos vêm com a instalação e deixou em aberto se os pesos ficam embutidos no binário ou são entregues como arquivos ao lado dele. O agente lê um pacote de modelos de `models.dir`, `/usr/share/sysora/models` por padrão. Uma instalação pelo npm não escreve nada fora de `node_modules`: nenhum pacote executa um script de instalação, então nada copia um pacote de modelos para `/usr/share`. Um pacote de modelos dentro de um pacote fica, portanto, invisível para o agente, a menos que cada usuário escreva `models.dir` em um arquivo de configuração. Os tarballs de release e a imagem de contêiner têm a mesma lacuna.

Fatos que influenciam a escolha:

- O loader já verifica um pacote de modelos a partir de arquivos: o manifesto, o SHA-256 de cada arquivo de pesos, o intervalo e o orçamento de memória. `sysora models list`, `verify` e `install` funcionam sobre um diretório.
- O npm instala apenas o pacote de plataforma que corresponde ao host, então os pesos dentro de cada pacote de plataforma são baixados uma vez por instalação e armazenados uma vez por plataforma no registry.
- Um binário iniciado pelo launcher, por um serviço ou à mão conhece o seu próprio caminho por meio de `/proc/self/exe`, que resolve links.

## Decisão {#decision}

Vamos entregar o pacote de modelos como arquivos em `share/sysora/models`, sob o prefixo do binário, isto é, ao lado do diretório `bin` que o contém. Quando a configuração deixa `models.dir` no padrão e esse padrão não existe, a linha de comando usa `<prefix of the executable>/share/sysora/models` se ele contiver um `manifest.toml`. Um `models.dir` configurado nunca é substituído, e um padrão existente sempre vence.

## Alternativas consideradas {#alternatives-considered}

- **Embutir os pesos no binário** — um único arquivo e nada para encontrar, mas toda mudança de modelo exige um novo binário, o Lab não pode trocar um pacote de modelos sem recompilar, `models list` e `verify` precisariam de um segundo caminho de código, e o binário de cada plataforma cresceria pelo tamanho do pacote de modelos.
- **Um pacote `@sysora/models` separado** — uma única cópia no registry, mas o launcher teria de encontrá-lo e passar o caminho dele ao binário, e um pacote de modelos e um binário de versões diferentes poderiam se encontrar. O pacote de modelos é pequeno o bastante para que uma cópia por pacote de plataforma custe pouco.
- **Uma variável de ambiente definida pelo launcher** — só funciona por meio do launcher, e um serviço que executa o binário nativo, o que [o README do npm](../../packages/npm/README.md#behavior-of-the-launcher) recomenda, não a enxergaria.

## Consequências {#consequences}

- **Positivo:** uma instalação pelo npm e uma instalação por prefixo em `/usr/local`, com o binário em `bin` e o pacote de modelos em `share`, carregam o seu pacote de modelos sem nenhuma configuração. Um tarball de release guarda o binário no nível superior, então o seu pacote de modelos é instalado com `sysora models install share/sysora/models`. A verificação do digest e o orçamento valem como para qualquer outro pacote de modelos. A regra está na linha de comando, então `init`, `run`, `replay`, `doctor`, `diagnose`, `models list` e `config show` enxergam todos o mesmo diretório.
- **Negativo:** de onde vem o pacote de modelos depende de onde está o binário, o que quem lê apenas a configuração não consegue ver. `config show` e `doctor` imprimem o diretório em uso. Um pacote de modelos em `/usr/share/sysora/models` esconde o pacote incluído, o que é a intenção, mas pode surpreender.
- **Exceção ao ADR 0005:** o pacote de modelos entregue está versionado em `models/sysora-trained`, com 69 KiB no total, onde o [ADR 0005](0005-single-monorepo-under-apache-2-0.md) coloca os pesos dos modelos em um registry ou no armazenamento de releases. O workflow de release e o build da imagem o copiam do commit com a tag e conferem os seus digests com o binário que construíram, então um release não tem uma segunda fonte para manter em sincronia. Aceitar este ADR aceita essa exceção para um pacote de modelos desse tamanho. Pacotes de modelos maiores e datasets ficam fora do git.
- **Desdobramentos:** o build do npm copia um pacote de modelos para cada pacote de plataforma, o tarball de release e a imagem de contêiner trazem o mesmo diretório, e uma assinatura no manifesto continua em aberto, como no ADR 0006.
