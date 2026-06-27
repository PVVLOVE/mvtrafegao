setActiveNav();

const params = new URLSearchParams(location.search);
const id = params.get("id");
const app = document.getElementById("app");

if (!id) {
  location.href = "produtos.html";
} else {
  initSyncData().finally(() => {
    render();
    if (params.get("vender") === "1") {
    const p = getProduct(id);
    if (p && getProductStock(p) > 0) {
      setTimeout(() => showStockForm("venda", p), 150);
    } else if (p) {
      toast("Sem estoque para vender", "error");
    }
    }
  });
}

function stockSummaryCard(p) {
  const stock = getProductStock(p);
  const valorEstoque = calcStockValue(p.price, stock);
  return `
    <div class="card stock-summary">
      <p class="stock-summary__label">Resumo do estoque</p>
      <div class="stock-summary__grid">
        <div class="stock-summary__item">
          <span class="stock-summary__key">Preço (cada)</span>
          <span class="stock-summary__val">${formatMoney(p.price)}</span>
        </div>
        <div class="stock-summary__item">
          <span class="stock-summary__key">Quantidade</span>
          <span class="stock-summary__val">${stock} un.</span>
        </div>
        <div class="stock-summary__item stock-summary__item--full">
          <span class="stock-summary__key">Valor total em estoque</span>
          <span class="stock-summary__val stock-summary__val--big">${formatMoney(valorEstoque)}</span>
        </div>
      </div>
      <p class="hint stock-summary__formula">${stock} × ${formatMoney(p.price)} = ${formatMoney(valorEstoque)}</p>
      ${p.type === "combo" ? `<p class="hint">Disponível baseado nos componentes do combo.</p>` : ""}
    </div>`;
}

function render() {
  const p = getProduct(id);
  if (!p) {
    app.innerHTML = `<div class="empty"><p>Produto não encontrado.</p><a href="produtos.html" class="btn btn--secondary">Voltar</a></div>`;
    return;
  }

  const stock = getProductStock(p);
  const movements = load()
    .movements.filter((m) => m.productId === id)
    .slice(0, 15);

  const typeLabels = { entrada: "Entrada", saida: "Saída", ajuste: "Ajuste", avaria: "Avaria" };

  app.innerHTML = `
    <div class="card detail-hero">
      ${productImageHtml(p.image, p.name, "lg")}
      <h2 style="font-size:20px;font-weight:700">${escapeHtml(p.name)} ${p.type === "combo" ? `<span class="badge badge--gold">Combo</span>` : ""}</h2>
      ${p.category ? `<p class="hint">${escapeHtml(p.category)}</p>` : ""}
      <div class="detail-hero__price">${formatMoney(p.price)} <span class="hint" style="font-size:14px;font-weight:400">/ un.</span></div>
      ${stockBadge(stock)}
      <button type="button" class="detail-link" id="btn-editar">✏️ Editar nome, preço ou foto</button>
    </div>

    ${stockSummaryCard(p)}

    ${p.type === "combo" ? `
      <div class="card" style="margin-top:12px">
        <p class="stock-summary__label">Itens do combo</p>
        ${p.comboItems.map((item) => {
          const component = getProduct(item.productId);
          return `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.08)">
            <span>${escapeHtml(component?.name || "Produto removido")}</span>
            <span class="hint">${item.quantity} un.</span>
          </div>`;
        }).join("")}
      </div>
    ` : ""}

    <h2 class="section-title">Vender e estoque</h2>
    <p class="hint" style="margin:-6px 0 12px">
      <strong>Diminuir estoque = venda.</strong> O valor entra no resumo do dia automaticamente.
    </p>
    <div id="stock-btns" class="btn-grid-3">
      <button type="button" class="btn btn--gold" data-type="venda">🛒 Vender</button>
      <button type="button" class="btn btn--secondary" data-type="entrada">➕ Repor</button>
      <button type="button" class="btn btn--ghost" data-type="ajuste">🔄 Ajustar</button>
      ${p.type === "product" ? `<button type="button" class="btn btn--danger" data-type="avaria">⚠️ Avaria</button>` : ""}
    </div>
    <div id="stock-form-wrap"></div>

    <h2 class="section-title">Histórico recente</h2>
    <div class="card">
      ${
        movements.length
          ? movements
              .map((m) => {
                const unit = m.unitPrice ?? p.price;
                const val = m.totalValue ?? calcLineValue(unit, m.quantity);
                const antes = m.stockBefore != null ? `${m.stockBefore} un.` : "—";
                const depois = m.stockAfter != null ? `${m.stockAfter} un.` : "—";
                const sinal =
                  m.type === "entrada" ? "+" : m.type === "saida" ? "−" : "±";
                return `
          <div class="history-item">
            <div>
              <strong>${typeLabels[m.type] || m.type}</strong>
              <span class="history-item__qty">${sinal}${m.quantity} un.</span>
              <div class="history-item__calc">${m.quantity} × ${formatMoney(unit)} = <strong>${formatMoney(val)}</strong></div>
              <div class="history-item__stock">${antes} → ${depois}</div>
              ${m.note ? `<span class="hint">${escapeHtml(m.note)}</span>` : ""}
            </div>
            <span class="hint">${formatDateTime(m.createdAt)}</span>
          </div>`;
              })
              .join("")
          : '<p class="hint" style="text-align:center;padding:12px">Nenhuma movimentação ainda</p>'
      }
    </div>

    <button type="button" class="btn btn--ghost" id="btn-excluir" style="margin-top:24px;color:#f87171;border-color:rgba(239,68,68,0.3)">
      🗑️ Excluir produto
    </button>
    <div id="confirm-delete" hidden></div>
  `;

  document.getElementById("btn-editar").addEventListener("click", () => {
    sessionStorage.setItem("editarProduto", JSON.stringify(p));
    location.href = "produtos.html";
  });

  document.querySelectorAll("#stock-btns button").forEach((btn) => {
    btn.addEventListener("click", () => showStockForm(btn.dataset.type, getProduct(id)));
  });

  document.getElementById("btn-excluir").addEventListener("click", () => {
    const wrap = document.getElementById("confirm-delete");
    wrap.hidden = false;
    wrap.innerHTML = `
      <div class="card" style="border-color:rgba(239,68,68,0.4);margin-top:12px">
        <p style="font-size:14px;color:#fca5a5;margin-bottom:12px">Excluir <strong>${escapeHtml(p.name)}</strong>? Não dá para desfazer.</p>
        <div class="btn-row">
          <button type="button" class="btn btn--ghost" id="cancel-del">Cancelar</button>
          <button type="button" class="btn btn--danger" id="confirm-del">Excluir</button>
        </div>
      </div>`;
    document.getElementById("cancel-del").onclick = () => (wrap.hidden = true);
    document.getElementById("confirm-del").onclick = () => {
      deleteProduct(id);
      toast("Produto excluído", "success");
      location.href = "produtos.html";
    };
  });
}

function buildStockPreview(type, product, qtyInput) {
  const price = product.price;
  const stockNow = getProductStock(product);
  const qty =
    type === "ajuste" ? parseQty(qtyInput) : Math.max(0, parseQty(qtyInput) || 0);

  const valorAtual = calcStockValue(price, stockNow);

  if (type === "ajuste") {
    const valorDepois = calcStockValue(price, qty);
    const diffUn = qty - stockNow;
    const diffVal = valorDepois - valorAtual;
    return `
      <div class="stock-calc ${diffUn < 0 ? "stock-calc--warn" : "stock-calc--info"}">
        <div class="stock-calc__row"><span>Estoque agora</span><span>${stockNow} un. · ${formatMoney(valorAtual)}</span></div>
        <div class="stock-calc__row"><span>Novo estoque</span><span><strong>${qty} un. · ${formatMoney(valorDepois)}</strong></span></div>
        <div class="stock-calc__row stock-calc__row--highlight">
          <span>Diferença</span>
          <span>${diffUn >= 0 ? "+" : ""}${diffUn} un. · ${diffVal >= 0 ? "+" : ""}${formatMoney(diffVal)}</span>
        </div>
      </div>`;
  }

  if (qty <= 0) {
    return `<div class="stock-calc stock-calc--muted"><p class="hint">Informe a quantidade para ver o cálculo</p></div>`;
  }

  const valorMov = calcLineValue(price, qty);

  if (type === "venda") {
    if (qty > stockNow) {
      return `
        <div class="stock-calc stock-calc--error">
          <p>⚠️ Só há <strong>${stockNow} un.</strong> disponíveis (valor: ${formatMoney(valorAtual)})</p>
          <p class="hint">Você tentou vender ${qty} un. = ${formatMoney(valorMov)}</p>
        </div>`;
    }
    const stockDepois = stockNow - qty;
    const valorDepois = calcStockValue(price, stockDepois);
    return `
      <div class="stock-calc stock-calc--warn">
        <p class="stock-calc__title">🛒 Venda — valor a registrar hoje</p>
        <p class="stock-calc__big">${qty} × ${formatMoney(price)} = <strong>${formatMoney(valorMov)}</strong></p>
        <div class="stock-calc__divider"></div>
        <div class="stock-calc__row"><span>Antes</span><span>${stockNow} un. · ${formatMoney(valorAtual)}</span></div>
        <div class="stock-calc__row"><span>Depois</span><span><strong>${stockDepois} un. · ${formatMoney(valorDepois)}</strong></span></div>
        <p class="hint" style="margin-top:8px;color:var(--gold)">✓ Conta como <strong>venda</strong> no resumo do dia (${formatMoney(valorMov)}).</p>
      </div>`;
  }
  if (type === "avaria") {
    if (qty > stockNow) {
      return `
        <div class="stock-calc stock-calc--error">
          <p>⚠️ Só há <strong>${stockNow} un.</strong> disponíveis para avaria.</p>
        </div>`;
    }
    const stockDepois = stockNow - qty;
    const valorDepois = calcStockValue(price, stockDepois);
    return `
      <div class="stock-calc stock-calc--warn">
        <p class="stock-calc__title">⚠️ Avaria — reduz estoque sem venda</p>
        <p class="stock-calc__big">${qty} × ${formatMoney(price)} = <strong>${formatMoney(valorMov)}</strong></p>
        <div class="stock-calc__divider"></div>
        <div class="stock-calc__row"><span>Antes</span><span>${stockNow} un. · ${formatMoney(valorAtual)}</span></div>
        <div class="stock-calc__row"><span>Depois</span><span><strong>${stockDepois} un. · ${formatMoney(valorDepois)}</strong></span></div>
        <p class="hint" style="margin-top:8px;color:var(--warn)">Avaria não entra como venda no resumo do dia.</p>
      </div>`;
  }

  // entrada
  const stockDepois = stockNow + qty;
  const valorDepois = calcStockValue(price, stockDepois);
  return `
    <div class="stock-calc stock-calc--info">
      <p class="stock-calc__title">➕ Valor que entra no estoque</p>
      <p class="stock-calc__big">${qty} × ${formatMoney(price)} = <strong>${formatMoney(valorMov)}</strong></p>
      <div class="stock-calc__divider"></div>
      <div class="stock-calc__row"><span>Antes</span><span>${stockNow} un. · ${formatMoney(valorAtual)}</span></div>
      <div class="stock-calc__row"><span>Depois</span><span><strong>${stockDepois} un. · ${formatMoney(valorDepois)}</strong></span></div>
    </div>`;
}

function showStockForm(type, product) {
  const labels = {
    venda: "Registrar venda (diminui estoque)",
    entrada: "Repor estoque",
    ajuste: "Corrigir quantidade exata",
    avaria: "Registrar avaria",
  };
  const wrap = document.getElementById("stock-form-wrap");
  const maxVenda = getProductStock(product);

  const quickBtns =
    type === "venda" && maxVenda > 0
      ? `
    <div class="quick-qty">
      <span class="hint">Atalhos:</span>
      <button type="button" class="quick-qty__btn" data-q="1">1</button>
      <button type="button" class="quick-qty__btn" data-q="5">5</button>
      <button type="button" class="quick-qty__btn" data-q="10">10</button>
      <button type="button" class="quick-qty__btn quick-qty__btn--all" data-q="${maxVenda}">${product.type === "combo" ? "Vender combo" : "Vender tudo"} (${maxVenda})</button>
    </div>`
      : type === "entrada"
        ? `
    <div class="quick-qty">
      <span class="hint">Atalhos:</span>
      <button type="button" class="quick-qty__btn" data-q="1">1</button>
      <button type="button" class="quick-qty__btn" data-q="6">6</button>
      <button type="button" class="quick-qty__btn" data-q="12">12</button>
      <button type="button" class="quick-qty__btn" data-q="24">24</button>
    </div>`
        : "";

  wrap.innerHTML = `
    <div class="stock-panel">
      <div class="stock-panel__title">${labels[type]}</div>
      <p class="hint" style="margin-bottom:12px">Preço unitário: <strong>${formatMoney(product.price)}</strong> · Em estoque: <strong>${getProductStock(product)} un.</strong> (${formatMoney(calcStockValue(product.price, getProductStock(product)))})</p>
      <div class="field">
        <label class="label">${type === "ajuste" ? "Nova quantidade total em estoque" : "Quantidade"}</label>
        <input type="number" class="input" id="stock-qty" min="${type === "ajuste" ? 0 : 1}" ${type === "venda" ? `max="${maxVenda}"` : ""} value="${type === "ajuste" ? product.stock : 1}" inputmode="numeric">
      </div>
      ${quickBtns}
      <div id="stock-preview">${buildStockPreview(type, product, type === "ajuste" ? product.stock : 1)}</div>
      <div class="field">
        <label class="label">Observação (opcional)</label>
        <input class="input" id="stock-note" placeholder="${type === "venda" ? "Ex: cliente, pix, dinheiro..." : "Ex: reposição do fornecedor"}">
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn--ghost" id="stock-cancel">Cancelar</button>
        <button type="button" class="btn ${type === "venda" ? "btn--gold" : "btn--primary"}" id="stock-ok" ${type === "venda" && maxVenda === 0 ? "disabled" : ""}>
          ${type === "venda" ? "Confirmar venda" : type === "entrada" ? "Confirmar reposição" : "Confirmar ajuste"}
        </button>
      </div>
    </div>`;

  const qtyEl = document.getElementById("stock-qty");
  const previewEl = document.getElementById("stock-preview");
  const okBtn = document.getElementById("stock-ok");

  function refreshPreview() {
    const p = getProduct(product.id);
    if (!p) return;
    previewEl.innerHTML = buildStockPreview(type, p, qtyEl.value);
    if (type === "venda" || type === "avaria") {
      const q = parseQty(qtyEl.value);
      okBtn.disabled = q <= 0 || q > getProductStock(p);
    }
  }

  qtyEl.addEventListener("input", refreshPreview);

  wrap.querySelectorAll(".quick-qty__btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      qtyEl.value = btn.dataset.q;
      refreshPreview();
    });
  });

  document.getElementById("stock-cancel").onclick = () => (wrap.innerHTML = "");
  document.getElementById("stock-ok").onclick = () => {
    const p = getProduct(product.id);
    const qty = qtyEl.value;
    const note = document.getElementById("stock-note").value;

    if (type === "venda") {
      const res = saleFromProduct(p.id, qty, note);
      if (!res.ok) {
        toast(res.error, "error");
        return;
      }
      toast(
        `Venda registrada! ${res.movedQty} un. = ${formatMoney(res.total)}. Restam ${res.stock} un.`,
        "success"
      );
      wrap.innerHTML = "";
      render();
      return;
    }

    const res = changeStock(p.id, type, qty, note);
    if (!res.ok) {
      toast(res.error, "error");
      return;
    }
    const msg =
      type === "entrada"
        ? `Reposição: +${res.movedQty} un. (${formatMoney(res.movedValue)}). Total: ${res.stock} un.`
        : type === "avaria"
          ? `Avaria registrada: ${res.movedQty} un. (${formatMoney(res.movedValue)}). Restam ${res.stock} un.`
          : "Estoque ajustado!";
    toast(msg, "success");
    wrap.innerHTML = "";
    render();
  };
}
