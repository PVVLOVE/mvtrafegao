setActiveNav();

window.addEventListener("storage", (e) => {
  if (e.key === DB_KEY) renderHome();
});
window.addEventListener("db_updated", () => renderHome());

initSyncData().finally(renderHome);

async function saveCloudData() {
  const btn = document.getElementById("btn-home-save-cloud");
  if (!btn) return;
  btn.disabled = true;
  btn.textContent = "Salvando...";
  try {
    await syncToCloud({ silent: true });
    toast("Dados salvos online para todos os acessos", "success");
    renderHome();
  } catch (error) {
    toast(error.message || "Falha ao salvar online", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Salvar tudo online";
  }
}

async function loadCloudData() {
  const btn = document.getElementById("btn-home-load-cloud");
  if (!btn) return;
  btn.disabled = true;
  btn.textContent = "Carregando...";
  try {
    await syncFromCloud();
    toast("Dados online carregados", "success");
    renderHome();
  } catch (error) {
    toast(error.message || "Falha ao carregar online", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Carregar dados online";
  }
}

function renderHome() {
  const today = getTodayStr();
  const sales = getSalesForDate(today);
  const total = sales.reduce((s, v) => s + v.total, 0);
  const products = getProducts();
  const lowStock = getLowStock(5);
  const movements = getMovementsForDate(today);

let recentHtml = "";
if (sales.length > 0) {
  recentHtml = `
    <h2 class="section-title">Últimas vendas de hoje</h2>
    ${sales
      .slice(0, 3)
      .map(
        (s) => `
      <div class="card" style="padding:12px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div>
            <div style="font-weight:600;color:var(--brand);font-size:18px">${formatMoney(s.total)}</div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:4px">
              ${s.items.map((i) => `${i.quantity}x ${escapeHtml(i.name)}`).join(", ")}
            </div>
          </div>
          <span style="font-size:11px;color:var(--text-muted)">${formatTime(s.createdAt)}</span>
        </div>
      </div>`
      )
      .join("")}
  `;
}

let lowHtml = "";
if (lowStock.length > 0) {
  lowHtml = `
    <h2 class="section-title">⚠️ Atenção ao estoque</h2>
    ${lowStock
      .slice(0, 5)
      .map(
        (p) => `
      <a href="produto.html?id=${p.id}" class="product-row">
        ${productImageHtml(p.image, p.name, "sm")}
        <div class="product-row__info">
          <div class="product-row__name">${escapeHtml(p.name)}</div>
          <div class="product-row__price">${formatMoney(p.price)}</div>
        </div>
        ${stockBadge(p.stock)}
      </a>`
      )
      .join("")}
  `;
}

document.getElementById("app").innerHTML = `
  <p class="hint" style="margin-bottom:8px">Vendas de hoje</p>
  <div class="card card--hero">
    <div class="hero-value">${formatMoney(total)}</div>
    <p class="hint">${sales.length} ${sales.length === 1 ? "venda registrada" : "vendas registradas"}</p>
  </div>

  <div class="quick-grid">
    <a href="vender.html" class="quick-card">
      <div class="quick-card__icon quick-card__icon--gold">🛒</div>
      <div class="quick-card__title">Vender</div>
      <div class="quick-card__sub">Registrar venda manual</div>
    </a>
    <a href="produtos.html" class="quick-card" id="btn-cadastrar">
      <div class="quick-card__icon quick-card__icon--brand">➕</div>
      <div class="quick-card__title">Cadastrar</div>
      <div class="quick-card__sub">Novo produto com foto</div>
    </a>
  </div>

  <div class="card sync-card">
    <div>
      <div class="sync-card__title">Dados universais</div>
      <p class="hint">Salve produtos, vendas, estoque e resumo no Netlify para acessar de qualquer lugar.</p>
    </div>
    <div class="sync-card__actions">
      <button type="button" class="btn btn--primary" id="btn-home-save-cloud">Salvar tudo online</button>
      <button type="button" class="btn btn--secondary" id="btn-home-load-cloud">Carregar dados online</button>
    </div>
  </div>

  <div class="stat-grid">
    <div class="card stat-box">
      <div class="stat-box__num">${products.length}</div>
      <div class="stat-box__lbl">Produtos cadastrados</div>
    </div>
    <div class="card stat-box">
      <div class="stat-box__num" style="color:var(--warn)">${lowStock.length}</div>
      <div class="stat-box__lbl">Estoque baixo (≤5)</div>
    </div>
  </div>

  ${lowHtml}

  <h2 class="section-title">📌 Movimentações de estoque hoje</h2>
  ${movements.length === 0 ? '<div class="card" style="text-align:center;color:var(--text-muted);padding:20px">Nenhuma movimentação registrada hoje</div>' : movements.slice(0,5).map((m) => {
    const p = getProduct(m.productId);
    const icon = m.type === "entrada" ? "↓" : m.type === "avaria" ? "⚠️" : "↑";
    const color = m.type === "entrada" ? "var(--ok)" : m.type === "avaria" ? "#f59e0b" : "#f87171";
    return `
      <div class="card" style="display:flex;align-items:center;gap:12px;padding:12px;margin-bottom:8px">
        <span style="color:${color};font-size:18px">${icon}</span>
        <div style="flex:1;min-width:0">
          <div style="font-weight:600">${escapeHtml(p?.name || m.note || "Registro")}</div>
          <div class="hint">${m.type === "saida" ? "Saída" : m.type === "entrada" ? "Entrada" : m.type === "avaria" ? "Avaria" : "Ajuste"} — ${m.quantity} un. · ${formatMoney(m.totalValue ?? calcLineValue(m.unitPrice ?? p?.price ?? 0, m.quantity))}${m.note ? " · " + escapeHtml(m.note) : ""}</div>
        </div>
        <span class="hint" style="font-size:10px">${formatDateTime(m.createdAt)}</span>
      </div>`;
  }).join("")}

  <h2 class="section-title">Acesso rápido</h2>
  <a href="produtos.html" class="btn btn--secondary" style="margin-bottom:8px;text-decoration:none">📦 Gerenciar produtos e estoque</a>
  <a href="resumo.html" class="btn btn--secondary" style="text-decoration:none">📋 Resumo do dia — prestação de contas</a>

  ${recentHtml}
`;

  document.getElementById("btn-cadastrar")?.addEventListener("click", () => {
    sessionStorage.setItem("abrirCadastro", "1");
  });
  document.getElementById("btn-home-save-cloud")?.addEventListener("click", saveCloudData);
  document.getElementById("btn-home-load-cloud")?.addEventListener("click", loadCloudData);
}
