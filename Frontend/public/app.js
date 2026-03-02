const API_BASE = "http://127.0.0.1:8000"; // ou http://localhost:8000

// Funcionalidade de Abas
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const tabName = btn.getAttribute("data-tab");

    // Remove a classe active de todos os botões e conteúdos
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(content => content.classList.remove("active"));

    // Adiciona a classe active ao botão clicado e seu conteúdo
    btn.classList.add("active");
    document.getElementById(tabName).classList.add("active");
  });
});

// Funcionalidade de Passos em qualquer aba com pastas
function initializeFolders() {
  document.querySelectorAll(".folder-item").forEach(folder => {
    folder.addEventListener("click", () => {
      const stepNumber = folder.getAttribute("data-step");
      const parentTab = folder.closest(".tab-content");
      const folderLabel = folder.querySelector(".folder-label").textContent;

      // Remove a classe active de todos os passos da mesma aba
      parentTab.querySelectorAll(".folder-item").forEach(f => f.classList.remove("active"));

      // Adiciona a classe active ao passo clicado
      folder.classList.add("active");

      // Atualiza o conteúdo do passo
      const content = parentTab.querySelector(".gerador-content");

      // Se é o passo 1 (Medições Analógicas), mostrar grid
      if (stepNumber === "1") {
        content.innerHTML = `
          <h2>${folderLabel}</h2>
          <div class="excel-grid" id="medicoesGrid">
            ${generateExcelGrid()}
          </div>
        `;
      } else {
        content.innerHTML = `
          <h2>${folderLabel}</h2>
          <p>Conteúdo do passo ${stepNumber} será adicionado aqui.</p>
        `;
      }
    });
  });
}

// Função para gerar o grid tipo Excel
function generateExcelGrid() {
  let html = '';

  // Headers (4 colunas)
  const headers = ['Coluna 1', 'Coluna 2', 'Coluna 3', 'Coluna 4'];
  headers.forEach(header => {
    html += `<div class="grid-cell header">${header}</div>`;
  });

  // 10 linhas de dados
  for (let row = 1; row <= 10; row++) {
    for (let col = 1; col <= 4; col++) {
      html += `<input type="text" class="grid-cell" placeholder="Linha ${row}, Col ${col}" />`;
    }
  }

  return html;
}

// Inicializar passos quando a página carrega
initializeFolders();

document.getElementById("btn").addEventListener("click", async () => {
  const a = Number(document.getElementById("a").value);
  const b = Number(document.getElementById("b").value);
  const op = document.getElementById("op").value;

  try {
    const r = await fetch(`${API_BASE}/calc`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ a, b, op })
    });

    const data = await r.json();

    if (!r.ok) {
      document.getElementById("msg").textContent = data.detail || "Erro";
      document.getElementById("res").textContent = "—";
      return;
    }

    document.getElementById("msg").textContent = "";
    document.getElementById("res").textContent = data.resultado;
  } catch (e) {
    document.getElementById("msg").textContent =
      "Não consegui falar com o backend. Confirme se o FastAPI está rodando em :8000.";
  }
});

// Funcionalidade de Gravação de Dados
let recordingInterval = 60000; // Intervalo padrão em milissegundos (60s)
let timeUnitMultiplier = 1000; // Multiplicador para converter segundos para ms
let isRecording = false;
let recordingTimer = null;
let currentBrowsePath = null; // Caminho atual do navegador

// Botão para selecionar caminho
document.getElementById("btnSelectPath").addEventListener("click", async () => {
  try {
    // Buscar lista inicial de arquivos/pastas
    const response = await fetch(`${API_BASE}/browse-files`);
    const data = await response.json();

    if (!response.ok) {
      showMessage("Erro ao listar arquivos: " + data.detail, "error");
      return;
    }

    currentBrowsePath = data.current_path;
    showFileBrowser(data);
  } catch (error) {
    showMessage("Erro ao conectar ao servidor: " + error.message, "error");
  }
});

// Função para exibir navegador de arquivos
function showFileBrowser(data) {
  const currentPath = data.current_path;
  const parentPath = data.parent_path;
  const items = data.items;

  // Criar modal
  const modal = document.createElement("div");
  modal.className = "file-browser-modal";
  modal.innerHTML = `
    <div class="file-browser-content">
      <div class="file-browser-header">
        <h3>Selecionar arquivo CSV</h3>
        <button class="btn-close">✕</button>
      </div>
      
      <div class="file-browser-path">
        <input type="text" id="browserPath" value="${currentPath}" readonly class="path-input">
        <button id="btnGoUp" class="btn-secondary" ${parentPath === currentPath ? 'disabled' : ''}>📁 Voltar</button>
      </div>

      <div class="file-browser-list">
        ${items.length === 0 ? '<p class="no-items">Nenhuma pasta ou arquivo CSV encontrado</p>' : ''}
        ${items.map(item => `
          <div class="file-item ${item.type}" data-path="${item.path}">
            <span class="item-icon">${item.type === "folder" ? "📁" : "📄"}</span>
            <span class="item-name">${item.name}</span>
          </div>
        `).join('')}
      </div>

      <div class="file-browser-footer">
        <button id="btnSelectFile" class="btn-success" disabled>Selecionar</button>
        <button id="btnCancelBrowser" class="btn-secondary">Cancelar</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  let selectedPath = null;

  // Fechar modal
  modal.querySelector(".btn-close").addEventListener("click", () => modal.remove());
  document.getElementById("btnCancelBrowser").addEventListener("click", () => modal.remove());

  // Voltar para pasta anterior
  if (parentPath !== currentPath) {
    document.getElementById("btnGoUp").addEventListener("click", async () => {
      const response = await fetch(`${API_BASE}/browse-files?path=${encodeURIComponent(parentPath)}`);
      const newData = await response.json();
      modal.remove();
      showFileBrowser(newData);
    });
  }

  // Clicar em itens
  document.querySelectorAll(".file-item").forEach(item => {
    item.addEventListener("click", async (e) => {
      // Remover seleção anterior
      document.querySelectorAll(".file-item").forEach(i => i.classList.remove("selected"));
      item.classList.add("selected");

      const itemPath = item.getAttribute("data-path");
      const itemType = item.classList.contains("folder") ? "folder" : "file";

      if (itemType === "folder") {
        // Se é pasta, navegar para dentro
        item.addEventListener("dblclick", async () => {
          const response = await fetch(`${API_BASE}/browse-files?path=${encodeURIComponent(itemPath)}`);
          const newData = await response.json();
          modal.remove();
          showFileBrowser(newData);
        });
        // Permitir double click
        if (e.detail === 2) {
          const response = await fetch(`${API_BASE}/browse-files?path=${encodeURIComponent(itemPath)}`);
          const newData = await response.json();
          modal.remove();
          showFileBrowser(newData);
        }
      } else {
        // Se é arquivo, ativar botão de seleção
        selectedPath = itemPath;
        document.getElementById("btnSelectFile").disabled = false;
      }
    });

    // Double click em pastas para navegar
    if (item.classList.contains("folder")) {
      item.addEventListener("dblclick", async () => {
        const itemPath = item.getAttribute("data-path");
        const response = await fetch(`${API_BASE}/browse-files?path=${encodeURIComponent(itemPath)}`);
        const newData = await response.json();
        modal.remove();
        showFileBrowser(newData);
      });
    }
  });

  // Selecionar arquivo
  document.getElementById("btnSelectFile").addEventListener("click", () => {
    if (selectedPath) {
      document.getElementById("filepath").value = selectedPath;
      document.getElementById("infoPath").textContent = selectedPath;
      showMessage("Caminho selecionado com sucesso!", "success");
      modal.remove();
    }
  });
}

// Monitorar mudança na unidade de tempo
document.getElementById("timeUnit").addEventListener("change", () => {
  const unit = document.getElementById("timeUnit").value;
  const currentDisplay = document.getElementById("currentInterval").textContent;

  if (unit === "seconds") {
    timeUnitMultiplier = 1000;
    document.querySelector("small").textContent = `Tempo atualmente configurado: ${currentDisplay}s`;
  } else {
    timeUnitMultiplier = 1;
    document.querySelector("small").textContent = `Tempo atualmente configurado: ${currentDisplay}ms`;
  }
});

// Botão para configurar intervalo de tempo
document.getElementById("btnConfigTime").addEventListener("click", () => {
  const interval = Number(document.getElementById("saveInterval").value);
  const unit = document.getElementById("timeUnit").value;

  if (isNaN(interval) || interval < 1) {
    showMessage("Por favor, digite um intervalo válido (mínimo 1)", "error");
    return;
  }

  // Validar máximo baseado na unidade
  const maxValue = unit === "seconds" ? 3600 : 3600000;
  if (interval > maxValue) {
    showMessage(`Intervalo máximo para ${unit} é ${maxValue}`, "error");
    return;
  }

  // Converter para milissegundos
  recordingInterval = interval * timeUnitMultiplier;
  document.getElementById("currentInterval").textContent = interval;

  const unitDisplay = unit === "seconds" ? "s" : "ms";
  showMessage(`Intervalo configurado para ${interval}${unitDisplay}`, "success");
});

// Botão para iniciar gravação
document.getElementById("btnStartRecord").addEventListener("click", () => {
  if (isRecording) {
    showMessage("Gravação já está em andamento!", "info");
    return;
  }

  isRecording = true;
  document.getElementById("btnStartRecord").disabled = true;
  document.getElementById("btnStopRecord").disabled = false;

  showMessage("Gravação iniciada!", "success");

  // Simula gravação periodicamente
  recordingTimer = setInterval(() => {
    const now = new Date().toLocaleString("pt-BR");
    document.getElementById("infoLastSave").textContent = now;
    document.getElementById("infoRecords").textContent = parseInt(document.getElementById("infoRecords").textContent) + 1;
  }, recordingInterval);
});

// Botão para parar gravação
document.getElementById("btnStopRecord").addEventListener("click", () => {
  if (!isRecording) {
    showMessage("Gravação não está em andamento!", "info");
    return;
  }

  isRecording = false;
  clearInterval(recordingTimer);
  document.getElementById("btnStartRecord").disabled = false;
  document.getElementById("btnStopRecord").disabled = true;

  showMessage("Gravação parada!", "success");
});

// Botão para limpar banco de dados
document.getElementById("btnClearDatabase").addEventListener("click", () => {
  const confirm = window.confirm("Tem certeza que deseja limpar o banco de dados? Esta ação não pode ser desfeita.");

  if (confirm) {
    // Reseta as informações
    document.getElementById("infoRecords").textContent = "0";
    document.getElementById("infoLastSave").textContent = "Nunca";
    document.getElementById("infoFileSize").textContent = "0 KB";

    showMessage("Banco de dados limpo com sucesso!", "success");
  }
});

// Função para mostrar mensagens
function showMessage(text, type) {
  const messageContainer = document.getElementById("gravacaoMessage");
  messageContainer.textContent = text;
  messageContainer.className = `message-container show ${type}`;

  // Remove a mensagem após 5 segundos
  setTimeout(() => {
    messageContainer.classList.remove("show");
  }, 5000);
}

