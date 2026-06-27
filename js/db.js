/**
 * Banco de dados local (localStorage) com sincronização no Netlify Database.
 */
const DB_KEY = "trafegomv_data";
const SYNC_ENDPOINT = "/api/sync-data";
let cloudSaveTimer = null;
let cloudSaveInProgress = false;

function defaultData() {
  return {
    products: [],
    sales: [],
    movements: [],
    _meta: { updatedAt: null },
  };
}

function normalizeLocalData(raw) {
  if (!raw || typeof raw !== "object") return defaultData();
  return {
    products: Array.isArray(raw.products) ? raw.products : [],
    sales: Array.isArray(raw.sales) ? raw.sales : [],
    movements: Array.isArray(raw.movements) ? raw.movements : [],
    _meta: raw._meta && typeof raw._meta === "object" ? { updatedAt: raw._meta.updatedAt || null } : { updatedAt: null },
  };
}

function load() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return defaultData();
    return normalizeLocalData(JSON.parse(raw));
  } catch {
    return defaultData();
  }
}

function save(data, options = {}) {
  const normalized = normalizeLocalData(data);
  if (!options.keepMeta || !normalized._meta.updatedAt) {
    normalized._meta.updatedAt = new Date().toISOString();
  }
  localStorage.setItem(DB_KEY, JSON.stringify(normalized));
  if (!options.skipSync) scheduleCloudSave();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("db_updated"));
  }
}

function scheduleCloudSave() {
  if (typeof window === "undefined" || typeof fetch !== "function") return;
  clearTimeout(cloudSaveTimer);
  cloudSaveTimer = setTimeout(() => {
    syncToCloud({ silent: true }).catch(() => {});
  }, 700);
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    syncToCloud({ silent: true }).catch(() => {});
    syncFromCloud().catch(() => {});
  });
  window.addEventListener("focus", () => {
    syncFromCloud().catch(() => {});
  });
}

function hasAnyData(data) {
  return Boolean(data.products?.length || data.sales?.length || data.movements?.length);
}

function getUpdatedAt(data) {
  return data._meta?.updatedAt ? new Date(data._meta.updatedAt).getTime() : 0;
}

function normalizeCloudData(remote) {
  if (!remote || typeof remote !== "object") return defaultData();
  return {
    products: Array.isArray(remote.products) ? remote.products : [],
    sales: Array.isArray(remote.sales) ? remote.sales : [],
    movements: Array.isArray(remote.movements) ? remote.movements : [],
    _meta: remote._meta && typeof remote._meta === "object" ? { updatedAt: remote._meta.updatedAt || null } : { updatedAt: null },
  };
}

async function fetchCloudData() {
  const response = await fetch(SYNC_ENDPOINT, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("Não foi possível carregar os dados online");
  return response.json();
}

async function syncFromCloud() {
  const remote = await fetchCloudData();
  const remoteData = normalizeCloudData(remote);
  const localData = load();

  const localUpdated = getUpdatedAt(localData);
  const remoteUpdated = getUpdatedAt(remoteData);

  if (remoteUpdated > localUpdated) {
    save(remoteData, { skipSync: true, keepMeta: true });
    return remoteData;
  }

  if (remoteUpdated < localUpdated && hasAnyData(localData)) {
    await syncToCloud({ silent: true });
    return localData;
  }

  if (!remoteUpdated && hasAnyData(localData) && !hasAnyData(remoteData)) {
    await syncToCloud({ silent: true });
    return localData;
  }

  if (!remoteUpdated && !localUpdated && hasAnyData(remoteData)) {
    save(remoteData, { skipSync: true, keepMeta: true });
    return remoteData;
  }

  return localData;
}

async function syncToCloud(options = {}) {
  if (cloudSaveInProgress) return load();
  cloudSaveInProgress = true;
  try {
    const payload = load();
    const response = await fetch(SYNC_ENDPOINT, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error("Não foi possível salvar os dados online");
    const saved = normalizeCloudData(await response.json());
    localStorage.setItem(DB_KEY, JSON.stringify(saved));
    if (!options.silent && typeof window !== "undefined") {
      window.dispatchEvent(new Event("db_updated"));
    }
    return saved;
  } finally {
    cloudSaveInProgress = false;
  }
}

async function initSyncData() {
  try {
    const result = await syncFromCloud();
    return { ok: true, data: result };
  } catch (error) {
    const local = load();
    return { ok: false, error, data: local };
  }
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ——— Produtos ——— */

function getProducts() {
  return load().products.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

function getProduct(id) {
  return load().products.find((p) => p.id === id) || null;
}

function saveProduct(product) {
  const data = load();
  const i = data.products.findIndex((p) => p.id === product.id);
  if (i >= 0) data.products[i] = product;
  else data.products.push(product);
  save(data);
  return product;
}

function isComboProduct(product) {
  return product?.type === "combo";
}

function getComboStock(product) {
  if (!isComboProduct(product) || !Array.isArray(product.comboItems) || !product.comboItems.length) {
    return 0;
  }
  const quantities = product.comboItems.map((item) => {
    const component = getProduct(item.productId);
    if (!component) return 0;
    const qty = parseInt(item.quantity, 10) || 0;
    return qty > 0 ? Math.floor((component.stock || 0) / qty) : 0;
  });
  return quantities.length ? Math.min(...quantities) : 0;
}

function getProductStock(product) {
  if (!product) return 0;
  return isComboProduct(product) ? getComboStock(product) : product.stock;
}

function createProduct({ name, price, stock, category, image, type, comboItems }) {
  const product = {
    id: uid(),
    name: name.trim(),
    price: parseFloat(price) || 0,
    stock: type === "combo" ? 0 : Math.max(0, parseInt(stock, 10) || 0),
    category: (category || "").trim() || null,
    image: image || null,
    type: type === "combo" ? "combo" : "product",
    comboItems: Array.isArray(comboItems) ? comboItems : [],
    createdAt: new Date().toISOString(),
  };
  saveProduct(product);
  if (product.stock > 0) {
    addMovement(product.id, "entrada", product.stock, "Estoque inicial no cadastro", {
      unitPrice: product.price,
      totalValue: calcLineValue(product.price, product.stock),
      stockBefore: 0,
      stockAfter: product.stock,
    });
  }
  return product;
}

function updateProduct(id, fields) {
  const p = getProduct(id);
  if (!p) return null;
  const updated = { ...p, ...fields, id: p.id };
  if (updated.type === "combo") {
    updated.stock = 0;
    updated.comboItems = Array.isArray(updated.comboItems) ? updated.comboItems : [];
  }
  saveProduct(updated);
  return updated;
}

function deleteProduct(id) {
  const data = load();
  data.products = data.products.filter((p) => p.id !== id);
  data.movements = data.movements.filter((m) => m.productId !== id);
  save(data);
}

function deleteAllProducts() {
  const data = load();
  data.products = [];
  data.movements = [];
  save(data);
}

/* ——— Estoque ——— */

function addMovement(productId, type, quantity, note, extra = {}) {
  const data = load();
  const p = data.products.find((x) => x.id === productId);
  const unitPrice = extra.unitPrice ?? p?.price ?? 0;
  const totalValue = extra.totalValue ?? calcLineValue(unitPrice, quantity);
  data.movements.unshift({
    id: uid(),
    productId,
    type,
    quantity,
    unitPrice,
    totalValue,
    stockBefore: extra.stockBefore ?? null,
    stockAfter: extra.stockAfter ?? null,
    note: note || null,
    createdAt: new Date().toISOString(),
  });
  save(data);
}

function changeStock(productId, type, quantity, note) {
  const p = getProduct(productId);
  if (!p) return { ok: false, error: "Produto não encontrado" };

  const stockBefore = p.stock;
  const unitPrice = p.price;

  if (type === "ajuste") {
    const newStock = parseInt(quantity, 10);
    if (isNaN(newStock) || newStock < 0) return { ok: false, error: "Estoque inválido" };
    const delta = Math.abs(newStock - stockBefore);
    updateProduct(productId, { stock: newStock });
    if (delta > 0) {
      addMovement(productId, type, delta, note, {
        unitPrice,
        totalValue: calcLineValue(unitPrice, delta),
        stockBefore,
        stockAfter: newStock,
      });
    }
    return {
      ok: true,
      stock: newStock,
      stockBefore,
      valueBefore: calcStockValue(unitPrice, stockBefore),
      valueAfter: calcStockValue(unitPrice, newStock),
      movedQty: delta,
      movedValue: calcLineValue(unitPrice, delta),
    };
  }

  const qty = parseInt(quantity, 10);
  if (type === "avaria") {
    if (isNaN(qty) || qty <= 0) return { ok: false, error: "Quantidade inválida" };
    if (stockBefore < qty) {
      return {
        ok: false,
        error: `Estoque insuficiente. Disponível: ${stockBefore} un. (${formatMoney(calcStockValue(unitPrice, stockBefore))})`,
      };
    }
    const newStock = stockBefore - qty;
    updateProduct(productId, { stock: newStock });
    const movedValue = calcLineValue(unitPrice, qty);
    addMovement(productId, type, qty, note || `Avaria: ${quantity} un.`, {
      unitPrice,
      totalValue: movedValue,
      stockBefore,
      stockAfter: newStock,
    });
    return {
      ok: true,
      stock: newStock,
      stockBefore,
      valueBefore: calcStockValue(unitPrice, stockBefore),
      valueAfter: calcStockValue(unitPrice, newStock),
      movedQty: qty,
      movedValue,
      type,
    };
  }
  if (isNaN(qty) || qty <= 0) return { ok: false, error: "Quantidade inválida" };

  let newStock = stockBefore;
  if (type === "entrada") newStock += qty;
  else if (type === "saida") {
    if (stockBefore < qty) {
      return {
        ok: false,
        error: `Estoque insuficiente. Disponível: ${stockBefore} un. (${formatMoney(calcStockValue(unitPrice, stockBefore))})`,
      };
    }
    newStock -= qty;
  }

  const movedValue = calcLineValue(unitPrice, qty);
  updateProduct(productId, { stock: newStock });
  addMovement(productId, type, qty, note, {
    unitPrice,
    totalValue: movedValue,
    stockBefore,
    stockAfter: newStock,
  });

  return {
    ok: true,
    stock: newStock,
    stockBefore,
    valueBefore: calcStockValue(unitPrice, stockBefore),
    valueAfter: calcStockValue(unitPrice, newStock),
    movedQty: qty,
    movedValue,
    type,
  };
}

/* ——— Vendas ——— */

function createSale(items, note) {
  if (!items.length) return { ok: false, error: "Adicione pelo menos um item" };

  const data = load();
  let total = 0;
  const saleItems = [];

  for (const item of items) {
    const p = data.products.find((x) => x.id === item.productId);
    if (!p) return { ok: false, error: "Produto não encontrado" };
    const qty = parseInt(item.quantity, 10);
    if (qty <= 0) return { ok: false, error: "Quantidade inválida" };
    if (isComboProduct(p)) {
      const available = getComboStock(p);
      if (available < qty) {
        return { ok: false, error: `Estoque insuficiente para combo ${p.name}: ${available} disp.` };
      }
    } else if (p.stock < qty) {
      return { ok: false, error: `Estoque insuficiente: ${p.name} (${p.stock} disp.)` };
    }
    const subtotal = p.price * qty;
    total += subtotal;
    saleItems.push({
      productId: p.id,
      name: p.name,
      quantity: qty,
      unitPrice: p.price,
      subtotal,
      comboItems: isComboProduct(p) ? p.comboItems : undefined,
    });
  }

  const saleId = uid().slice(-6);
  for (const item of saleItems) {
    const p = data.products.find((x) => x.id === item.productId);
    if (isComboProduct(p)) {
      const comboStockBefore = getComboStock(p);
      for (const combo of item.comboItems) {
        const component = data.products.find((x) => x.id === combo.productId);
        const qty = parseInt(combo.quantity, 10) || 0;
        const movedQty = item.quantity * qty;
        const stockBefore = component.stock;
        component.stock -= movedQty;
        data.movements.unshift({
          id: uid(),
          productId: component.id,
          type: "saida",
          quantity: movedQty,
          unitPrice: component.price,
          totalValue: calcLineValue(component.price, movedQty),
          stockBefore,
          stockAfter: component.stock,
          note: `Venda combo #${saleId} - ${p.name}`,
          createdAt: new Date().toISOString(),
        });
      }
      data.movements.unshift({
        id: uid(),
        productId: p.id,
        type: "saida",
        quantity: item.quantity,
        unitPrice: p.price,
        totalValue: item.subtotal,
        stockBefore: comboStockBefore,
        stockAfter: comboStockBefore - item.quantity,
        note: `Venda combo #${saleId}`,
        createdAt: new Date().toISOString(),
      });
      continue;
    }
    p.stock -= item.quantity;
    const stockBefore = p.stock + item.quantity;
    data.movements.unshift({
      id: uid(),
      productId: item.productId,
      type: "saida",
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      totalValue: item.subtotal,
      stockBefore,
      stockAfter: p.stock,
      note: `Venda #${saleId}`,
      createdAt: new Date().toISOString(),
    });
  }

  const sale = {
    id: uid(),
    items: saleItems,
    total,
    note: note?.trim() || null,
    createdAt: new Date().toISOString(),
  };
  data.sales.unshift(sale);

  save(data);
  return {
    ok: true,
    total,
    saleId: sale.id,
    items: saleItems,
  };
}

/** Diminui estoque e registra como VENDA (entra no resumo do dia) */
function saleFromProduct(productId, quantity, note) {
  const qty = parseInt(quantity, 10);
  if (isNaN(qty) || qty <= 0) return { ok: false, error: "Quantidade inválida" };

  const p = getProduct(productId);
  if (!p) return { ok: false, error: "Produto não encontrado" };
  const available = getProductStock(p);
  if (available < qty) {
    return {
      ok: false,
      error: `Estoque insuficiente. Disponível: ${available} un. (${formatMoney(calcLineValue(p.price, available))})`,
    };
  }

  const saleNote = note?.trim()
    ? note.trim()
    : `Venda: ${p.name}`;

  const res = createSale([{ productId, quantity: qty }], saleNote);
  if (!res.ok) return res;

  const updated = getProduct(productId);
  return {
    ...res,
    stock: updated?.stock ?? 0,
    movedQty: qty,
    movedValue: calcLineValue(p.price, qty),
    valueAfter: calcStockValue(p.price, updated?.stock ?? 0),
  };
}

/* ——— Consultas ——— */

function isoToLocalDateStr(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getSalesForDate(dateStr) {
  const data = load();
  return data.sales.filter((s) => isoToLocalDateStr(s.createdAt) === dateStr);
}

function getMovementsForDate(dateStr) {
  const data = load();
  return data.movements.filter((m) => isoToLocalDateStr(m.createdAt) === dateStr);
}

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getLowStock(max = 5) {
  return getProducts()
    .filter((p) => getProductStock(p) <= max)
    .sort((a, b) => getProductStock(a) - getProductStock(b));
}
