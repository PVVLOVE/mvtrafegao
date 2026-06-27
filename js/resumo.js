setActiveNav();

const dataInput = document.getElementById("data-resumo");
const conteudo = document.getElementById("conteudo");

dataInput.value = getTodayStr();
dataInput.max = getTodayStr();

dataInput.addEventListener("change", render);
document.getElementById("btn-imprimir").addEventListener("click", () => window.print());
document.getElementById("btn-save-cloud").addEventListener("click", saveCloudData);
document.getElementById("btn-load-cloud").addEventListener("click", loadCloudData);
document.getElementById("btn-export-db").addEventListener("click", downloadDb);
document.getElementById("btn-import-db").addEventListener("click", () => document.getElementById("import-db-file").click());
document.getElementById("btn-clear-resumo").addEventListener("click", clearResumo);
document.getElementById("import-db-file").addEventListener("change", handleImportFile);
window.addEventListener("storage", (e) => {
  if (e.key === DB_KEY) render();
});
window.addEventListener("db_updated", () => render());

initSyncData().finally(render);

async function saveCloudData() {
  const btn = document.getElementById("btn-save-cloud");
  btn.disabled = true;
  btn.textContent = "Salvando...";
  try {
    await syncToCloud();
    toast("Dados salvos online para todos os acessos", "success");
    render();
  } catch (error) {
    toast(error.message || "Falha ao salvar online", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "☁️ Salvar online";
  }
}

async function loadCloudData() {
  const btn = document.getElementById("btn-load-cloud");
  btn.disabled = true;
  btn.textContent = "Carregando...";
  try {
    await syncFromCloud();
    toast("Dados online carregados", "success");
    render();
  } catch (error) {
    toast(error.message || "Falha ao carregar online", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "🔄 Carregar online";
  }
}

function render() {
  const date = dataInput.value;
  const sales = getSalesForDate(date);
  const movements = getMovementsForDate(date);
  const products = getProducts();
  const lowStock = products.filter((p) => getProductStock(p) <= 5);
  const total = sales.reduce((s, v) => s + v.total, 0);
  const itemsSold = sales.reduce(
    (s, v) => s + v.items.reduce((a, i) => a + i.quantity, 0),
    0
  );
  const avarias = movements.filter((m) => m.type === "avaria");
  const avariasCount = avarias.reduce((s, m) => s + m.quantity, 0);

  const typeLabels = { entrada: "Entrada", saida: "Saída", ajuste: "Ajuste", avaria: "Avaria" };

  const salesHtml =
    sales.length === 0
      ? '<div class="card" style="text-align:center;color:var(--text-muted);padding:24px">Nenhuma venda neste dia</div>'
      : sales
          .map(
            (s) => `
        <div class="card" style="margin-bottom:8px">
          <div style="display:flex;justify-content:space-between;margin-bottom:8px">
            <span style="font-size:18px;font-weight:700;color:var(--brand)">${formatMoney(s.total)}</span>
            <span class="hint">${formatDateTime(s.createdAt)}</span>
          </div>
          <ul style="list-style:none;font-size:13px;color:var(--text-muted)">
            ${s.items
              .map(
                (i) =>
                  `<li style="padding:4px 0">${i.quantity}x ${escapeHtml(i.name)} — ${formatMoney(i.subtotal)}</li>`
              )
              .join("")}
          </ul>
          ${s.note ? `<p class="hint" style="margin-top:8px;font-style:italic">Obs: ${escapeHtml(s.note)}</p>` : ""}
        </div>`
          )
          .join("");

  const logsHtml =
    movements.length === 0
      ? '<div class="card" style="text-align:center;color:var(--text-muted);padding:20px">Nenhum log de movimentação hoje</div>'
      : movements
          .slice(0, 6)
          .map((m) => {
            const p = getProduct(m.productId);
            const icon = m.type === "entrada" ? "↓" : m.type === "avaria" ? "⚠️" : "↑";
            const color = m.type === "entrada" ? "var(--ok)" : m.type === "avaria" ? "#f59e0b" : "#f87171";
            return `
          <div class="card" style="display:flex;align-items:center;gap:12px;padding:12px;margin-bottom:8px">
            <span style="color:${color};font-size:18px">${icon}</span>
            <div style="flex:1;min-width:0">
              <div style="font-weight:600">${escapeHtml(p?.name || m.note || "Registro")}</div>
              <div class="hint">${typeLabels[m.type]} — ${m.quantity} un. · ${formatMoney(m.totalValue ?? calcLineValue(m.unitPrice ?? p?.price ?? 0, m.quantity))}${m.note ? " · " + escapeHtml(m.note) : ""}</div>
            </div>
            <span class="hint" style="font-size:10px">${formatDateTime(m.createdAt)}</span>
          </div>`;
          })
          .join("");

  const lowHtml =
    lowStock.length === 0
      ? ""
      : `
    <h2 class="section-title" style="color:var(--warn)">Produtos com estoque baixo</h2>
    ${lowStock
      .map(
        (p) => `
      <div class="card" style="display:flex;justify-content:space-between;align-items:center;padding:12px;margin-bottom:8px">
        <span>${escapeHtml(p.name)}</span>
        ${stockBadge(p.stock)}
      </div>`
      )
      .join("")}`;

  conteudo.innerHTML = `
    <p class="print-only hint" style="text-align:center;margin-bottom:16px">Data: ${date}</p>

    <div class="card card--hero" style="margin-bottom:12px">
      <p class="hint">Total vendido no dia</p>
      <div class="hero-value">${formatMoney(total)}</div>
    </div>

    <div class="stat-grid" style="margin-bottom:16px">
      <div class="card stat-box">
        <div class="stat-box__num">${sales.length}</div>
        <div class="stat-box__lbl">Vendas</div>
      </div>
      <div class="card stat-box">
        <div class="stat-box__num">${itemsSold}</div>
        <div class="stat-box__lbl">Itens vendidos</div>
      </div>
      <div class="card stat-box">
        <div class="stat-box__num">${avariasCount}</div>
        <div class="stat-box__lbl">Avarias</div>
      </div>
    </div>

    <h2 class="section-title">💰 Vendas do dia</h2>
    ${salesHtml}

    <h2 class="section-title">� Logs de ações</h2>
    ${logsHtml}

    ${lowHtml}

    <div class="card card--gold" style="margin-top:20px;text-align:center">
      <p class="hint">Total para prestação de contas</p>
      <div class="hero-value" style="color:var(--gold)">${formatMoney(total)}</div>
      <p class="hint" style="margin-top:8px">${sales.length} vendas · ${itemsSold} itens · ${products.length} produtos cadastrados</p>
    </div>
  `;
}

function downloadDb() {
  const data = load();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `trafegomv-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  toast("Backup exportado com sucesso", "success");
}

function clearResumo() {
  if (!confirm("Tem certeza que deseja limpar o resumo? Isso não apaga os produtos, somente as vendas e movimentações do dia selecionado.")) {
    return;
  }

  const date = dataInput.value;
  const data = load();
  data.sales = data.sales.filter((sale) => isoToLocalDateStr(sale.createdAt) !== date);
  data.movements = data.movements.filter((movement) => isoToLocalDateStr(movement.createdAt) !== date);
  save(data);
  toast("Resumo limpo com sucesso", "success");
  render();
}

function handleImportFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.products)) {
        throw new Error("Arquivo inválido");
      }
      const normalized = {
        products: Array.isArray(parsed.products) ? parsed.products : [],
        sales: Array.isArray(parsed.sales) ? parsed.sales : [],
        movements: Array.isArray(parsed.movements) ? parsed.movements : [],
      };
      save(normalized);
      toast("Dados importados com sucesso", "success");
      render();
    } catch (error) {
      toast(error.message || "Falha ao importar dados", "error");
    }
  };
  reader.onerror = () => {
    toast("Erro ao ler arquivo", "error");
  };
  reader.readAsText(file);
  event.target.value = "";
}
