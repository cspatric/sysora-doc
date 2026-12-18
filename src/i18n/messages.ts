import type { PromptSentences } from '../lib/setupPrompt.ts'
import type { Locale } from './locales'

export interface SetupMessages {
  label: string
  copy: string
  copied: string
  preview: string
  prompt: PromptSentences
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
  quickStart: string
  commandReference: string
  source: string
  getStarted: string
  readDocs: string
  setup: SetupMessages
  videoTitle: string
  videoPlay: string
  videoFrameTitle: string
  videoUnsupported: string
  vizAria: string
  vizAgent: string
  vizDomains: string[]
  vizStep: string
  docsCue: string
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
  quickStart: 'Quick start',
  commandReference: 'Command reference',
  source: 'Source',
  videoTitle: 'Presentation video',
  videoPlay: 'Play the presentation video',
  videoFrameTitle: 'Sysora presentation video',
  videoUnsupported: 'Your browser cannot play this video.',
  vizAria: 'Animated three-dimensional map of a loss landscape with three basins, seen from a slowly swaying camera. Small spiders, the micro-agents, walk down the gradient and gather around three labeled agents, each one watching one signal, and then the run starts again. Moving the pointer over the map shows the gradient and the path downhill from that point.',
  vizAgent: 'agent',
  vizDomains: ['memory', 'disk', 'network'],
  vizStep: 'step',
  docsCue: 'Documentation',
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
  quickStart: 'Início rápido',
  commandReference: 'Referência de comandos',
  source: 'Código-fonte',
  videoTitle: 'Vídeo de apresentação',
  videoPlay: 'Reproduzir o vídeo de apresentação',
  videoFrameTitle: 'Vídeo de apresentação do Sysora',
  videoUnsupported: 'Seu navegador não consegue reproduzir este vídeo.',
  vizAria: 'Mapa tridimensional animado de uma paisagem de perda com três bacias, visto por uma câmera que balança devagar. Pequenas aranhas, os microagentes, descem o gradiente e se reúnem em torno de três agentes rotulados, cada um observando um sinal, e depois a execução recomeça. Mover o ponteiro sobre o mapa mostra o gradiente e o caminho morro abaixo a partir daquele ponto.',
  vizAgent: 'agente',
  vizDomains: ['memória', 'disco', 'rede'],
  vizStep: 'passo',
  docsCue: 'Documentação',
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
  heroLead: 'Un agente observador local-first que lee el host, detecta problemas a tiempo y explica el porqué. Escrito en Rust, con modelos pequeños que actúan como observadores.',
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
  quickStart: 'Inicio rápido',
  commandReference: 'Referencia de comandos',
  source: 'Código fuente',
  videoTitle: 'Vídeo de presentación',
  videoPlay: 'Reproducir el vídeo de presentación',
  videoFrameTitle: 'Vídeo de presentación de Sysora',
  videoUnsupported: 'Tu navegador no puede reproducir este vídeo.',
  vizAria: 'Mapa tridimensional animado de un paisaje de pérdida con tres cuencas, visto desde una cámara que se balancea despacio. Pequeñas arañas, los microagentes, bajan por el gradiente y se reúnen alrededor de tres agentes etiquetados, cada uno observando una señal, y después la ejecución empieza de nuevo. Mover el puntero sobre el mapa muestra el gradiente y el camino cuesta abajo desde ese punto.',
  vizAgent: 'agente',
  vizDomains: ['memoria', 'disco', 'red'],
  vizStep: 'paso',
  docsCue: 'Documentación',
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
