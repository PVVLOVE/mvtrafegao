setActiveNav();

const grid = document.getElementById("grid");
const cartBar = document.getElementById("cart-bar");
const cartItems = document.getElementById("cart-items");
const cartTotal = document.getElementById("cart-total");
const cartMini = document.getElementById("cart-mini");
let cart = {};

const btnCadastrarCombo = document.getElementById("btn-cadastrar-combo");
if (btnCadastrarCombo) {
  btnCadastrarCombo.addEventListener("click", () => {
    sessionStorage.setItem("abrirCadastroCombo", "1");
    location.href = "produtos.html";
  });
}

function getCartList() {
  return Object.entries(cart)
    .map(([id, value]) => {
      const p = getProduct(id);
      return p ? { product: p, quantity: value.quantity, mode: value.mode || "sale" } : null;
    })
    .filter(Boolean);
}

function renderGrid() {
  const products = getProducts();
  if (!products.length) {
    grid.innerHTML = `
      <div class="empty" style="grid-column:1/-1">
        <div class="empty__icon">🛒</div>
        <div class="empty__title">Sem produtos</div>
        <p class="empty__text">Cadastre produtos antes de vender.</p>
        <a href="produtos.html" class="btn btn--primary">Cadastrar</a>
      </div>`;
    return;
  }

  grid.innerHTML = products
    .map((p) => {
      const inCart = cart[p.id]?.quantity;
      const available = getProductStock(p);
      const disabled = available <= 0;
      return `
        <button type="button" class="sell-item ${inCart ? "sell-item--active" : ""} ${disabled ? "sell-item--disabled" : ""}"
          data-id="${p.id}" ${disabled ? "disabled" : ""}>
          ${productImageHtml(p.image, p.name, "md")}
          <div class="sell-item__name">${escapeHtml(p.name)}</div>
          <div class="sell-item__price">${formatMoney(p.price)} / un.</div>
          <div class="sell-item__stock">${available} un. · ${formatMoney(calcLineValue(p.price, available))}</div>
          ${p.type === "combo" ? `<div class="hint" style="margin-top:8px;color:var(--gold);font-size:12px">Combo</div>` : ""}
        </button>`;
    })
    .join("");

  grid.querySelectorAll(".sell-item:not(.sell-item--disabled)").forEach((btn) => {
    btn.addEventListener("click", () => addToCart(btn.dataset.id));
  });
}

function addToCart(id) {
  const p = getProduct(id);
  const available = getProductStock(p);
  if (!p || available <= 0) return;
  const current = cart[id]?.quantity || 0;
  if (current >= available) {
    toast(`Máximo disponível: ${available}`, "error");
    return;
  }
  cart[id] = { quantity: current + 1, mode: cart[id]?.mode || "sale" };
  updateCart();
}

function updateQty(id, delta) {
  const p = getProduct(id);
  if (!p) return;
  const available = getProductStock(p);
  const next = (cart[id]?.quantity || 0) + delta;
  if (next <= 0) delete cart[id];
  else if (next > available) {
    toast(`Máximo: ${available}`, "error");
    return;
  } else cart[id].quantity = next;
  updateCart();
}

function toggleAvaria(id) {
  if (!cart[id]) return;
  cart[id].mode = cart[id].mode === "sale" ? "avaria" : "sale";
  updateCart();
}

function updateCart() {
  const list = getCartList();
  const has = list.length > 0;

  cartBar.hidden = !has;
  document.body.classList.toggle("has-cart", has);
  cartMini.innerHTML = "";

  if (!has) {
    renderGrid();
    return;
  }

  let total = 0;
  let hasAvaria = false;

  cartItems.innerHTML = list
    .map((c) => {
      const sub = c.mode === "sale" ? c.product.price * c.quantity : 0;
      if (c.mode === "sale") total += sub;
      if (c.mode === "avaria") hasAvaria = true;
      return `
        <div class="cart-item">
          ${productImageHtml(c.product.image, c.product.name, "sm")}
          <div class="cart-item__info">
            <span class="cart-item__name">${escapeHtml(c.product.name)}</span>
            <span class="cart-item__calc">${c.quantity} × ${formatMoney(c.product.price)} = <strong>${formatMoney(sub)}</strong></span>
            <span class="hint" style="font-size:10px">Restará ${getProductStock(c.product) - c.quantity} un. no estoque</span>
            ${c.mode === "avaria" ? `<span class="hint" style="font-size:11px;color:var(--warn);margin-top:6px;display:block">Avaria registrada: não conta como venda.</span>` : ""}
          </div>
          <div class="qty-ctrl">
            <button type="button" class="qty-btn" data-id="${c.product.id}" data-d="-1">−</button>
            <span class="qty-num">${c.quantity}</span>
            <button type="button" class="qty-btn" data-id="${c.product.id}" data-d="1">+</button>
          </div>
          ${c.product.type !== "combo" ? `<button type="button" class="btn btn--ghost" data-toggle-avaria="${c.product.id}" style="margin-left:12px;white-space:nowrap;">${c.mode === "sale" ? "Marcar avaria" : "Marcar venda"}</button>` : ""}
        </div>`;
    })
    .join("");

  if (hasAvaria) {
    cartMini.innerHTML = `<p class="hint" style="margin-bottom:12px">Itens marcados como avaria não entram no total de venda.</p>`;
  }

  cartTotal.textContent = formatMoney(total);

  cartItems.querySelectorAll(".qty-btn").forEach((btn) => {
    btn.addEventListener("click", () =>
      updateQty(btn.dataset.id, parseInt(btn.dataset.d, 10))
    );
  });

  cartItems.querySelectorAll("button[data-toggle-avaria]").forEach((btn) => {
    btn.addEventListener("click", () => toggleAvaria(btn.dataset.toggleAvaria));
  });

  renderGrid();
}

document.getElementById("btn-confirmar").addEventListener("click", () => {
  const list = getCartList();
  if (!list.length) return;

  const note = document.getElementById("venda-note").value;
  const saleItems = list
    .filter((c) => c.mode === "sale")
    .map((c) => ({ productId: c.product.id, quantity: c.quantity }));
  const avariaItems = list.filter((c) => c.mode === "avaria");

  let saleResult = { ok: true, total: 0 };
  if (saleItems.length) {
    saleResult = createSale(saleItems, note);
    if (!saleResult.ok) {
      toast(saleResult.error, "error");
      return;
    }
  }

  for (const item of avariaItems) {
    const result = changeStock(
      item.product.id,
      "avaria",
      item.quantity,
      note || `Avaria: ${item.product.name}`
    );
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
  }

  cart = {};
  document.getElementById("venda-note").value = "";
  updateCart();

  const successMessage = saleItems.length && avariaItems.length
    ? `Venda e avarias registradas! Total: ${formatMoney(saleResult.total)}`
    : saleItems.length
      ? `Venda registrada! Total: ${formatMoney(saleResult.total)}`
      : `Avarias registradas!`;

  grid.innerHTML = `
    <div class="success-screen" style="grid-column:1/-1">
      <div class="success-screen__icon">✓</div>
      <h2 style="font-size:20px;font-weight:700">${saleItems.length ? "Registro concluído" : "Avarias registradas"}</h2>
      <p class="hint" style="margin-top:8px">${successMessage}</p>
      <p class="hint">Estoque atualizado automaticamente</p>
      <button type="button" class="btn btn--primary" style="margin-top:20px" id="nova-venda">Nova venda</button>
    </div>`;

  document.getElementById("nova-venda").onclick = () => {
    renderGrid();
    updateCart();
  };
  toast(successMessage, "success");
});

initSyncData().finally(() => {
  renderGrid();
  updateCart();
});
