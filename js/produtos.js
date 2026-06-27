setActiveNav();

const lista = document.getElementById("lista");
const modal = document.getElementById("modal");
const form = document.getElementById("form-produto");
let tempImage = null;
let editId = null;

const photoInput = document.getElementById("photo-input");
const photoPreview = document.getElementById("photo-preview");
const photoPlaceholder = document.getElementById("photo-placeholder");
const photoText = document.getElementById("photo-text");
const photoLabel = document.getElementById("photo-label");
const comboSection = document.getElementById("combo-section");
const comboProductSelect = document.getElementById("combo-product");
const comboQty = document.getElementById("combo-qty");
const btnAddComboItem = document.getElementById("btn-add-combo-item");
const comboItemsList = document.getElementById("combo-items-list");
const comboStockInfo = document.getElementById("combo-stock-info");
let comboItems = [];

document.getElementById("photo-label").addEventListener("click", () => photoInput.click());

function getAvailableComboProducts(excludeId) {
  return getProducts().filter((p) => p.id !== excludeId && p.type !== "combo");
}

function renderComboProductOptions(excludeId) {
  const options = getAvailableComboProducts(excludeId);
  comboProductSelect.innerHTML = options
    .map((p) => `<option value="${p.id}">${escapeHtml(p.name)} (${getProductStock(p)} un.)</option>`)
    .join("");
  if (!options.length) {
    comboProductSelect.innerHTML = `<option value="">Nenhum produto disponível</option>`;
  }
}

function buildComboItemRow(item) {
  const product = getProduct(item.productId);
  return `
    <div class="combo-item" data-product-id="${item.productId}" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.08);">
      <div>
        <div style="font-weight:600">${escapeHtml(product?.name || "Produto removido")}</div>
        <div class="hint" style="font-size:12px;">${item.quantity} un.</div>
      </div>
      <button type="button" class="btn btn--ghost" data-remove="${item.productId}">Remover</button>
    </div>`;
}

function renderComboItems() {
  comboItemsList.innerHTML = comboItems.length
    ? comboItems.map(buildComboItemRow).join("")
    : '<p class="hint" style="margin:8px 0 0">Sem itens no combo. Adicione produtos acima.</p>';
  comboItemsList.querySelectorAll("button[data-remove]").forEach((btn) => {
    btn.addEventListener("click", () => removeComboItem(btn.dataset.remove));
  });
  updateComboStockInfo();
}

function updateComboStockInfo() {
  if (!comboItems.length) {
    comboStockInfo.hidden = true;
    return;
  }
  const stockValues = comboItems.map((item) => {
    const product = getProduct(item.productId);
    const qty = parseInt(item.quantity, 10) || 0;
    return product && qty > 0 ? Math.floor(product.stock / qty) : 0;
  });
  const available = stockValues.length ? Math.min(...stockValues) : 0;
  comboStockInfo.hidden = false;
  comboStockInfo.innerHTML = `
    <p class="stock-calc__title">📦 Estoque do combo</p>
    <p class="stock-calc__big">Disponível: <strong>${available}</strong> unidades</p>
    <p class="hint">Este é o máximo de combos que podem ser montados com os produtos selecionados.</p>`;
}

function setComboMode(enabled) {
  comboSection.hidden = !enabled;
  document.getElementById("field-estoque").style.display = enabled ? "none" : "block";
  updateCadastroCalc();
}

function addComboItem() {
  const productId = comboProductSelect.value;
  const quantity = parseInt(comboQty.value, 10) || 1;
  if (!productId) {
    toast("Selecione um produto para o combo", "error");
    return;
  }
  if (quantity <= 0) {
    toast("Quantidade do combo deve ser maior que zero", "error");
    return;
  }
  const existing = comboItems.find((item) => item.productId === productId);
  if (existing) {
    existing.quantity += quantity;
  } else {
    comboItems.push({ productId, quantity });
  }
  renderComboItems();
}

function removeComboItem(productId) {
  comboItems = comboItems.filter((item) => item.productId !== productId);
  renderComboItems();
}

photoInput.addEventListener("change", async () => {
  const file = photoInput.files[0];
  if (!file) return;
  try {
    tempImage = await readImageFile(file);
    photoPreview.src = tempImage;
    photoPreview.hidden = false;
    photoPlaceholder.hidden = true;
    photoText.textContent = "Trocar foto";
  } catch (e) {
    toast(e.message, "error");
  }
});

function openModal(product) {
  editId = product?.id || null;
  tempImage = product?.image || null;
  const isCombo = product?.type === "combo";
  document.getElementById("modal-titulo").textContent = editId ? "Editar produto" : "Novo produto";
  document.getElementById("btn-salvar").textContent = editId ? "Salvar alterações" : "Cadastrar produto";
  document.getElementById("field-estoque").style.display = isCombo ? "none" : "block";
  document.getElementById("produto-id").value = editId || "";
  document.getElementById("nome").value = product?.name || "";
  document.getElementById("categoria").value = product?.category || "";
  document.getElementById("preco").value = product?.price ?? "";
  document.getElementById("estoque").value = product?.stock ?? 0;
  document.getElementById("is-combo").checked = isCombo;
  comboItems = isCombo ? Array.isArray(product.comboItems) ? product.comboItems.map((item) => ({ ...item })) : [] : [];
  renderComboProductOptions(editId);
  renderComboItems();
  setComboMode(isCombo);
  if (tempImage) {
    photoPreview.src = tempImage;
    photoPreview.hidden = false;
    photoPlaceholder.hidden = true;
    photoText.textContent = "Trocar foto";
  } else {
    photoPreview.hidden = true;
    photoPlaceholder.hidden = false;
    photoText.textContent = "Adicionar foto";
  }
  modal.classList.add("modal-overlay--open");
  updateCadastroCalc();
}

function updateCadastroCalc() {
  const box = document.getElementById("calc-cadastro");
  if (!box || editId) {
    if (box) box.hidden = true;
    return;
  }
  const price = parsePrice(document.getElementById("preco").value);
  const stock = parseQty(document.getElementById("estoque").value);
  const total = calcStockValue(price, stock);
  if (stock <= 0 && price <= 0) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  box.innerHTML = `
    <p class="stock-calc__title">💰 Valor do estoque cadastrado</p>
    <p class="stock-calc__big">${stock} un. × ${formatMoney(price)} = <strong>${formatMoney(total)}</strong></p>
    <p class="hint">Esse é o valor total das unidades que você está colocando no estoque.</p>
  `;
}

function closeModal() {
  modal.classList.remove("modal-overlay--open");
  form.reset();
  editId = null;
  tempImage = null;
  photoPreview.hidden = true;
  photoPlaceholder.hidden = false;
}

document.getElementById("preco")?.addEventListener("input", updateCadastroCalc);
document.getElementById("estoque")?.addEventListener("input", updateCadastroCalc);
document.getElementById("is-combo")?.addEventListener("change", (e) => {
  setComboMode(e.target.checked);
  renderComboProductOptions(editId);
});
btnAddComboItem?.addEventListener("click", addComboItem);

document.getElementById("btn-novo").addEventListener("click", () => openModal());
document.getElementById("btn-save-cloud").addEventListener("click", saveCloudData);
document.getElementById("btn-load-cloud").addEventListener("click", loadCloudData);
document.getElementById("btn-apagar-todos").addEventListener("click", () => {
  const products = getProducts();
  if (!products.length) {
    toast("Não há produtos para apagar", "info");
    return;
  }
  if (!confirm("Tem certeza de que deseja apagar todos os produtos cadastrados? Essa ação não pode ser desfeita.")) {
    return;
  }
  deleteAllProducts();
  toast("Todos os produtos foram apagados", "success");
  render();
});

document.getElementById("modal-fechar").addEventListener("click", closeModal);
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});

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

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("nome").value;
  const price = document.getElementById("preco").value;
  const category = document.getElementById("categoria").value;
  const stock = document.getElementById("estoque").value;
  const isCombo = document.getElementById("is-combo").checked;
  const comboData = isCombo ? comboItems : [];

  if (isCombo && comboData.length === 0) {
    toast("Adicione pelo menos um produto ao combo", "error");
    return;
  }

  if (editId) {
    const existing = getProduct(editId);
    const newStock = isCombo ? 0 : parseInt(stock, 10) || 0;
    if (existing && existing.stock !== newStock && !isCombo) {
      changeStock(editId, "ajuste", newStock, "Ajuste de estoque por edição");
    }
    updateProduct(editId, {
      name,
      price: parseFloat(price),
      category,
      image: tempImage,
      type: isCombo ? "combo" : "product",
      comboItems: comboData,
      stock: newStock,
    });
    toast("Produto atualizado!", "success");
    closeModal();
    render();
    return;
  }

  createProduct({
    name,
    price,
    stock,
    category,
    image: tempImage,
    type: isCombo ? "combo" : "product",
    comboItems: comboData,
  });
  toast("Produto cadastrado!", "success");
  closeModal();
  render();
});

function render() {
  const q = document.getElementById("search").value.trim().toLowerCase();
  const low = new URLSearchParams(location.search).get("low") === "1";
  let items = getProducts();

  if (q) {
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.category && p.category.toLowerCase().includes(q))
    );
  }
  if (low) items = items.filter((p) => getProductStock(p) <= 5);

  document.getElementById("alert-low")?.remove();
  if (low && items.length) {
    lista.insertAdjacentHTML(
      "beforebegin",
      `<div class="alert alert--warn" id="alert-low">Mostrando produtos com estoque baixo (5 ou menos)</div>`
    );
  }

  if (!items.length) {
    lista.innerHTML = `
      <div class="empty">
        <div class="empty__icon">📦</div>
        <div class="empty__title">Nenhum produto</div>
        <p class="empty__text">Cadastre o primeiro produto com foto, preço e estoque.</p>
        <button type="button" class="btn btn--primary" id="empty-novo">Cadastrar produto</button>
      </div>`;
    document.getElementById("empty-novo")?.addEventListener("click", () => openModal());
    return;
  }

  lista.innerHTML = items
    .map(
      (p) => {
        const stock = getProductStock(p);
        return `
    <div class="product-row-wrap">
    <a href="produto.html?id=${p.id}" class="product-row">
      ${productImageHtml(p.image, p.name, "md")}
      <div class="product-row__info">
        <div class="product-row__name">${escapeHtml(p.name)}${p.type === "combo" ? ` <span class="badge badge--gold">Combo</span>` : ""}</div>
        ${p.category ? `<div class="product-row__meta">${escapeHtml(p.category)}</div>` : ""}
        <div class="product-row__price">${formatMoney(p.price)} / un.</div>
        <div class="product-row__meta" style="color:var(--brand);font-weight:500">${stock} un. · ${formatMoney(calcLineValue(p.price, stock))} disp.</div>
      </div>
      ${stockBadge(stock)}
    </a>
    <a href="produto.html?id=${p.id}&vender=1" class="btn-vender-rapido" title="Vender"${stock <= 0 ? ' style="opacity:0.35;pointer-events:none"' : ""}>🛒</a>
    </div>`;
      }
    )
    .join("");
}

document.getElementById("search").addEventListener("input", render);

if (sessionStorage.getItem("abrirCadastro")) {
  sessionStorage.removeItem("abrirCadastro");
  openModal();
}

const editRaw = sessionStorage.getItem("editarProduto");
if (editRaw) {
  sessionStorage.removeItem("editarProduto");
  try {
    openModal(JSON.parse(editRaw));
  } catch (_) {}
}

const abrirCombo = sessionStorage.getItem("abrirCadastroCombo");
if (abrirCombo) {
  sessionStorage.removeItem("abrirCadastroCombo");
  openModal();
  document.getElementById("is-combo").checked = true;
  setComboMode(true);
  renderComboProductOptions(editId);
  renderComboItems();
}

initSyncData().finally(render);
