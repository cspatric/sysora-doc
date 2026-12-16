import type { Locale } from './locales'

export interface Messages {
  language: string
  skipToContent: string
  brandLabel: string
  openNavigation: string
  closeNavigation: string
  navigationLabel: string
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
  footerSnapshot: (repository: string, commit: string, license: string) => string
  footerProposal: string
  diagramDrawing: string
  diagramFailed: string
  heroTitle: string
  heroAccent: string
  heroLead: string
  heroFacts: string[]
  badgeVersion: string
  badgeLicense: string
  badgeLanguage: string
  badgeStatus: string
  badgeStatusValue: string
  quickStart: string
  commandReference: string
  source: string
  videoHeading: string
  videoPlaceholderTitle: string
  videoPlaceholderText: string
  videoPlay: string
  videoFrameTitle: string
  videoUnsupported: string
  vizTag: string
  vizAria: string
  vizCaption: string
  vizAgent: string
  vizDomains: string[]
  vizProbe: string
  landingAnnounceTag: string
  landingAnnounce: string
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
  connectCaps: string
  connectTools: { name: string; text: string }[]
  connectMore: string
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
  footerSnapshot: (repository, commit, license) => `Documentation of ${repository} at commit ${commit}, licensed under ${license}.`,
  footerProposal: 'Sysora is a proposal with one part built: the v0.1 observer agent. Figures in these pages are targets, not results.',
  diagramDrawing: 'Drawing diagram…',
  diagramFailed: 'The diagram could not be drawn:',
  heroTitle: 'Autonomous infrastructure intelligence',
  heroAccent: 'for Linux servers.',
  heroLead: 'A local-first observer agent that reads the host, detects problems early and says why. Written in Rust, with small models that act as observers.',
  heroFacts: ['Rust', 'Local-first', 'Cloud-independent', 'No LLM required'],
  badgeVersion: 'version',
  badgeLicense: 'license',
  badgeLanguage: 'language',
  badgeStatus: 'status',
  badgeStatusValue: 'v0.1 agent in pre-release, rest proposed',
  quickStart: 'Quick start',
  commandReference: 'Command reference',
  source: 'Source',
  videoHeading: 'Presentation',
  videoPlaceholderTitle: 'Presentation video',
  videoPlaceholderText: 'The presentation video will appear here.',
  videoPlay: 'Play the presentation video',
  videoFrameTitle: 'Sysora presentation video',
  videoUnsupported: 'Your browser cannot play this video.',
  vizTag: 'Micro-agents on the anomaly surface',
  vizAria: 'Animated illustration of a three-dimensional wireframe surface with three peaks. Small agents climb the gradient of the surface and settle on the peaks, and each peak is labeled as one micro-agent that watches one signal.',
  vizCaption: 'An illustration, not measured data. A micro-agent is a small model that watches one signal. Here the signal is a synthetic anomaly surface s(x), a mixture of Gaussians that drifts over time, and each agent climbs its gradient to the mode it answers for. Move the pointer over the figure to inject an anomaly and watch the agents converge on it.',
  vizAgent: 'agent',
  vizDomains: ['memory', 'disk', 'network'],
  vizProbe: 'injected anomaly',
  landingAnnounceTag: 'New',
  landingAnnounce: 'MCP server for AI agents',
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
  connectNoteRemote: 'Read only, no login. It serves the documentation of this site, so the agent reads the same pages you do.',
  connectNoteLocal: 'Runs on your machine from a clone of this repository and needs Node 22.18 or newer.',
  connectCaps: 'What the agent gets',
  connectTools: [
    { name: 'get_install_guide', text: 'How to install Sysora: npm, a release binary, Docker, Kubernetes, systemd or a Rust dependency.' },
    { name: 'search_docs', text: 'Full text search across every page, by section.' },
    { name: 'read_doc', text: 'One page, or one section of it, as markdown.' },
    { name: 'list_docs', text: 'Every page, grouped like the sidebar.' },
    { name: 'sysora://docs/…', text: 'Each page as a resource, plus the install-sysora prompt.' },
  ],
  connectMore: 'How the MCP server works',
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
  footerSnapshot: (repository, commit, license) => `Documentação de ${repository} no commit ${commit}, sob a licença ${license}.`,
  footerProposal: 'O Sysora é uma proposta com uma parte construída: o agente observador da v0.1. Os números destas páginas são metas, não resultados.',
  diagramDrawing: 'Desenhando o diagrama…',
  diagramFailed: 'Não foi possível desenhar o diagrama:',
  heroTitle: 'Inteligência autônoma de infraestrutura',
  heroAccent: 'para servidores Linux.',
  heroLead: 'Um agente observador local-first que lê o host, detecta problemas cedo e explica o porquê. Escrito em Rust, com modelos pequenos que atuam como observadores.',
  heroFacts: ['Rust', 'Local-first', 'Independente de nuvem', 'Sem LLM obrigatório'],
  badgeVersion: 'versão',
  badgeLicense: 'licença',
  badgeLanguage: 'linguagem',
  badgeStatus: 'status',
  badgeStatusValue: 'agente v0.1 em pré-lançamento, o resto proposto',
  quickStart: 'Início rápido',
  commandReference: 'Referência de comandos',
  source: 'Código-fonte',
  videoHeading: 'Apresentação',
  videoPlaceholderTitle: 'Vídeo de apresentação',
  videoPlaceholderText: 'O vídeo de apresentação aparecerá aqui.',
  videoPlay: 'Reproduzir o vídeo de apresentação',
  videoFrameTitle: 'Vídeo de apresentação do Sysora',
  videoUnsupported: 'Seu navegador não consegue reproduzir este vídeo.',
  vizTag: 'Microagentes sobre a superfície de anomalia',
  vizAria: 'Ilustração animada de uma superfície tridimensional em malha com três picos. Pequenos agentes sobem o gradiente da superfície e se fixam nos picos, e cada pico é rotulado como um microagente que observa um sinal.',
  vizCaption: 'Uma ilustração, não são dados medidos. Um microagente é um modelo pequeno que observa um sinal. Aqui o sinal é uma superfície de anomalia sintética s(x), uma mistura de gaussianas que se move no tempo, e cada agente sobe o seu gradiente até o modo pelo qual responde. Passe o ponteiro sobre a figura para injetar uma anomalia e veja os agentes convergirem para ela.',
  vizAgent: 'agente',
  vizDomains: ['memória', 'disco', 'rede'],
  vizProbe: 'anomalia injetada',
  landingAnnounceTag: 'Novo',
  landingAnnounce: 'Servidor MCP para agentes de IA',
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
  connectNoteRemote: 'Somente leitura, sem login. Serve a documentação deste site, então o agente lê as mesmas páginas que você.',
  connectNoteLocal: 'Roda na sua máquina a partir de um clone deste repositório e precisa do Node 22.18 ou mais novo.',
  connectCaps: 'O que o agente recebe',
  connectTools: [
    { name: 'get_install_guide', text: 'Como instalar o Sysora: npm, binário de release, Docker, Kubernetes, systemd ou dependência Rust.' },
    { name: 'search_docs', text: 'Busca em texto completo em todas as páginas, por seção.' },
    { name: 'read_doc', text: 'Uma página, ou uma seção dela, em markdown.' },
    { name: 'list_docs', text: 'Todas as páginas, agrupadas como na barra lateral.' },
    { name: 'sysora://docs/…', text: 'Cada página como recurso, mais o prompt install-sysora.' },
  ],
  connectMore: 'Como funciona o servidor MCP',
  sections: {
    Introduction: 'Introdução',
    Concepts: 'Conceitos',
    'Running the agent': 'Executando o agente',
    'Security and delivery': 'Segurança e entrega',
    Proposals: 'Propostas',
    Crates: 'Crates',
    Packages: 'Pacotes',
    Decisions: 'Decisões',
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
    'docs/roadmap.md': 'Roteiro',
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
    'docs/adr/README.md': 'Registros de decisão',
    'docs/adr/template.md': 'Modelo',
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
  footerSnapshot: (repository, commit, license) => `Documentación de ${repository} en el commit ${commit}, con licencia ${license}.`,
  footerProposal: 'Sysora es una propuesta con una parte construida: el agente observador de la v0.1. Las cifras de estas páginas son objetivos, no resultados.',
  diagramDrawing: 'Dibujando el diagrama…',
  diagramFailed: 'No se pudo dibujar el diagrama:',
  heroTitle: 'Inteligencia autónoma de infraestructura',
  heroAccent: 'para servidores Linux.',
  heroLead: 'Un agente observador local-first que lee el host, detecta problemas a tiempo y explica el porqué. Escrito en Rust, con modelos pequeños que actúan como observadores.',
  heroFacts: ['Rust', 'Local-first', 'Independiente de la nube', 'Sin LLM obligatorio'],
  badgeVersion: 'versión',
  badgeLicense: 'licencia',
  badgeLanguage: 'lenguaje',
  badgeStatus: 'estado',
  badgeStatusValue: 'agente v0.1 en versión preliminar, el resto propuesto',
  quickStart: 'Inicio rápido',
  commandReference: 'Referencia de comandos',
  source: 'Código fuente',
  videoHeading: 'Presentación',
  videoPlaceholderTitle: 'Vídeo de presentación',
  videoPlaceholderText: 'El vídeo de presentación aparecerá aquí.',
  videoPlay: 'Reproducir el vídeo de presentación',
  videoFrameTitle: 'Vídeo de presentación de Sysora',
  videoUnsupported: 'Tu navegador no puede reproducir este vídeo.',
  vizTag: 'Microagentes sobre la superficie de anomalía',
  vizAria: 'Ilustración animada de una superficie tridimensional en malla con tres picos. Pequeños agentes suben el gradiente de la superficie y se detienen en los picos, y cada pico está etiquetado como un microagente que observa una señal.',
  vizCaption: 'Una ilustración, no son datos medidos. Un microagente es un modelo pequeño que observa una señal. Aquí la señal es una superficie de anomalía sintética s(x), una mezcla de gaussianas que se mueve con el tiempo, y cada agente sube su gradiente hasta el modo del que responde. Pasa el puntero sobre la figura para inyectar una anomalía y mira cómo los agentes convergen hacia ella.',
  vizAgent: 'agente',
  vizDomains: ['memoria', 'disco', 'red'],
  vizProbe: 'anomalía inyectada',
  landingAnnounceTag: 'Nuevo',
  landingAnnounce: 'Servidor MCP para agentes de IA',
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
  connectNoteRemote: 'Solo lectura, sin inicio de sesión. Sirve la documentación de este sitio, así que el agente lee las mismas páginas que tú.',
  connectNoteLocal: 'Se ejecuta en tu máquina desde un clon de este repositorio y necesita Node 22.18 o posterior.',
  connectCaps: 'Qué recibe el agente',
  connectTools: [
    { name: 'get_install_guide', text: 'Cómo instalar Sysora: npm, binario de release, Docker, Kubernetes, systemd o dependencia de Rust.' },
    { name: 'search_docs', text: 'Búsqueda de texto completo en todas las páginas, por sección.' },
    { name: 'read_doc', text: 'Una página, o una sección de ella, en markdown.' },
    { name: 'list_docs', text: 'Todas las páginas, agrupadas como en la barra lateral.' },
    { name: 'sysora://docs/…', text: 'Cada página como recurso, más el prompt install-sysora.' },
  ],
  connectMore: 'Cómo funciona el servidor MCP',
  sections: {
    Introduction: 'Introducción',
    Concepts: 'Conceptos',
    'Running the agent': 'Ejecutar el agente',
    'Security and delivery': 'Seguridad y entrega',
    Proposals: 'Propuestas',
    Crates: 'Crates',
    Packages: 'Paquetes',
    Decisions: 'Decisiones',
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
    'docs/adr/README.md': 'Registros de decisiones',
    'docs/adr/template.md': 'Plantilla',
    'CHANGELOG.md': 'Historial de cambios',
    'CONTRIBUTING.md': 'Cómo contribuir',
    'SECURITY.md': 'Política de seguridad',
  },
}

export const MESSAGES: Record<Locale, Messages> = { en, pt, es }
