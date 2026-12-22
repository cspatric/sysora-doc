import type { NanoId } from '../config/nano.ts'
import type { PromptSentences } from '../lib/setupPrompt.ts'
import type { Locale } from './locales'

export interface SetupMessages {
  label: string
  copy: string
  copied: string
  preview: string
  prompt: PromptSentences
}

export interface FooterMessages {
  tagline: string
  documentation: string
  project: string
  community: string
  releases: string
  issues: string
  mcp: string
  license: string
}

export interface PitchStep {
  title: string
  text: string
}

export interface NanoText {
  text: string
  result: string
}

export interface FutureBenefit {
  state: string
  title: string
  text: string
}

export interface FutureMessages {
  kicker: string
  title: string
  lead: string
  figure: {
    observers: string
    built: string
    agent: string
    planned: string
    evidence: string
    fix: string
    approve: string
    aria: string
  }
  benefits: readonly [FutureBenefit, FutureBenefit, FutureBenefit]
  dashboards: { title: string; text: string; planned: string }
}

export interface PitchMessages {
  stats: { collectors: string; metrics: string; rules: string; models: string; memory: string }
  how: { title: string; lead: string; steps: readonly [PitchStep, PitchStep, PitchStep] }
  signal: {
    title: string
    lead: string
    modelsTitle: string
    models: Readonly<Record<NanoId, NanoText>>
    trace: { fault: string; model: string; rules: string; never: string; aria: string }
    caveat: string
  }
  future: FutureMessages
  principles: { title: string; items: readonly [PitchStep, PitchStep] }
  cta: { title: string; lead: string }
}

export interface Messages {
  language: string
  skipToContent: string
  brandLabel: string
  openNavigation: string
  closeNavigation: string
  navigationLabel: string
  navPrimary: string
  navDocs: string
  brandHome: string
  githubStars: (count: string) => string
  searchButton: string
  searchPlaceholder: string
  searchQuery: string
  searchClose: string
  searchPreparing: string
  searchHint: string
  searchNone: string
  searchCount: (count: number) => string
  keyMove: string
  keyOpen: string
  keyClose: string
  toc: string
  editPage: string
  permalink: string
  previous: string
  next: string
  lightMode: string
  darkMode: string
  copyCode: string
  loading: string
  loadFailed: string
  notFoundTitle: string
  notFoundText: string
  notFoundHome: string
  notFoundSearch: string
  untranslated: string
  diagramDrawing: string
  diagramFailed: string
  diagramPlanes: [string, string, string]
  diagramRound: [string, string, string]
  heroTitle: string
  heroAccent: string
  heroLead: string
  versionLabel: string
  getStarted: string
  readDocs: string
  setup: SetupMessages
  pitch: PitchMessages
  footer: FooterMessages
  videoTitle: string
  videoPlay: string
  videoFrameTitle: string
  videoUnsupported: string
  vizAria: string
  vizAgent: string
  vizDomains: string[]
  vizStep: string
  connectTitle: string
  connectLead: string
  connectClients: string
  connectTransport: string
  connectRemote: string
  connectLocal: string
  connectOther: string
  connectClone: string
  connectCopy: string
  connectCopied: string
  connectNoteRemote: string
  connectNoteLocal: string
  connectMore: string
  connectSettings: string
  noticeMore: string
  noticeLess: string
  sections: Record<string, string>
  pages: Record<string, string>
}

const en: Messages = {
  language: 'Language',
  skipToContent: 'Skip to content',
  brandLabel: 'Sysora documentation home',
  openNavigation: 'Open navigation',
  closeNavigation: 'Close navigation',
  navigationLabel: 'Documentation navigation',
  navPrimary: 'Primary',
  navDocs: 'Docs',
  brandHome: 'Sysora home',
  githubStars: (count) => `GitHub, ${count} stars`,
  searchButton: 'Search',
  searchPlaceholder: 'Search the documentation',
  searchQuery: 'Search query',
  searchClose: 'Close search',
  searchPreparing: 'Preparing the search index…',
  searchHint: 'Type at least two characters to search.',
  searchNone: 'No matching documents.',
  searchCount: (count) => `${count} result${count === 1 ? '' : 's'}`,
  keyMove: 'to move',
  keyOpen: 'to open',
  keyClose: 'to close',
  toc: 'On this page',
  editPage: 'Edit this page on GitHub',
  permalink: 'Permanent link to this heading',
  previous: 'Previous',
  next: 'Next',
  lightMode: 'Switch to light mode',
  darkMode: 'Switch to dark mode',
  copyCode: 'Copy to clipboard',
  loading: 'Loading…',
  loadFailed: 'This document could not be loaded.',
  notFoundTitle: 'Page not found',
  notFoundText: 'There is no page at',
  notFoundHome: 'Back to the overview',
  notFoundSearch: 'or press / to search.',
  untranslated: 'This page has not been translated yet. The original English version is shown below.',
  diagramDrawing: 'Drawing diagram…',
  diagramFailed: 'The diagram could not be drawn:',
  diagramPlanes: ['Host plane', 'Intelligence plane', 'Execution plane'],
  diagramRound: ['Collect', 'Track and publish', 'Close the round'],
  heroTitle: 'Autonomous infrastructure intelligence',
  heroAccent: 'for Linux servers.',
  heroLead: 'A local-first observer agent that reads the host, detects problems early and says why. Written in Rust, with small models that act as observers.',
  versionLabel: 'version',
  getStarted: 'Get started',
  readDocs: 'Read the docs',
  setup: {
    label: 'Set up in 2 minutes with your agent',
    copy: 'Copy prompt',
    copied: 'Copied',
    preview: 'The prompt for your agent',
    prompt: {
      intro: 'Install the Sysora observer agent on this Linux machine and run it as my user, without root.',
      caution: (version) =>
        `Sysora ${version} is a pre-release. Work in a new folder, run each step, show me the output and stop if a step fails.`,
      download: 'Download the release for this machine and check the file:',
      unpack: 'Unpack it and go into the folder:',
      configure: 'Check the host and write a configuration for my user:',
      start: 'Start the agent in the background and read its status:',
      report: (command) => `Tell me what the status shows. I can stop the agent later with ${command}.`,
      rules:
        'Ask me before you use sudo, install a service, or change anything outside this folder, ~/.config/sysora and ~/.local/state/sysora.',
      docs: 'Documentation:',
    },
  },
  pitch: {
    stats: { collectors: 'collectors', metrics: 'metrics', rules: 'default rules', models: 'model pack', memory: 'resident memory in a first smoke test' },
    how: {
      title: 'From raw signals to a clear answer',
      lead: 'Sysora watches the host the way an on-call engineer would, except that it never tires and never touches anything.',
      steps: [
        { title: 'Observe', text: 'Collectors read procfs, sysfs and cgroup v2 on every round. The agent only reads the host.' },
        { title: 'Detect', text: 'Threshold, forecast, anomaly and shift detectors run on every round, and small models watch alongside them.' },
        { title: 'Explain', text: 'Findings are grouped into incidents by domain and written as JSON lines, with the evidence next to each one.' },
      ],
    },
    signal: {
      title: 'Catch the leak before the outage',
      lead: 'Each micro-agent is a tiny model that watches one kind of signal beside the rules. It flags a fault sooner, or one the rules never see.',
      modelsTitle: 'Small models, not an LLM',
      models: {
        'nano-memory': { text: 'Finds memory leaks that the default rules miss.', result: 'Lab: 5 of 5 leaks found, a median 80 s after they began. The rules found none.' },
        'nano-cpu': { text: 'Finds the same CPU faults as the rules, sooner.', result: 'Lab: 5 of 5 faults found, a median 20 s after they began. The rules took 60 s.' },
        'nano-io': { text: 'Finds the same I/O faults as the rules, sooner.', result: 'Lab: 5 of 5 faults found, a median 20 s after they began. The rules took 30 s.' },
      },
      trace: { fault: 'fault', model: 'model', rules: 'rules', never: 'never', aria: 'A schematic signal: the fault begins, and the model and the rules each flag it at the median delay measured in the Lab.' },
      caveat: 'Inference in pure Rust on the CPU, with the SHA-256 digest checked before a model loads. A missing or tampered model is rejected and the agent keeps running. Lab evidence only: nothing yet shows how they do on production hosts.',
    },
    future: {
      kicker: 'What comes next',
      title: 'Small agents watch every host. A bigger one will fix what they find.',
      lead: 'The micro-agents record what each host does. A larger agent reads that record and proposes the fix, and nothing runs until you approve it.',
      figure: {
        observers: 'Micro-agents',
        built: 'Built today',
        agent: 'Agent',
        planned: 'Planned',
        evidence: 'evidence',
        fix: 'fix',
        approve: 'you approve',
        aria: 'Micro-agents on every host send their evidence as JSON lines to a larger agent. The agent proposes fixes, and a fix reaches the host only after you approve it.',
      },
      benefits: [
        { state: 'Built today', title: 'See it before it falls', text: 'The small agents flag a drift or a leak while the host is still up, and each incident comes with its evidence.' },
        { state: 'Built today', title: 'The record outlives the machine', text: 'Findings are written as JSON lines, to a file on the host if you want, and can be shipped off it, so what led up to a crash is still there afterwards.' },
        { state: 'Planned', title: 'Fixes you approve', text: 'Fixes come from a list that starts empty and grows only when you add an action. Each has a dry run, a check afterwards and a way back.' },
      ],
      dashboards: { title: 'Your dashboards keep working. Sysora writes plain JSON lines.', text: 'Send them with the log tool you already run to Grafana, Elastic or Datadog. A native OpenTelemetry sink is planned.', planned: 'planned' },
    },
    principles: {
      title: 'Built to be trusted on a production host',
      items: [
        { title: 'Local-first', text: 'It runs on the host it watches and needs no cloud service or account.' },
        { title: 'Read-only', text: 'It only reads the host. Three commands write, and only when you run them.' },
      ],
    },
    cta: { title: 'Set it up in two minutes', lead: 'Paste one prompt into your assistant, or read the docs and do it yourself.' },
  },
  footer: {
    tagline: 'A read-only observer for Linux hosts.',
    documentation: 'Documentation',
    project: 'Project',
    community: 'Community',
    releases: 'Releases',
    issues: 'Issues',
    mcp: 'MCP server',
    license: 'License',
  },
  videoTitle: 'Presentation video',
  videoPlay: 'Play the presentation video',
  videoFrameTitle: 'Sysora presentation video',
  videoUnsupported: 'Your browser cannot play this video.',
  vizAria: 'Animated three-dimensional map of a loss landscape with three basins, seen from a slowly swaying camera. Small spiders, the micro-agents, walk down the gradient and gather around three labeled agents, each one watching one signal, and then the run starts again. Moving the pointer over the map shows the gradient and the path downhill from that point.',
  vizAgent: 'agent',
  vizDomains: ['memory', 'disk', 'network'],
  vizStep: 'step',
  connectTitle: 'Connect your AI agent',
  connectLead: 'Let Claude, Cursor or any MCP client read these docs, so it installs and uses Sysora from the real pages instead of guessing.',
  connectClients: 'AI client',
  connectTransport: 'Connection',
  connectRemote: 'Remote URL',
  connectLocal: 'Local process',
  connectOther: 'Any client',
  connectClone: 'Get the server',
  connectCopy: 'Copy',
  connectCopied: 'Copied',
  connectNoteRemote: 'Read only, no login.',
  connectNoteLocal: 'Runs on your machine from a clone of this repository and needs Node 22.18 or newer.',
  connectMore: 'How the MCP server works',
  connectSettings: 'Server settings',
  noticeMore: 'Show more',
  noticeLess: 'Show less',
  sections: {},
  pages: {},
}

const pt: Messages = {
  language: 'Idioma',
  skipToContent: 'Ir para o conteúdo',
  brandLabel: 'Página inicial da documentação do Sysora',
  openNavigation: 'Abrir navegação',
  closeNavigation: 'Fechar navegação',
  navigationLabel: 'Navegação da documentação',
  navPrimary: 'Principal',
  navDocs: 'Docs',
  brandHome: 'Página inicial do Sysora',
  githubStars: (count) => `GitHub, ${count} estrelas`,
  searchButton: 'Buscar',
  searchPlaceholder: 'Buscar na documentação',
  searchQuery: 'Termo de busca',
  searchClose: 'Fechar busca',
  searchPreparing: 'Preparando o índice de busca…',
  searchHint: 'Digite pelo menos dois caracteres para buscar.',
  searchNone: 'Nenhum documento encontrado.',
  searchCount: (count) => `${count} resultado${count === 1 ? '' : 's'}`,
  keyMove: 'para mover',
  keyOpen: 'para abrir',
  keyClose: 'para fechar',
  toc: 'Nesta página',
  editPage: 'Editar esta página no GitHub',
  permalink: 'Link permanente para este título',
  previous: 'Anterior',
  next: 'Próxima',
  lightMode: 'Mudar para o tema claro',
  darkMode: 'Mudar para o tema escuro',
  copyCode: 'Copiar para a área de transferência',
  loading: 'Carregando…',
  loadFailed: 'Não foi possível carregar este documento.',
  notFoundTitle: 'Página não encontrada',
  notFoundText: 'Não existe página em',
  notFoundHome: 'Voltar para a visão geral',
  notFoundSearch: 'ou pressione / para buscar.',
  untranslated: 'Esta página ainda não foi traduzida. A versão original em inglês é exibida abaixo.',
  diagramDrawing: 'Desenhando o diagrama…',
  diagramFailed: 'Não foi possível desenhar o diagrama:',
  diagramPlanes: ['Plano do host', 'Plano de inteligência', 'Plano de execução'],
  diagramRound: ['Coletar', 'Acompanhar e publicar', 'Encerrar a rodada'],
  heroTitle: 'Inteligência autônoma de infraestrutura',
  heroAccent: 'para servidores Linux.',
  heroLead: 'Um agente observador local-first que lê o host, detecta problemas cedo e explica o porquê. Escrito em Rust, com modelos pequenos que atuam como observadores.',
  versionLabel: 'versão',
  getStarted: 'Começar',
  readDocs: 'Ler a documentação',
  setup: {
    label: 'Configure em 2 minutos com seu agente',
    copy: 'Copiar prompt',
    copied: 'Copiado',
    preview: 'O prompt para o seu agente',
    prompt: {
      intro: 'Instale o agente observador do Sysora nesta máquina Linux e execute-o com o meu usuário, sem root.',
      caution: (version) =>
        `O Sysora ${version} é um pré-lançamento. Trabalhe em uma pasta nova, execute cada passo, mostre-me a saída e pare se um passo falhar.`,
      download: 'Baixe a versão para esta máquina e confira o arquivo:',
      unpack: 'Descompacte e entre na pasta:',
      configure: 'Verifique o host e escreva uma configuração para o meu usuário:',
      start: 'Inicie o agente em segundo plano e leia o status dele:',
      report: (command) => `Diga-me o que o status mostra. Eu posso parar o agente depois com ${command}.`,
      rules:
        'Pergunte-me antes de usar sudo, instalar um serviço ou alterar qualquer coisa fora desta pasta, de ~/.config/sysora e de ~/.local/state/sysora.',
      docs: 'Documentação:',
    },
  },
  pitch: {
    stats: { collectors: 'coletores', metrics: 'métricas', rules: 'regras padrão', models: 'pacote de modelos', memory: 'memória residente em um primeiro teste' },
    how: {
      title: 'De sinais brutos a uma resposta clara',
      lead: 'O Sysora observa o host como um engenheiro de plantão, mas não se cansa e não mexe em nada.',
      steps: [
        { title: 'Observar', text: 'Coletores leem procfs, sysfs e cgroup v2 a cada rodada. O agente só lê o host.' },
        { title: 'Detectar', text: 'Detectores de limiar, previsão, anomalia e mudança rodam a cada rodada, e modelos pequenos observam junto com eles.' },
        { title: 'Explicar', text: 'Os achados são agrupados em incidentes por domínio e saem como linhas JSON, com a evidência ao lado de cada um.' },
      ],
    },
    signal: {
      title: 'Pegue o vazamento antes da queda',
      lead: 'Cada microagente é um modelo minúsculo que observa um tipo de sinal ao lado das regras. Ele aponta a falha mais cedo, ou uma que as regras nunca veem.',
      modelsTitle: 'Modelos pequenos, não um LLM',
      models: {
        'nano-memory': { text: 'Encontra vazamentos de memória que as regras padrão não pegam.', result: 'Lab: 5 de 5 vazamentos encontrados, em uma mediana de 80 s após o início. As regras não acharam nenhum.' },
        'nano-cpu': { text: 'Encontra os mesmos problemas de CPU que as regras, mais cedo.', result: 'Lab: 5 de 5 falhas encontradas, em uma mediana de 20 s após o início. As regras levaram 60 s.' },
        'nano-io': { text: 'Encontra os mesmos problemas de E/S que as regras, mais cedo.', result: 'Lab: 5 de 5 falhas encontradas, em uma mediana de 20 s após o início. As regras levaram 30 s.' },
      },
      trace: { fault: 'falha', model: 'modelo', rules: 'regras', never: 'nunca', aria: 'Um sinal esquemático: a falha começa, e o modelo e as regras a apontam cada um na mediana de atraso medida no Lab.' },
      caveat: 'Inferência em Rust puro na CPU, com o digest SHA-256 conferido antes de o modelo carregar. Um modelo ausente ou adulterado é rejeitado e o agente continua rodando. Só evidência de Lab: nada mostra ainda como eles se saem em hosts de produção.',
    },
    future: {
      kicker: 'O que vem depois',
      title: 'Agentes pequenos vigiam cada host. Um maior vai corrigir o que eles acharem.',
      lead: 'Os microagentes registram o que cada host faz. Um agente maior lê esse registro e propõe a correção, e nada roda até você aprovar.',
      figure: {
        observers: 'Microagentes',
        built: 'Construído hoje',
        agent: 'Agente',
        planned: 'Planejado',
        evidence: 'evidência',
        fix: 'correção',
        approve: 'você aprova',
        aria: 'Os microagentes de cada host enviam a evidência em linhas JSON a um agente maior. O agente propõe correções, e uma correção só chega ao host depois que você aprova.',
      },
      benefits: [
        { state: 'Construído hoje', title: 'Veja antes de cair', text: 'Os agentes pequenos apontam uma deriva ou um vazamento com o host ainda no ar, e cada incidente vem com a evidência.' },
        { state: 'Construído hoje', title: 'O registro sobrevive à máquina', text: 'Os achados saem como linhas JSON, em um arquivo no host se você quiser, e podem ser enviados para fora dele, então o que levou à queda continua lá depois.' },
        { state: 'Planejado', title: 'Correções que você aprova', text: 'As correções vêm de uma lista que começa vazia e só cresce quando você adiciona uma ação. Cada uma tem simulação prévia, verificação depois e um jeito de voltar.' },
      ],
      dashboards: { title: 'Seus painéis continuam funcionando. O Sysora escreve linhas JSON simples.', text: 'Envie-as com a ferramenta de logs que você já usa para Grafana, Elastic ou Datadog. Um destino nativo de OpenTelemetry está planejado.', planned: 'planejado' },
    },
    principles: {
      title: 'Feito para ser confiável em um host de produção',
      items: [
        { title: 'Local-first', text: 'Roda no host que observa e não precisa de serviço em nuvem nem de conta.' },
        { title: 'Somente leitura', text: 'Só lê o host. Três comandos escrevem, e só quando você os executa.' },
      ],
    },
    cta: { title: 'Configure em dois minutos', lead: 'Cole um prompt no seu assistente, ou leia a documentação e faça você mesmo.' },
  },
  footer: {
    tagline: 'Um observador somente leitura para hosts Linux.',
    documentation: 'Documentação',
    project: 'Projeto',
    community: 'Comunidade',
    releases: 'Versões',
    issues: 'Issues',
    mcp: 'Servidor MCP',
    license: 'Licença',
  },
  videoTitle: 'Vídeo de apresentação',
  videoPlay: 'Reproduzir o vídeo de apresentação',
  videoFrameTitle: 'Vídeo de apresentação do Sysora',
  videoUnsupported: 'Seu navegador não consegue reproduzir este vídeo.',
  vizAria: 'Mapa tridimensional animado de uma paisagem de perda com três bacias, visto por uma câmera que balança devagar. Pequenas aranhas, os microagentes, descem o gradiente e se reúnem em torno de três agentes rotulados, cada um observando um sinal, e depois a execução recomeça. Mover o ponteiro sobre o mapa mostra o gradiente e o caminho morro abaixo a partir daquele ponto.',
  vizAgent: 'agente',
  vizDomains: ['memória', 'disco', 'rede'],
  vizStep: 'passo',
  connectTitle: 'Conecte seu agente de IA',
  connectLead: 'Deixe o Claude, o Cursor ou qualquer cliente MCP ler esta documentação, para instalar e usar o Sysora a partir das páginas reais, sem adivinhar.',
  connectClients: 'Cliente de IA',
  connectTransport: 'Conexão',
  connectRemote: 'URL remota',
  connectLocal: 'Processo local',
  connectOther: 'Outro cliente',
  connectClone: 'Baixe o servidor',
  connectCopy: 'Copiar',
  connectCopied: 'Copiado',
  connectNoteRemote: 'Somente leitura, sem login.',
  connectNoteLocal: 'Roda na sua máquina a partir de um clone deste repositório e precisa do Node 22.18 ou mais novo.',
  connectMore: 'Como funciona o servidor MCP',
  connectSettings: 'Configuração do servidor',
  noticeMore: 'Mostrar mais',
  noticeLess: 'Mostrar menos',
  sections: {
    Introduction: 'Introdução',
    Concepts: 'Conceitos',
    'Running the agent': 'Executando o agente',
    'Security and delivery': 'Segurança e entrega',
    Proposals: 'Propostas',
    Crates: 'Crates',
    Packages: 'Pacotes',
    Project: 'Projeto',
    More: 'Mais',
  },
  pages: {
    'README.md': 'Visão geral',
    'docs/README.md': 'Guia da documentação',
    'docs/vision.md': 'Visão',
    'docs/architecture.md': 'Arquitetura',
    'docs/observability.md': 'Observabilidade',
    'docs/observers.md': 'Observadores',
    'docs/models.md': 'Modelos',
    'docs/third-party-models.md': 'Modelos de terceiros',
    'docs/configuration.md': 'Configuração',
    'docs/cli.md': 'Linha de comando',
    'docs/deployment.md': 'Implantação',
    'docs/security.md': 'Segurança e remediação',
    'docs/distribution.md': 'Distribuição',
    'docs/roadmap.md': 'Roadmap',
    'docs/recording.md': 'Gravação e replay',
    'docs/evaluation.md': 'Avaliação de detectores',
    'docs/training.md': 'Treinamento de modelos',
    'models/sysora-trained/README.md': 'Pacote de modelos treinado',
    'docs/model-training-plan.md': 'Plano de treinamento de modelos',
    'docs/threat-model.md': 'Modelo de ameaças',
    'docs/releasing.md': 'Publicação de versões',
    'docs/gap-analysis.md': 'Análise de lacunas',
    'docs/autonomy.md': 'Arquitetura de autonomia',
    'docs/budgets.md': 'Orçamentos',
    'docs/agent-runtime.md': 'Runtime de agentes',
    'docs/modules.md': 'Módulos',
    'docs/research-plan.md': 'Plano de pesquisa',
    'docs/related-work.md': 'Trabalhos relacionados',
    'docs/naming.md': 'Nome do projeto',
    'packages/npm/README.md': 'Pacotes npm',
    'packages/npm/sysora/README.md': 'Launcher npm',
    'CHANGELOG.md': 'Histórico de mudanças',
    'CONTRIBUTING.md': 'Contribuindo',
    'SECURITY.md': 'Política de segurança',
  },
}

const es: Messages = {
  language: 'Idioma',
  skipToContent: 'Ir al contenido',
  brandLabel: 'Página de inicio de la documentación de Sysora',
  openNavigation: 'Abrir navegación',
  closeNavigation: 'Cerrar navegación',
  navigationLabel: 'Navegación de la documentación',
  navPrimary: 'Principal',
  navDocs: 'Docs',
  brandHome: 'Página de inicio de Sysora',
  githubStars: (count) => `GitHub, ${count} estrellas`,
  searchButton: 'Buscar',
  searchPlaceholder: 'Buscar en la documentación',
  searchQuery: 'Término de búsqueda',
  searchClose: 'Cerrar búsqueda',
  searchPreparing: 'Preparando el índice de búsqueda…',
  searchHint: 'Escribe al menos dos caracteres para buscar.',
  searchNone: 'No se encontraron documentos.',
  searchCount: (count) => `${count} resultado${count === 1 ? '' : 's'}`,
  keyMove: 'para moverte',
  keyOpen: 'para abrir',
  keyClose: 'para cerrar',
  toc: 'En esta página',
  editPage: 'Editar esta página en GitHub',
  permalink: 'Enlace permanente a este título',
  previous: 'Anterior',
  next: 'Siguiente',
  lightMode: 'Cambiar al tema claro',
  darkMode: 'Cambiar al tema oscuro',
  copyCode: 'Copiar al portapapeles',
  loading: 'Cargando…',
  loadFailed: 'No se pudo cargar este documento.',
  notFoundTitle: 'Página no encontrada',
  notFoundText: 'No existe ninguna página en',
  notFoundHome: 'Volver a la visión general',
  notFoundSearch: 'o pulsa / para buscar.',
  untranslated: 'Esta página todavía no está traducida. Se muestra la versión original en inglés.',
  diagramDrawing: 'Dibujando el diagrama…',
  diagramFailed: 'No se pudo dibujar el diagrama:',
  diagramPlanes: ['Plano del host', 'Plano de inteligencia', 'Plano de ejecución'],
  diagramRound: ['Recolectar', 'Seguir y publicar', 'Cerrar la ronda'],
  heroTitle: 'Inteligencia autónoma de infraestructura',
  heroAccent: 'para servidores Linux.',
  heroLead: 'Un agente observador local-first que lee el host, detecta problemas a tiempo y explica el porqué. En Rust, con modelos pequeños que actúan como observadores.',
  versionLabel: 'versión',
  getStarted: 'Empezar',
  readDocs: 'Leer la documentación',
  setup: {
    label: 'Configúralo en 2 minutos con tu agente',
    copy: 'Copiar prompt',
    copied: 'Copiado',
    preview: 'El prompt para tu agente',
    prompt: {
      intro: 'Instala el agente observador de Sysora en esta máquina Linux y ejecútalo con mi usuario, sin root.',
      caution: (version) =>
        `Sysora ${version} es una preversión. Trabaja en una carpeta nueva, ejecuta cada paso, muéstrame la salida y detente si un paso falla.`,
      download: 'Descarga la versión para esta máquina y comprueba el archivo:',
      unpack: 'Descomprímelo y entra en la carpeta:',
      configure: 'Revisa el host y escribe una configuración para mi usuario:',
      start: 'Inicia el agente en segundo plano y lee su estado:',
      report: (command) => `Dime qué muestra el estado. Puedo detener el agente más tarde con ${command}.`,
      rules:
        'Pregúntame antes de usar sudo, instalar un servicio o cambiar cualquier cosa fuera de esta carpeta, de ~/.config/sysora y de ~/.local/state/sysora.',
      docs: 'Documentación:',
    },
  },
  pitch: {
    stats: { collectors: 'recolectores', metrics: 'métricas', rules: 'reglas por defecto', models: 'paquete de modelos', memory: 'memoria residente en una primera prueba' },
    how: {
      title: 'De señales en bruto a una respuesta clara',
      lead: 'Sysora observa el host como un ingeniero de guardia, pero no se cansa y no toca nada.',
      steps: [
        { title: 'Observar', text: 'Los recolectores leen procfs, sysfs y cgroup v2 en cada ronda. El agente solo lee el host.' },
        { title: 'Detectar', text: 'Detectores de umbral, previsión, anomalía y cambio se ejecutan en cada ronda, y pequeños modelos observan junto a ellos.' },
        { title: 'Explicar', text: 'Los hallazgos se agrupan en incidentes por dominio y salen como líneas JSON, con la evidencia junto a cada uno.' },
      ],
    },
    signal: {
      title: 'Detecta la fuga antes de la caída',
      lead: 'Cada microagente es un modelo diminuto que observa un tipo de señal junto a las reglas. Señala el fallo antes, o uno que las reglas nunca ven.',
      modelsTitle: 'Modelos pequeños, no un LLM',
      models: {
        'nano-memory': { text: 'Encuentra fugas de memoria que las reglas por defecto no detectan.', result: 'Lab: 5 de 5 fugas encontradas, a una mediana de 80 s tras empezar. Las reglas no encontraron ninguna.' },
        'nano-cpu': { text: 'Encuentra los mismos fallos de CPU que las reglas, antes.', result: 'Lab: 5 de 5 fallos encontrados, a una mediana de 20 s tras empezar. Las reglas tardaron 60 s.' },
        'nano-io': { text: 'Encuentra los mismos fallos de E/S que las reglas, antes.', result: 'Lab: 5 de 5 fallos encontrados, a una mediana de 20 s tras empezar. Las reglas tardaron 30 s.' },
      },
      trace: { fault: 'fallo', model: 'modelo', rules: 'reglas', never: 'nunca', aria: 'Una señal esquemática: el fallo empieza, y el modelo y las reglas lo señalan cada uno en la mediana de retraso medida en el Lab.' },
      caveat: 'Inferencia en Rust puro sobre la CPU, con el digest SHA-256 comprobado antes de cargar el modelo. Un modelo ausente o alterado se rechaza y el agente sigue funcionando. Solo evidencia de Lab: nada muestra todavía cómo rinden en hosts de producción.',
    },
    future: {
      kicker: 'Qué viene después',
      title: 'Agentes pequeños vigilan cada host. Uno mayor corregirá lo que encuentren.',
      lead: 'Los microagentes registran lo que hace cada host. Un agente mayor lee ese registro y propone la corrección, y nada se ejecuta hasta que tú lo apruebes.',
      figure: {
        observers: 'Microagentes',
        built: 'Construido hoy',
        agent: 'Agente',
        planned: 'Planificado',
        evidence: 'evidencia',
        fix: 'corrección',
        approve: 'tú apruebas',
        aria: 'Los microagentes de cada host envían la evidencia como líneas JSON a un agente mayor. El agente propone correcciones, y una corrección solo llega al host después de que la apruebes.',
      },
      benefits: [
        { state: 'Construido hoy', title: 'Velo antes de que caiga', text: 'Los agentes pequeños señalan una deriva o una fuga con el host aún en pie, y cada incidente llega con su evidencia.' },
        { state: 'Construido hoy', title: 'El registro sobrevive a la máquina', text: 'Los hallazgos salen como líneas JSON, a un archivo del host si quieres, y pueden enviarse fuera de él, así que lo que llevó a la caída sigue ahí después.' },
        { state: 'Planificado', title: 'Correcciones que tú apruebas', text: 'Las correcciones salen de una lista que empieza vacía y solo crece cuando tú añades una acción. Cada una tiene una simulación previa, una comprobación después y una vía de vuelta.' },
      ],
      dashboards: { title: 'Tus paneles siguen funcionando. Sysora escribe líneas JSON simples.', text: 'Envíalas con la herramienta de logs que ya usas a Grafana, Elastic o Datadog. Un destino nativo de OpenTelemetry está planificado.', planned: 'planificado' },
    },
    principles: {
      title: 'Hecho para confiar en él en un host de producción',
      items: [
        { title: 'Local-first', text: 'Se ejecuta en el host que observa y no necesita servicio en la nube ni cuenta.' },
        { title: 'Solo lectura', text: 'Solo lee el host. Tres comandos escriben, y solo cuando tú los ejecutas.' },
      ],
    },
    cta: { title: 'Configúralo en dos minutos', lead: 'Pega un prompt en tu asistente, o lee la documentación y hazlo tú mismo.' },
  },
  footer: {
    tagline: 'Un observador de solo lectura para hosts Linux.',
    documentation: 'Documentación',
    project: 'Proyecto',
    community: 'Comunidad',
    releases: 'Versiones',
    issues: 'Incidencias',
    mcp: 'Servidor MCP',
    license: 'Licencia',
  },
  videoTitle: 'Vídeo de presentación',
  videoPlay: 'Reproducir el vídeo de presentación',
  videoFrameTitle: 'Vídeo de presentación de Sysora',
  videoUnsupported: 'Tu navegador no puede reproducir este vídeo.',
  vizAria: 'Mapa tridimensional animado de un paisaje de pérdida con tres cuencas, visto desde una cámara que se balancea despacio. Pequeñas arañas, los microagentes, bajan por el gradiente y se reúnen alrededor de tres agentes etiquetados, cada uno observando una señal, y después la ejecución empieza de nuevo. Mover el puntero sobre el mapa muestra el gradiente y el camino cuesta abajo desde ese punto.',
  vizAgent: 'agente',
  vizDomains: ['memoria', 'disco', 'red'],
  vizStep: 'paso',
  connectTitle: 'Conecta tu agente de IA',
  connectLead: 'Deja que Claude, Cursor o cualquier cliente MCP lea esta documentación, para instalar y usar Sysora desde las páginas reales, sin adivinar.',
  connectClients: 'Cliente de IA',
  connectTransport: 'Conexión',
  connectRemote: 'URL remota',
  connectLocal: 'Proceso local',
  connectOther: 'Otro cliente',
  connectClone: 'Obtén el servidor',
  connectCopy: 'Copiar',
  connectCopied: 'Copiado',
  connectNoteRemote: 'Solo lectura, sin inicio de sesión.',
  connectNoteLocal: 'Se ejecuta en tu máquina desde un clon de este repositorio y necesita Node 22.18 o posterior.',
  connectMore: 'Cómo funciona el servidor MCP',
  connectSettings: 'Configuración del servidor',
  noticeMore: 'Mostrar más',
  noticeLess: 'Mostrar menos',
  sections: {
    Introduction: 'Introducción',
    Concepts: 'Conceptos',
    'Running the agent': 'Ejecutar el agente',
    'Security and delivery': 'Seguridad y entrega',
    Proposals: 'Propuestas',
    Crates: 'Crates',
    Packages: 'Paquetes',
    Project: 'Proyecto',
    More: 'Más',
  },
  pages: {
    'README.md': 'Visión general',
    'docs/README.md': 'Guía de la documentación',
    'docs/vision.md': 'Visión',
    'docs/architecture.md': 'Arquitectura',
    'docs/observability.md': 'Observabilidad',
    'docs/observers.md': 'Observadores',
    'docs/models.md': 'Modelos',
    'docs/third-party-models.md': 'Modelos de terceros',
    'docs/configuration.md': 'Configuración',
    'docs/cli.md': 'Línea de comandos',
    'docs/deployment.md': 'Despliegue',
    'docs/security.md': 'Seguridad y remediación',
    'docs/distribution.md': 'Distribución',
    'docs/roadmap.md': 'Hoja de ruta',
    'docs/recording.md': 'Grabación y replay',
    'docs/evaluation.md': 'Evaluación de detectores',
    'docs/training.md': 'Entrenamiento de modelos',
    'models/sysora-trained/README.md': 'Paquete de modelos entrenado',
    'docs/model-training-plan.md': 'Plan de entrenamiento de modelos',
    'docs/threat-model.md': 'Modelo de amenazas',
    'docs/releasing.md': 'Publicación de versiones',
    'docs/gap-analysis.md': 'Análisis de brechas',
    'docs/autonomy.md': 'Arquitectura de autonomía',
    'docs/budgets.md': 'Presupuestos',
    'docs/agent-runtime.md': 'Runtime de agentes',
    'docs/modules.md': 'Módulos',
    'docs/research-plan.md': 'Plan de investigación',
    'docs/related-work.md': 'Trabajos relacionados',
    'docs/naming.md': 'Nombre del proyecto',
    'packages/npm/README.md': 'Paquetes npm',
    'packages/npm/sysora/README.md': 'Launcher npm',
    'CHANGELOG.md': 'Historial de cambios',
    'CONTRIBUTING.md': 'Cómo contribuir',
    'SECURITY.md': 'Política de seguridad',
  },
}

export const MESSAGES: Record<Locale, Messages> = { en, pt, es }
