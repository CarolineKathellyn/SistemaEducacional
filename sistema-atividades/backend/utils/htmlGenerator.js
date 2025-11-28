const fs = require('fs').promises;
const path = require('path');

async function generateHTML(parsedData, activityInfo, timestamp) {
  const { metadata, htmlContent, fullText, sections } = parsedData;

  // Gerar apenas o menu de navegação
  let content = '';

  if (metadata.sections) {
    content = generateNavigationMenu(metadata.sections, activityInfo, timestamp);
  } else if (htmlContent) {
    content = htmlContent;
  } else if (fullText) {
    content = formatTextToHTML(fullText);
  } else if (sections && sections.conteudoCompleto) {
    content = formatTextToHTML(sections.conteudoCompleto);
  }

  // Se ainda não tiver conteúdo, mostrar mensagem
  if (!content || content.trim() === '') {
    content = '<p><em>Não foi possível extrair o conteúdo do documento. Por favor, verifique o arquivo enviado.</em></p>';
  }

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${metadata.titulo || activityInfo.titulo || 'Atividade'}</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 40px 20px;
        }

        .container {
            max-width: 1400px;
            margin: 0 auto;
        }

        .header {
            text-align: center;
            color: white;
            margin-bottom: 40px;
        }

        .header h1 {
            font-size: 2.5em;
            margin-bottom: 10px;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.2);
        }

        .header-info {
            background: rgba(255,255,255,0.1);
            backdrop-filter: blur(10px);
            padding: 20px;
            border-radius: 12px;
            margin-top: 20px;
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
        }

        .info-item {
            color: white;
            font-size: 0.95em;
        }

        .info-item strong {
            display: block;
            margin-bottom: 5px;
            opacity: 0.9;
        }

        .deadline {
            background: rgba(255, 107, 107, 0.9);
            padding: 15px;
            border-radius: 10px;
            margin-bottom: 40px;
            color: white;
            text-align: center;
            font-weight: bold;
            box-shadow: 0 4px 15px rgba(0,0,0,0.2);
        }

        @media (max-width: 768px) {
            .header h1 {
                font-size: 1.8em;
            }
            .header-info {
                grid-template-columns: 1fr;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>${metadata.titulo || activityInfo.titulo}</h1>
            <div class="header-info">
                <div class="info-item">
                    <strong>📚 Curso:</strong>
                    ${metadata.curso || activityInfo.curso}
                </div>
                <div class="info-item">
                    <strong>📖 Módulo:</strong>
                    ${metadata.modulo || activityInfo.modulo}
                </div>
                <div class="info-item">
                    <strong>📅 Agenda:</strong>
                    ${metadata.agenda || activityInfo.agenda}
                </div>
                <div class="info-item">
                    <strong>👨‍🏫 Professor:</strong>
                    ${metadata.professor || activityInfo.professor_nome}
                </div>
            </div>
        </div>

        ${activityInfo.data_inicio || activityInfo.data_fim ? `
        <div class="deadline">
            ${activityInfo.data_inicio ? `📅 Prazo Inicial: ${formatDate(activityInfo.data_inicio)}` : ''}
            ${activityInfo.data_inicio && activityInfo.data_fim ? ' | ' : ''}
            ${activityInfo.data_fim ? `Prazo Final: ${formatDate(activityInfo.data_fim)}` : ''}
        </div>` : ''}

        ${content}
    </div>
</body>
</html>`;

  return html;
}

function formatTextToHTML(text) {
  if (!text) return '';

  // Se o texto já contém tags HTML (incluindo imagens e formatação), retornar diretamente
  if (/<[^>]+>/.test(text)) {
    // Preservar HTML existente com formatação e imagens
    let html = text;

    // Garantir que strong/bold esteja com a formatação correta
    html = html.replace(/<strong>/g, '<strong style="font-weight: bold;">');
    html = html.replace(/<b>/g, '<strong style="font-weight: bold;">');

    // CENTRALIZAR TODAS AS IMAGENS COM DIV WRAPPER
    // Procurar por TODAS as tags img e envolver com div centralizado
    html = html.replace(
      /<img([^>]*)>/gi,
      function(match, attributes) {
        // Extrair width da imagem se existir, senão usar 300px
        const widthMatch = attributes.match(/width="(\d+)"/);
        const width = widthMatch ? widthMatch[1] : '300';

        // Criar div wrapper centralizado com margem auto e quebra de linha
        return `<div style="text-align: center; margin: 20px auto; clear: both; width: 100%;">` +
               `<img${attributes} style="max-width: ${width}px; width: auto; height: auto; display: inline-block; margin: 0 auto;">` +
               `</div>`;
      }
    );

    return html;
  }

  // Limpar o texto e agrupar linhas quebradas incorretamente
  let cleanedText = text
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .join('\n');

  // Agrupar linhas que fazem parte do mesmo parágrafo
  // Uma linha que não termina com pontuação deve ser juntada com a próxima
  const lines = cleanedText.split('\n');
  const paragraphs = [];
  let currentParagraph = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Se a linha atual está vazia, pular
    if (!line.trim()) continue;

    // Adicionar a linha ao parágrafo atual
    if (currentParagraph) {
      // Se a linha anterior não termina com pontuação, juntar com espaço
      if (!/[.!?:;]$/.test(currentParagraph.trim())) {
        currentParagraph += ' ' + line;
      } else {
        // Caso contrário, iniciar novo parágrafo
        paragraphs.push(currentParagraph);
        currentParagraph = line;
      }
    } else {
      currentParagraph = line;
    }

    // Se esta linha termina com pontuação e a próxima começa com maiúscula ou é título
    const nextLine = lines[i + 1];
    if (nextLine && /[.!?:]$/.test(line) && /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(nextLine)) {
      paragraphs.push(currentParagraph);
      currentParagraph = '';
    }
  }

  // Adicionar o último parágrafo se houver
  if (currentParagraph) {
    paragraphs.push(currentParagraph);
  }

  // Converter parágrafos em HTML
  return paragraphs
    .filter(p => p.trim().length > 0)
    .map(p => `<p>${p.trim()}</p>`)
    .join('\n');
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function generateNavigationMenu(sections, activityInfo, timestamp) {
  // Mapeamento de chaves para títulos e ícones
  const sectionTitles = {
    'apresentacao': { title: 'Apresentação', icon: '📚' },
    'momentoReflexao': { title: 'Momento de Reflexão', icon: '💭' },
    'porqueAprender': { title: 'Por que Aprender?', icon: '❓' },
    'paraComeccar': { title: 'Para Começar o Assunto', icon: '🚀' },
    'mergulhando': { title: 'Mergulhando no Tema', icon: '🏊' },
    'videoaulas': { title: 'Videoaulas', icon: '🎥' },
    'ampliandoHorizontes': { title: 'Ampliando Horizontes', icon: '🌅' },
    'resumindo': { title: 'Resumindo o Estudo', icon: '📝' },
    'atividades': { title: 'Atividades', icon: '✍️' },
    'atividadesMediadas': { title: 'Atividades Mediadas', icon: '👥' },
    'atividadeOnline': { title: 'Atividade Online', icon: '💻' },
    'forumColaboracao': { title: 'Fórum de Colaboração e Apoio', icon: '💬' },
    'questionario': { title: 'Questionário', icon: '📋' },
    'atividadesNaoMediadas': { title: 'Atividades Não Mediadas', icon: '📖' },
    'faleComProfessor': { title: 'Fale com o seu Professor Mediador', icon: '👨‍🏫' },
    'fichario': { title: 'Fichário', icon: '📁' },
    'midiateca': { title: 'Midiateca', icon: '🗂️' },
    'faleComTutor': { title: 'Fale com o seu Tutor', icon: '👤' }
  };

  const colors = ['#667eea', '#764ba2', '#f093fb', '#4facfe', '#43e97b', '#fa709a'];

  const sectionConfig = [];
  let colorIndex = 0;

  // Converter seções dinâmicas em configuração
  for (const key of Object.keys(sections)) {
    if (key === 'prazos') continue; // Ignorar prazos

    // Usar título mapeado ou gerar um a partir da chave
    const mapped = sectionTitles[key];
    const title = mapped ? mapped.title : key
      .replace(/_/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase());

    const icon = mapped ? mapped.icon : '📄';

    sectionConfig.push({
      key: key,
      title: title,
      color: colors[colorIndex % colors.length],
      icon: icon
    });

    colorIndex++;
  }

  const availableSections = sectionConfig.filter(section =>
    sections[section.key] && sections[section.key].trim()
  );

  if (availableSections.length === 0) {
    return `
      <div style="background: white; border-radius: 20px; padding: 50px 30px; box-shadow: 0 10px 40px rgba(0,0,0,0.2); text-align: center;">
        <div style="font-size: 64px; margin-bottom: 20px;">📄</div>
        <h2 style="color: #667eea; font-size: 24pt; margin-bottom: 15px;">Nenhuma seção identificada</h2>
        <p style="color: #6b7280; font-size: 12pt; margin-bottom: 30px; max-width: 600px; margin-left: auto; margin-right: auto;">
          O sistema não conseguiu identificar seções estruturadas no documento.<br>
          Certifique-se de que o documento contém títulos como:<br>
          <strong>"Momento de Reflexão"</strong>, <strong>"Por que Aprender?"</strong>, etc.
        </p>
        <div style="background: #f3f4f6; padding: 20px; border-radius: 10px; margin-top: 30px; text-align: left; max-width: 700px; margin-left: auto; margin-right: auto;">
          <h3 style="color: #374151; font-size: 14pt; margin-bottom: 15px;">💡 Títulos suportados:</h3>
          <ul style="color: #6b7280; font-size: 11pt; line-height: 1.8; columns: 2; column-gap: 20px;">
            <li>Apresentação</li>
            <li>Momento de Reflexão</li>
            <li>Por que Aprender?</li>
            <li>Para Começar o Assunto</li>
            <li>Mergulhando no Tema</li>
            <li>Videoaulas</li>
            <li>Ampliando Horizontes</li>
            <li>Resumindo o Estudo</li>
            <li>Atividades</li>
            <li>Atividades Mediadas</li>
            <li>Atividade on-line</li>
            <li>Fórum de Colaboração e Apoio</li>
            <li>Questionário</li>
            <li>Atividades não mediadas</li>
            <li>Fale com o seu Professor Mediador</li>
            <li>Fichário</li>
            <li>Midiateca</li>
            <li>Fale com o seu Tutor</li>
          </ul>
        </div>
      </div>
    `;
  }

  // Gerar menu de navegação apenas com links
  let navigationMenu = `
    <div style="background: white; border-radius: 20px; padding: 50px 30px; box-shadow: 0 10px 40px rgba(0,0,0,0.2);">
      <h2 style="color: #667eea; font-family: 'Segoe UI', sans-serif; font-size: 28pt; margin-bottom: 15px; text-align: center; font-weight: 700;">
        📑 Conteúdo da Atividade
      </h2>
      <p style="text-align: center; color: #6b7280; font-size: 12pt; margin-bottom: 40px;">
        Clique em cada seção abaixo para acessar o conteúdo
      </p>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px;">
  `;

  for (const section of availableSections) {
    const sectionFileName = `section_${section.key}_${timestamp}.html`;

    navigationMenu += `
      <a href="${sectionFileName}" style="text-decoration: none; display: block;">
        <div style="background: linear-gradient(135deg, ${section.color} 0%, ${adjustColor(section.color, -20)} 100%); border-radius: 15px; padding: 30px 25px; box-shadow: 0 4px 20px rgba(0,0,0,0.15); transition: all 0.3s; cursor: pointer; height: 100%;"
             onmouseover="this.style.transform='translateY(-8px)'; this.style.boxShadow='0 12px 35px rgba(0,0,0,0.25)';"
             onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 4px 20px rgba(0,0,0,0.15)';">
          <div style="text-align: center;">
            <div style="font-size: 48px; margin-bottom: 15px;">${section.icon}</div>
            <h3 style="font-family: 'Segoe UI', sans-serif; font-size: 15pt; margin: 0 0 10px 0; color: white; font-weight: 600;">${section.title}</h3>
            <div style="height: 2px; width: 50px; background: rgba(255,255,255,0.5); margin: 10px auto;"></div>
            <p style="color: rgba(255,255,255,0.95); font-size: 10pt; margin: 10px 0 0 0; font-weight: 500;">Clique para acessar →</p>
          </div>
        </div>
      </a>
    `;
  }

  navigationMenu += `
      </div>
    </div>
  `;

  return navigationMenu;
}

function adjustColor(color, percent) {
  const num = parseInt(color.replace("#",""), 16);
  const amt = Math.round(2.55 * percent);
  const R = (num >> 16) + amt;
  const G = (num >> 8 & 0x00FF) + amt;
  const B = (num & 0x0000FF) + amt;
  return "#" + (0x1000000 + (R<255?R<1?0:R:255)*0x10000 +
    (G<255?G<1?0:G:255)*0x100 +
    (B<255?B<1?0:B:255))
    .toString(16).slice(1);
}

function generateSectionPage(sectionKey, sectionTitle, sectionIcon, sectionContent, sectionColor, activityInfo) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${sectionTitle} - ${activityInfo.titulo}</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Merriweather:wght@300;400;700&family=Open+Sans:wght@300;400;600&display=swap');

        html {
            scroll-behavior: smooth;
        }
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        body {
            font-family: 'Open Sans', 'Segoe UI', sans-serif;
            line-height: 1.6;
            color: #2d3748;
            background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
            min-height: 100vh;
            padding: 40px 20px;
        }
        .container {
            max-width: 900px;
            margin: 0 auto;
            background: white;
            box-shadow: 0 20px 60px rgba(0,0,0,0.15);
            border-radius: 12px;
            overflow: hidden;
        }
        .header {
            background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%);
            color: white;
            padding: 50px 40px;
            position: relative;
            overflow: hidden;
        }
        .header::before {
            content: '';
            position: absolute;
            top: -50%;
            right: -10%;
            width: 400px;
            height: 400px;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 50%;
        }
        .header-content {
            position: relative;
            z-index: 1;
        }
        .header-icon {
            font-size: 56px;
            margin-bottom: 15px;
            display: inline-block;
            filter: drop-shadow(0 4px 6px rgba(0,0,0,0.2));
        }
        .header h1 {
            font-family: 'Merriweather', serif;
            font-size: 2.5em;
            font-weight: 700;
            margin-bottom: 10px;
            line-height: 1.2;
        }
        .header-subtitle {
            font-size: 1.1em;
            opacity: 0.95;
            font-weight: 300;
            letter-spacing: 0.5px;
        }
        .content-wrapper {
            padding: 50px 60px;
            background: white;
        }
        .content {
            font-family: Calibri, 'Open Sans', Arial, sans-serif;
            font-size: 12pt;
            line-height: 1.5;
            color: #2d3748;
        }
        .content p {
            margin-bottom: 18px;
            text-align: justify;
            font-family: Calibri, 'Open Sans', Arial, sans-serif;
            font-size: 12pt;
            line-height: 1.5;
            clear: both; /* Clearfix para garantir que texto fique abaixo das imagens */
        }
        .content p:first-child::first-letter {
            font-size: 3.5em;
            font-family: 'Merriweather', serif;
            font-weight: 700;
            color: #1e3a8a;
        }
        .content strong {
            color: #1e3a8a;
            font-weight: 700 !important;
        }
        .content b {
            color: #1e3a8a;
            font-weight: 700 !important;
        }
        .content h1, .content h2, .content h3, .content h4, .content h5, .content h6 {
            color: #1e3a8a;
            font-weight: 700 !important;
            margin-top: 25px;
            margin-bottom: 15px;
            font-family: Calibri, 'Open Sans', Arial, sans-serif;
            clear: both;
        }
        .content h1 {
            font-size: 16pt;
        }
        .content h2 {
            font-size: 14pt;
        }
        .content h3 {
            font-size: 12pt;
        }
        .content img {
            /* Imagens serão controladas pela div wrapper */
            max-width: 100%;
            height: auto;
        }
        /* Centralizar containers de imagem */
        .content > div {
            margin-bottom: 20px;
        }
        /* Clearfix após parágrafos com imagens */
        .content::after {
            content: "";
            display: table;
            clear: both;
        }
        .divider {
            height: 3px;
            background: linear-gradient(90deg, #1e3a8a 0%, #3b82f6 50%, transparent 100%);
            margin: 30px 0;
            border-radius: 2px;
        }
        .actions {
            padding: 30px 60px 50px;
            text-align: center;
            background: #f8fafc;
            border-top: 1px solid #e2e8f0;
        }
        .btn {
            display: inline-block;
            padding: 14px 32px;
            margin: 0 10px;
            background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%);
            color: white;
            text-decoration: none;
            border-radius: 8px;
            border: none;
            cursor: pointer;
            font-size: 1em;
            font-weight: 600;
            transition: all 0.3s ease;
            box-shadow: 0 4px 15px rgba(30, 58, 138, 0.3);
            font-family: 'Open Sans', sans-serif;
        }
        .btn:hover {
            transform: translateY(-3px);
            box-shadow: 0 8px 25px rgba(30, 58, 138, 0.4);
        }
        .btn:active {
            transform: translateY(-1px);
        }
        .btn-secondary {
            background: linear-gradient(135deg, #64748b 0%, #94a3b8 100%);
            box-shadow: 0 4px 15px rgba(100, 116, 139, 0.3);
        }
        .btn-secondary:hover {
            box-shadow: 0 8px 25px rgba(100, 116, 139, 0.4);
        }

        @media print {
            body {
                background: white;
                padding: 0;
            }
            .container {
                box-shadow: none;
                max-width: 100%;
            }
            .actions {
                display: none;
            }
            .header {
                background: #1e3a8a !important;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
        }

        @media (max-width: 768px) {
            .content-wrapper {
                padding: 30px 25px;
            }
            .header {
                padding: 35px 25px;
            }
            .header h1 {
                font-size: 1.8em;
            }
            .actions {
                padding: 25px 20px 35px;
            }
            .btn {
                display: block;
                margin: 10px 0;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="header-content">
                <div class="header-icon">${sectionIcon}</div>
                <h1>${sectionTitle}</h1>
                <p class="header-subtitle">${activityInfo.titulo}</p>
            </div>
        </div>
        <div class="content-wrapper">
            <div class="content">
                ${formatTextToHTML(sectionContent)}
            </div>
        </div>
        <div class="actions">
            <button onclick="window.history.back()" class="btn btn-secondary">← Voltar ao Menu</button>
            <button onclick="openEditor()" class="btn" id="toggleEditorBtn">✏️ Editar HTML/CSS</button>
        </div>

        <!-- Editor HTML/CSS Avançado -->
        <div id="editorPanel" style="display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.95); z-index: 9999; overflow: auto;">
            <div style="max-width: 1600px; margin: 0 auto; padding: 20px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h2 style="color: white; margin: 0;">✨ Editor HTML/CSS Avançado</h2>
                    <div>
                        <button onclick="toggleViewMode()" id="viewModeBtn" style="padding: 12px 24px; background: #8b5cf6; color: white; border: none; border-radius: 6px; cursor: pointer; margin-right: 10px; font-weight: 600;">👁️ Modo Visual</button>
                        <button onclick="applyChanges()" style="padding: 12px 24px; background: #10b981; color: white; border: none; border-radius: 6px; cursor: pointer; margin-right: 10px; font-weight: 600;">✓ Aplicar</button>
                        <button onclick="closeEditor()" style="padding: 12px 24px; background: #ef4444; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">✕ Fechar</button>
                    </div>
                </div>

                <!-- Modo Código -->
                <div id="codeMode" style="display: block;">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;">
                        <!-- HTML Editor -->
                        <div>
                            <label style="color: white; display: block; margin-bottom: 10px; font-weight: 600; font-size: 14px;">HTML do Conteúdo</label>
                            <textarea id="htmlEditor" style="width: 100%; height: 400px; background: #1e1e1e; color: #d4d4d4; border: 1px solid #3e3e42; border-radius: 6px; padding: 15px; font-family: 'Consolas', 'Monaco', monospace; font-size: 13px; line-height: 1.6; resize: vertical;"></textarea>
                        </div>

                        <!-- CSS Editor -->
                        <div>
                            <label style="color: white; display: block; margin-bottom: 10px; font-weight: 600; font-size: 14px;">CSS Customizado</label>
                            <textarea id="cssEditor" style="width: 100%; height: 400px; background: #1e1e1e; color: #d4d4d4; border: 1px solid #3e3e42; border-radius: 6px; padding: 15px; font-family: 'Consolas', 'Monaco', monospace; font-size: 13px; line-height: 1.6; resize: vertical;"></textarea>
                        </div>
                    </div>
                </div>

                <!-- Modo Visual -->
                <div id="visualMode" style="display: none;">
                    <!-- Toolbar de Elementos -->
                    <div style="background: #2d3748; padding: 15px; border-radius: 6px; margin-bottom: 20px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center;">
                        <span style="color: white; font-weight: 600; margin-right: 10px;">🛠️ Ferramentas:</span>
                        <button onclick="insertElement('p')" class="tool-btn">📝 Parágrafo</button>
                        <button onclick="insertElement('h2')" class="tool-btn">📰 Título H2</button>
                        <button onclick="insertElement('h3')" class="tool-btn">📋 Título H3</button>
                        <button onclick="insertElement('div')" class="tool-btn">📦 Div</button>
                        <button onclick="insertElement('img')" class="tool-btn">🖼️ Imagem</button>
                        <button onclick="insertElement('ul')" class="tool-btn">📃 Lista</button>
                        <button onclick="insertElement('table')" class="tool-btn">📊 Tabela</button>
                        <span style="color: #64748b; margin: 0 10px;">|</span>
                        <button onclick="deleteSelectedElement()" class="tool-btn" style="background: #ef4444;">🗑️ Deletar</button>
                        <button onclick="duplicateSelectedElement()" class="tool-btn" style="background: #06b6d4;">📋 Duplicar</button>
                    </div>

                    <!-- Painel de Edição e Preview -->
                    <div style="display: grid; grid-template-columns: 300px 1fr; gap: 20px;">
                        <!-- Painel de Propriedades -->
                        <div style="background: #2d3748; border-radius: 6px; padding: 20px; height: fit-content; max-height: 600px; overflow-y: auto;">
                            <h3 style="color: white; margin-bottom: 15px; font-size: 16px;">⚙️ Propriedades</h3>
                            <div id="propertiesPanel">
                                <p style="color: #94a3b8; font-size: 14px;">Selecione um elemento para editar suas propriedades</p>
                            </div>
                        </div>

                        <!-- Preview Interativo -->
                        <div>
                            <label style="color: white; display: block; margin-bottom: 10px; font-weight: 600; font-size: 14px;">Preview Interativo (clique nos elementos para selecionar)</label>
                            <div id="visualPreview" style="background: white; border-radius: 6px; padding: 40px; min-height: 500px; box-shadow: 0 4px 20px rgba(0,0,0,0.5); position: relative;">
                                <!-- Conteúdo será carregado aqui -->
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Preview Modo Código -->
                <div id="codePreview">
                    <label style="color: white; display: block; margin-bottom: 10px; font-weight: 600; font-size: 14px;">Preview</label>
                    <div id="previewPane" style="background: white; border-radius: 6px; padding: 40px; min-height: 300px; box-shadow: 0 4px 20px rgba(0,0,0,0.5);"></div>
                </div>

                <div style="margin-top: 20px; padding: 15px; background: rgba(59, 130, 246, 0.1); border-left: 4px solid #3b82f6; border-radius: 4px;">
                    <p style="color: #93c5fd; margin: 0; font-size: 13px;">
                        💡 <strong>Modo Visual:</strong> Clique nos elementos para selecioná-los e editar propriedades. Use as ferramentas para adicionar novos elementos.<br>
                        �� <strong>Modo Código:</strong> Edite HTML e CSS diretamente. Clique em "Aplicar" para salvar permanentemente.
                    </p>
                </div>
            </div>
        </div>

        <style>
            .tool-btn {
                padding: 8px 16px;
                background: #4f46e5;
                color: white;
                border: none;
                border-radius: 4px;
                cursor: pointer;
                font-size: 13px;
                font-weight: 500;
                transition: all 0.2s;
            }
            .tool-btn:hover {
                background: #4338ca;
                transform: translateY(-1px);
            }
            .selected-element {
                outline: 3px solid #3b82f6!important;
                outline-offset: 2px;
                position: relative;
            }
            .selected-element::before {
                content: '✏️ Selecionado';
                position: absolute;
                top: -25px;
                left: 0;
                background: #3b82f6;
                color: white;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 11px;
                font-weight: 600;
                z-index: 1000;
            }
            .element-hover {
                outline: 2px dashed #94a3b8;
                outline-offset: 2px;
                cursor: pointer;
            }
            .property-input {
                width: 100%;
                padding: 8px;
                background: #1e293b;
                color: white;
                border: 1px solid #475569;
                border-radius: 4px;
                margin-bottom: 10px;
                font-size: 13px;
            }
            .property-label {
                color: #cbd5e1;
                font-size: 12px;
                font-weight: 600;
                display: block;
                margin-bottom: 5px;
            }
        </style>

        <script>
            // Extrair timestamp e section key da URL para carregar arquivos raw
            const currentUrl = window.location.pathname;
            const urlMatch = currentUrl.match(/section_(\\w+)_(\\d+)\\.html/);
            const sectionKey = urlMatch ? urlMatch[1] : null;
            const timestamp = urlMatch ? urlMatch[2] : null;

            // Estado do editor
            let selectedElement = null;
            let isVisualMode = false;

            // Função para alternar entre modos
            function toggleViewMode() {
                isVisualMode = !isVisualMode;
                const codeMode = document.getElementById('codeMode');
                const visualMode = document.getElementById('visualMode');
                const codePreview = document.getElementById('codePreview');
                const viewModeBtn = document.getElementById('viewModeBtn');

                if (isVisualMode) {
                    codeMode.style.display = 'none';
                    codePreview.style.display = 'none';
                    visualMode.style.display = 'block';
                    viewModeBtn.textContent = '💻 Modo Código';
                    initVisualMode();
                } else {
                    codeMode.style.display = 'block';
                    codePreview.style.display = 'block';
                    visualMode.style.display = 'none';
                    viewModeBtn.textContent = '👁️ Modo Visual';
                    // Sincronizar HTML do modo visual para o editor de código
                    syncFromVisualToCode();
                }
            }

            // Inicializar modo visual
            function initVisualMode() {
                const visualPreview = document.getElementById('visualPreview');
                const htmlEditor = document.getElementById('htmlEditor');
                const cssEditor = document.getElementById('cssEditor');

                // Carregar conteúdo no preview visual
                visualPreview.innerHTML = '<style>' + cssEditor.value + '</style>' + htmlEditor.value;

                // Adicionar eventos de clique e hover em todos os elementos
                makeElementsSelectable(visualPreview);
            }

            // Tornar elementos selecionáveis
            function makeElementsSelectable(container) {
                const allElements = container.querySelectorAll('p, h1, h2, h3, h4, h5, h6, div, img, ul, ol, li, table, tr, td, th, span, strong, em');

                allElements.forEach(element => {
                    // Adicionar hover
                    element.addEventListener('mouseenter', function(e) {
                        if (e.target !== container && !e.target.classList.contains('selected-element')) {
                            e.target.classList.add('element-hover');
                        }
                        e.stopPropagation();
                    });

                    element.addEventListener('mouseleave', function(e) {
                        e.target.classList.remove('element-hover');
                    });

                    // Adicionar clique para seleção
                    element.addEventListener('click', function(e) {
                        e.preventDefault();
                        e.stopPropagation();
                        selectElement(e.target);
                    });
                });
            }

            // Selecionar elemento
            function selectElement(element) {
                // Remover seleção anterior
                if (selectedElement) {
                    selectedElement.classList.remove('selected-element');
                }

                // Selecionar novo elemento
                selectedElement = element;
                element.classList.add('selected-element');
                element.classList.remove('element-hover');

                // Mostrar propriedades
                showProperties(element);
            }

            // Mostrar propriedades do elemento selecionado
            function showProperties(element) {
                const panel = document.getElementById('propertiesPanel');
                const tagName = element.tagName.toLowerCase();
                const computedStyle = window.getComputedStyle(element);

                let propertiesHTML = '<div style="margin-bottom: 15px;">';
                propertiesHTML += '<span style="color: #3b82f6; font-weight: 700; font-size: 14px;">&lt;' + tagName + '&gt;</span>';
                propertiesHTML += '</div>';

                // Conteúdo do elemento (se for texto)
                if (tagName === 'p' || tagName.startsWith('h') || tagName === 'span' || tagName === 'strong' || tagName === 'em') {
                    propertiesHTML += '<label class="property-label">Texto:</label>';
                    propertiesHTML += '<textarea class="property-input" onchange="updateElementContent(this.value)" style="min-height: 80px;">' + element.textContent + '</textarea>';
                }

                // Propriedades de imagem
                if (tagName === 'img') {
                    propertiesHTML += '<label class="property-label">URL da Imagem:</label>';
                    propertiesHTML += '<input type="text" class="property-input" value="' + (element.src || '') + '" onchange="updateImageSrc(this.value)">';

                    propertiesHTML += '<label class="property-label">Largura (px):</label>';
                    propertiesHTML += '<input type="number" class="property-input" value="' + (element.width || '') + '" onchange="updateImageWidth(this.value)">';

                    propertiesHTML += '<label class="property-label">Alt Text:</label>';
                    propertiesHTML += '<input type="text" class="property-input" value="' + (element.alt || '') + '" onchange="updateImageAlt(this.value)">';
                }

                // Posicionamento
                propertiesHTML += '<hr style="border-color: #475569; margin: 20px 0;">';
                propertiesHTML += '<h4 style="color: white; margin-bottom: 10px; font-size: 14px;">📐 Posicionamento</h4>';

                propertiesHTML += '<label class="property-label">Display:</label>';
                propertiesHTML += '<select class="property-input" onchange="updateStyle(\\'display\\', this.value)">';
                propertiesHTML += '<option value="block"' + (computedStyle.display === 'block' ? ' selected' : '') + '>Block</option>';
                propertiesHTML += '<option value="inline-block"' + (computedStyle.display === 'inline-block' ? ' selected' : '') + '>Inline Block</option>';
                propertiesHTML += '<option value="inline"' + (computedStyle.display === 'inline' ? ' selected' : '') + '>Inline</option>';
                propertiesHTML += '<option value="flex"' + (computedStyle.display === 'flex' ? ' selected' : '') + '>Flex</option>';
                propertiesHTML += '<option value="none"' + (computedStyle.display === 'none' ? ' selected' : '') + '>None</option>';
                propertiesHTML += '</select>';

                propertiesHTML += '<label class="property-label">Alinhamento de Texto:</label>';
                propertiesHTML += '<select class="property-input" onchange="updateStyle(\\'text-align\\', this.value)">';
                propertiesHTML += '<option value="left"' + (computedStyle.textAlign === 'left' ? ' selected' : '') + '>Esquerda</option>';
                propertiesHTML += '<option value="center"' + (computedStyle.textAlign === 'center' ? ' selected' : '') + '>Centro</option>';
                propertiesHTML += '<option value="right"' + (computedStyle.textAlign === 'right' ? ' selected' : '') + '>Direita</option>';
                propertiesHTML += '<option value="justify"' + (computedStyle.textAlign === 'justify' ? ' selected' : '') + '>Justificado</option>';
                propertiesHTML += '</select>';

                propertiesHTML += '<label class="property-label">Float:</label>';
                propertiesHTML += '<select class="property-input" onchange="updateStyle(\\'float\\', this.value)">';
                propertiesHTML += '<option value="none"' + (computedStyle.float === 'none' ? ' selected' : '') + '>None</option>';
                propertiesHTML += '<option value="left"' + (computedStyle.float === 'left' ? ' selected' : '') + '>Left</option>';
                propertiesHTML += '<option value="right"' + (computedStyle.float === 'right' ? ' selected' : '') + '>Right</option>';
                propertiesHTML += '</select>';

                // Margens e Padding
                propertiesHTML += '<hr style="border-color: #475569; margin: 20px 0;">';
                propertiesHTML += '<h4 style="color: white; margin-bottom: 10px; font-size: 14px;">📏 Espaçamento</h4>';

                const currentMargin = element.style.margin || '0px';
                propertiesHTML += '<label class="property-label">Margem:</label>';
                propertiesHTML += '<input type="text" class="property-input" value="' + currentMargin + '" onchange="updateStyle(\\'margin\\', this.value)" placeholder="Ex: 10px 20px">';

                const currentPadding = element.style.padding || '0px';
                propertiesHTML += '<label class="property-label">Padding:</label>';
                propertiesHTML += '<input type="text" class="property-input" value="' + currentPadding + '" onchange="updateStyle(\\'padding\\', this.value)" placeholder="Ex: 10px 20px">';

                // Estilo de texto
                propertiesHTML += '<hr style="border-color: #475569; margin: 20px 0;">';
                propertiesHTML += '<h4 style="color: white; margin-bottom: 10px; font-size: 14px;">✍️ Texto</h4>';

                propertiesHTML += '<label class="property-label">Cor do Texto:</label>';
                propertiesHTML += '<input type="color" class="property-input" value="' + rgbToHex(computedStyle.color) + '" onchange="updateStyle(\\'color\\', this.value)">';

                propertiesHTML += '<label class="property-label">Tamanho da Fonte:</label>';
                propertiesHTML += '<input type="text" class="property-input" value="' + computedStyle.fontSize + '" onchange="updateStyle(\\'font-size\\', this.value)" placeholder="Ex: 16px">';

                propertiesHTML += '<label class="property-label">Peso da Fonte:</label>';
                propertiesHTML += '<select class="property-input" onchange="updateStyle(\\'font-weight\\', this.value)">';
                propertiesHTML += '<option value="normal"' + (computedStyle.fontWeight === '400' || computedStyle.fontWeight === 'normal' ? ' selected' : '') + '>Normal</option>';
                propertiesHTML += '<option value="bold"' + (computedStyle.fontWeight === '700' || computedStyle.fontWeight === 'bold' ? ' selected' : '') + '>Negrito</option>';
                propertiesHTML += '</select>';

                // Background
                propertiesHTML += '<label class="property-label">Cor de Fundo:</label>';
                propertiesHTML += '<input type="color" class="property-input" value="' + rgbToHex(computedStyle.backgroundColor) + '" onchange="updateStyle(\\'background-color\\', this.value)">';

                // Largura
                propertiesHTML += '<label class="property-label">Largura:</label>';
                propertiesHTML += '<input type="text" class="property-input" value="' + (element.style.width || 'auto') + '" onchange="updateStyle(\\'width\\', this.value)" placeholder="Ex: 100px, 50%, auto">';

                // Altura
                propertiesHTML += '<label class="property-label">Altura:</label>';
                propertiesHTML += '<input type="text" class="property-input" value="' + (element.style.height || 'auto') + '" onchange="updateStyle(\\'height\\', this.value)" placeholder="Ex: 100px, 50%, auto">';

                // Botões de ação
                propertiesHTML += '<hr style="border-color: #475569; margin: 20px 0;">';
                propertiesHTML += '<div style="display: flex; gap: 8px;">';
                propertiesHTML += '<button onclick="moveElementUp()" class="tool-btn" style="flex: 1;">⬆️ Mover Cima</button>';
                propertiesHTML += '<button onclick="moveElementDown()" class="tool-btn" style="flex: 1;">⬇️ Mover Baixo</button>';
                propertiesHTML += '</div>';

                panel.innerHTML = propertiesHTML;
            }

            // Converter RGB para HEX
            function rgbToHex(rgb) {
                if (rgb.startsWith('#')) return rgb;
                const values = rgb.match(/\\d+/g);
                if (!values || values.length < 3) return '#000000';
                const hex = '#' + values.slice(0,3).map(x => {
                    const h = parseInt(x).toString(16);
                    return h.length === 1 ? '0' + h : h;
                }).join('');
                return hex;
            }

            // Atualizar conteúdo do elemento
            function updateElementContent(value) {
                if (selectedElement) {
                    selectedElement.textContent = value;
                }
            }

            // Atualizar estilo do elemento
            function updateStyle(property, value) {
                if (selectedElement) {
                    selectedElement.style[property] = value;
                }
            }

            // Atualizar propriedades de imagem
            function updateImageSrc(value) {
                if (selectedElement && selectedElement.tagName === 'IMG') {
                    selectedElement.src = value;
                }
            }

            function updateImageWidth(value) {
                if (selectedElement && selectedElement.tagName === 'IMG') {
                    selectedElement.width = value;
                    selectedElement.style.width = value + 'px';
                }
            }

            function updateImageAlt(value) {
                if (selectedElement && selectedElement.tagName === 'IMG') {
                    selectedElement.alt = value;
                }
            }

            // Mover elemento para cima
            function moveElementUp() {
                if (!selectedElement || !selectedElement.previousElementSibling) return;
                selectedElement.parentNode.insertBefore(selectedElement, selectedElement.previousElementSibling);
            }

            // Mover elemento para baixo
            function moveElementDown() {
                if (!selectedElement || !selectedElement.nextElementSibling) return;
                selectedElement.parentNode.insertBefore(selectedElement.nextElementSibling, selectedElement);
            }

            // Deletar elemento selecionado
            function deleteSelectedElement() {
                if (!selectedElement) {
                    alert('Selecione um elemento primeiro!');
                    return;
                }
                if (confirm('Tem certeza que deseja deletar este elemento?')) {
                    selectedElement.remove();
                    selectedElement = null;
                    document.getElementById('propertiesPanel').innerHTML = '<p style="color: #94a3b8; font-size: 14px;">Elemento deletado. Selecione outro elemento.</p>';
                }
            }

            // Duplicar elemento selecionado
            function duplicateSelectedElement() {
                if (!selectedElement) {
                    alert('Selecione um elemento primeiro!');
                    return;
                }
                const clone = selectedElement.cloneNode(true);
                clone.classList.remove('selected-element');
                selectedElement.parentNode.insertBefore(clone, selectedElement.nextSibling);

                // Tornar o clone selecionável
                makeElementsSelectable(document.getElementById('visualPreview'));

                showNotification('✓ Elemento duplicado!');
            }

            // Inserir novo elemento
            function insertElement(type) {
                const visualPreview = document.getElementById('visualPreview');
                let newElement;

                switch(type) {
                    case 'p':
                        newElement = document.createElement('p');
                        newElement.textContent = 'Novo parágrafo. Clique para editar.';
                        break;
                    case 'h2':
                        newElement = document.createElement('h2');
                        newElement.textContent = 'Novo Título H2';
                        break;
                    case 'h3':
                        newElement = document.createElement('h3');
                        newElement.textContent = 'Novo Título H3';
                        break;
                    case 'div':
                        newElement = document.createElement('div');
                        newElement.textContent = 'Nova div. Clique para editar.';
                        newElement.style.padding = '20px';
                        newElement.style.border = '2px dashed #cbd5e1';
                        newElement.style.margin = '10px 0';
                        break;
                    case 'img':
                        newElement = document.createElement('img');
                        newElement.src = 'https://via.placeholder.com/300x200?text=Nova+Imagem';
                        newElement.alt = 'Nova imagem';
                        newElement.style.maxWidth = '300px';
                        newElement.style.display = 'block';
                        newElement.style.margin = '20px auto';
                        break;
                    case 'ul':
                        newElement = document.createElement('ul');
                        for (let i = 1; i <= 3; i++) {
                            const li = document.createElement('li');
                            li.textContent = 'Item ' + i;
                            newElement.appendChild(li);
                        }
                        break;
                    case 'table':
                        newElement = document.createElement('table');
                        newElement.style.border = '1px solid #cbd5e1';
                        newElement.style.borderCollapse = 'collapse';
                        newElement.style.width = '100%';
                        for (let i = 0; i < 3; i++) {
                            const tr = document.createElement('tr');
                            for (let j = 0; j < 3; j++) {
                                const td = document.createElement(i === 0 ? 'th' : 'td');
                                td.textContent = i === 0 ? 'Cabeçalho ' + (j+1) : 'Célula ' + i + ',' + j;
                                td.style.border = '1px solid #cbd5e1';
                                td.style.padding = '8px';
                                tr.appendChild(td);
                            }
                            newElement.appendChild(tr);
                        }
                        break;
                }

                if (selectedElement) {
                    // Inserir após elemento selecionado
                    selectedElement.parentNode.insertBefore(newElement, selectedElement.nextSibling);
                } else {
                    // Inserir no final
                    visualPreview.appendChild(newElement);
                }

                // Tornar o novo elemento selecionável
                makeElementsSelectable(visualPreview);

                // Selecionar o novo elemento
                selectElement(newElement);

                showNotification('✓ Elemento inserido!');
            }

            // Sincronizar do modo visual para o código
            function syncFromVisualToCode() {
                const visualPreview = document.getElementById('visualPreview');
                const htmlEditor = document.getElementById('htmlEditor');

                // Remover classes de seleção antes de sincronizar
                const selected = visualPreview.querySelectorAll('.selected-element, .element-hover');
                selected.forEach(el => {
                    el.classList.remove('selected-element', 'element-hover');
                });

                // Extrair apenas o conteúdo, não incluir a tag style
                let content = visualPreview.innerHTML;
                // Remover tag style do conteúdo
                content = content.replace(/<style[^>]*>.*?<\\/style>/gs, '').trim();

                htmlEditor.value = content;
                doUpdatePreview();
            }

            // Função para abrir o editor
            function openEditor() {
                try {
                    const editor = document.getElementById('editorPanel');
                    const htmlEditor = document.getElementById('htmlEditor');
                    const cssEditor = document.getElementById('cssEditor');

                    if (!editor || !htmlEditor || !cssEditor) {
                        alert('Erro: Elementos não encontrados!');
                        return;
                    }

                    // Mostrar editor
                    editor.style.display = 'block';
                    document.body.style.overflow = 'hidden';

                    // Tentar carregar arquivos HTML/CSS brutos (raw) salvos durante o upload
                    if (sectionKey && timestamp) {
                        const rawHtmlUrl = '/generated/section_' + sectionKey + '_' + timestamp + '_raw.html';
                        const rawCssUrl = '/generated/section_' + sectionKey + '_' + timestamp + '_raw.css';

                        console.log('Tentando carregar arquivos editáveis:', rawHtmlUrl, rawCssUrl);

                        // Carregar HTML raw
                        fetch(rawHtmlUrl)
                            .then(response => {
                                if (response.ok) {
                                    return response.text();
                                }
                                throw new Error('Arquivo HTML raw não encontrado');
                            })
                            .then(html => {
                                htmlEditor.value = html;
                                console.log('HTML raw carregado:', html.length, 'caracteres');
                            })
                            .catch(error => {
                                console.warn('Usando fallback para HTML:', error);
                                // Fallback: usar APENAS o conteúdo da div .content
                                const contentDiv = document.querySelector('.content');
                                if (contentDiv) {
                                    htmlEditor.value = contentDiv.innerHTML;
                                }
                            });

                        // Carregar CSS raw
                        fetch(rawCssUrl)
                            .then(response => {
                                if (response.ok) {
                                    return response.text();
                                }
                                throw new Error('Arquivo CSS raw não encontrado');
                            })
                            .then(css => {
                                cssEditor.value = css;
                                console.log('CSS raw carregado:', css.length, 'caracteres');
                                doUpdatePreview();
                            })
                            .catch(error => {
                                console.warn('Usando fallback para CSS:', error);
                                // Fallback: usar estilos da página
                                loadStylesFromPage();
                            });
                    } else {
                        // Fallback: carregar APENAS o conteúdo da div .content
                        const contentDiv = document.querySelector('.content');
                        if (contentDiv) {
                            htmlEditor.value = contentDiv.innerHTML;
                        }
                        loadStylesFromPage();
                    }

                } catch (error) {
                    console.error('Erro ao abrir editor:', error);
                    alert('Erro ao abrir editor: ' + error.message);
                }
            }

            // Função auxiliar para carregar estilos da página
            function loadStylesFromPage() {
                const cssEditor = document.getElementById('cssEditor');
                const allStyles = [];

                const styleTags = document.querySelectorAll('style');
                styleTags.forEach((styleTag, index) => {
                    if (styleTag.textContent.includes('editorPanel') ||
                        styleTag.textContent.includes('slideIn')) {
                        return;
                    }
                    allStyles.push('/* Style tag ' + (index + 1) + ' */');
                    allStyles.push(styleTag.textContent);
                    allStyles.push('');
                });

                const customStyles = document.getElementById('customStyles');
                if (customStyles && customStyles.textContent.trim()) {
                    allStyles.push('/* CSS Customizado */');
                    allStyles.push(customStyles.textContent);
                }

                if (allStyles.length === 0) {
                    allStyles.push('/* Adicione seu CSS customizado aqui */');
                }

                cssEditor.value = allStyles.join('\\n');
                doUpdatePreview();
            }

            // Função para fechar o editor
            function closeEditor() {
                const editor = document.getElementById('editorPanel');
                if (editor) {
                    editor.style.display = 'none';
                    document.body.style.overflow = 'auto';
                }
            }

            // Função para atualizar o preview
            function doUpdatePreview() {
                try {
                    const htmlEditor = document.getElementById('htmlEditor');
                    const cssEditor = document.getElementById('cssEditor');
                    const preview = document.getElementById('previewPane');

                    if (!htmlEditor || !cssEditor || !preview) {
                        return;
                    }

                    const htmlContent = htmlEditor.value;
                    const cssContent = cssEditor.value;

                    // Criar preview com estilos aplicados
                    // Criar um mini documento com os estilos
                    preview.innerHTML = '<style>' + cssContent + '</style>' +
                        '<div style="background: white; min-height: 400px;">' +
                        htmlContent +
                        '</div>';
                } catch (error) {
                    console.error('Erro ao atualizar preview:', error);
                }
            }

            // Função para aplicar mudanças
            function applyChanges() {
                try {
                    const htmlEditor = document.getElementById('htmlEditor');
                    const cssEditor = document.getElementById('cssEditor');
                    const contentDiv = document.querySelector('.content');

                    if (!htmlEditor || !cssEditor || !contentDiv) {
                        alert('Erro ao aplicar mudanças!');
                        return;
                    }

                    // Atualizar APENAS o conteúdo da div .content (preservando estrutura da página)
                    contentDiv.innerHTML = htmlEditor.value;

                    // Atualizar/criar tag de estilo para o CSS editado
                    let customStyleTag = document.getElementById('customStyles');
                    if (!customStyleTag) {
                        customStyleTag = document.createElement('style');
                        customStyleTag.id = 'customStyles';
                        document.head.appendChild(customStyleTag);
                    }
                    customStyleTag.textContent = cssEditor.value;

                    // Salvar no servidor se temos sectionKey e timestamp
                    if (sectionKey && timestamp) {
                        const token = localStorage.getItem('token');
                        if (!token) {
                            showNotification('⚠️ Alterações aplicadas localmente (token não encontrado)');
                            closeEditor();
                            return;
                        }

                        // Enviar para o servidor
                        fetch('/api/upload/save-section', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': 'Bearer ' + token
                            },
                            body: JSON.stringify({
                                sectionKey: sectionKey,
                                timestamp: timestamp,
                                htmlContent: htmlEditor.value,
                                cssContent: cssEditor.value
                            })
                        })
                        .then(response => {
                            if (!response.ok) {
                                throw new Error('Erro ao salvar no servidor: ' + response.status);
                            }
                            return response.json();
                        })
                        .then(data => {
                            console.log('Alterações salvas no servidor:', data);
                            showNotification('✓ Alterações salvas permanentemente!');
                        })
                        .catch(error => {
                            console.error('Erro ao salvar no servidor:', error);
                            showNotification('⚠️ Alterações aplicadas localmente (erro ao salvar no servidor)');
                        });
                    } else {
                        showNotification('✓ Alterações aplicadas localmente!');
                    }

                    // Fechar editor
                    closeEditor();

                    // Reconfigurar eventos do botão de voltar (caso tenha sido alterado)
                    setTimeout(function() {
                        const backBtn = document.querySelector('button[onclick*="history.back"]');
                        const editBtn = document.querySelector('button[onclick*="openEditor"]');

                        if (editBtn && !editBtn.onclick) {
                            editBtn.onclick = openEditor;
                        }
                    }, 100);
                } catch (error) {
                    console.error('Erro ao aplicar mudanças:', error);
                    alert('Erro ao aplicar mudanças: ' + error.message);
                }
            }

            function showNotification(message) {
                const notification = document.createElement('div');
                notification.textContent = message;
                notification.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #10b981; color: white; padding: 15px 25px; border-radius: 8px; box-shadow: 0 4px 20px rgba(0,0,0,0.3); z-index: 10000; font-weight: 600; animation: slideIn 0.3s ease;';
                document.body.appendChild(notification);

                setTimeout(() => {
                    notification.style.animation = 'slideOut 0.3s ease';
                    setTimeout(() => notification.remove(), 300);
                }, 3000);
            }

            // Configurar eventos quando a página carregar
            document.addEventListener('DOMContentLoaded', function() {
                console.log('Página carregada!');

                const htmlEditor = document.getElementById('htmlEditor');
                const cssEditor = document.getElementById('cssEditor');

                if (htmlEditor) {
                    htmlEditor.addEventListener('input', doUpdatePreview);
                }

                if (cssEditor) {
                    cssEditor.addEventListener('input', doUpdatePreview);
                }

                console.log('Editor configurado e pronto!');
            });
        </script>

        <style>
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOut {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(100%); opacity: 0; }
            }

            #editorPanel textarea {
                scrollbar-width: thin;
                scrollbar-color: #4b5563 #1e1e1e;
            }

            #editorPanel textarea::-webkit-scrollbar {
                width: 8px;
            }

            #editorPanel textarea::-webkit-scrollbar-track {
                background: #1e1e1e;
            }

            #editorPanel textarea::-webkit-scrollbar-thumb {
                background: #4b5563;
                border-radius: 4px;
            }

            #editorPanel textarea::-webkit-scrollbar-thumb:hover {
                background: #6b7280;
            }
        </style>
    </div>
    </div>
</body>
</html>`;
}

async function generateSectionPages(sections, activityInfo, timestamp, outputDir) {
  const fs = require('fs').promises;
  const path = require('path');

  // Mapeamento de chaves para títulos e ícones (mesmo do menu)
  const sectionTitles = {
    'apresentacao': { title: 'Apresentação', icon: '📚' },
    'momentoReflexao': { title: 'Momento de Reflexão', icon: '💭' },
    'porqueAprender': { title: 'Por que Aprender?', icon: '❓' },
    'paraComeccar': { title: 'Para Começar o Assunto', icon: '🚀' },
    'mergulhando': { title: 'Mergulhando no Tema', icon: '🏊' },
    'videoaulas': { title: 'Videoaulas', icon: '🎥' },
    'ampliandoHorizontes': { title: 'Ampliando Horizontes', icon: '🌅' },
    'resumindo': { title: 'Resumindo o Estudo', icon: '📝' },
    'atividades': { title: 'Atividades', icon: '✍️' },
    'atividadesMediadas': { title: 'Atividades Mediadas', icon: '👥' },
    'atividadeOnline': { title: 'Atividade Online', icon: '💻' },
    'forumColaboracao': { title: 'Fórum de Colaboração e Apoio', icon: '💬' },
    'questionario': { title: 'Questionário', icon: '📋' },
    'atividadesNaoMediadas': { title: 'Atividades Não Mediadas', icon: '📖' },
    'faleComProfessor': { title: 'Fale com o seu Professor Mediador', icon: '👨‍🏫' },
    'fichario': { title: 'Fichário', icon: '📁' },
    'midiateca': { title: 'Midiateca', icon: '🗂️' },
    'faleComTutor': { title: 'Fale com o seu Tutor', icon: '👤' }
  };

  const colors = ['#667eea', '#764ba2', '#f093fb', '#4facfe', '#43e97b', '#fa709a'];

  const generatedFiles = [];
  let colorIndex = 0;

  for (const [key, content] of Object.entries(sections)) {
    if (key === 'prazos' || !content || !content.trim()) continue;

    // Usar título mapeado ou gerar um a partir da chave
    const mapped = sectionTitles[key];
    const title = mapped ? mapped.title : key
      .replace(/_/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase());

    const icon = mapped ? mapped.icon : '📄';
    const color = colors[colorIndex % colors.length];

    const sectionHTML = generateSectionPage(
      key,
      title,
      icon,
      content,
      color,
      activityInfo
    );

    const filename = `section_${key}_${timestamp}.html`;
    const filepath = path.join(outputDir, filename);

    await fs.writeFile(filepath, sectionHTML);
    generatedFiles.push(filename);

    console.log(`✓ Seção gerada: ${title} -> ${filename}`);

    colorIndex++;
  }

  return generatedFiles;
}

module.exports = { generateHTML, generateSectionPages };
