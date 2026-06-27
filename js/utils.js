function formatMoney(value) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    Number(value) || 0
  );
}

/** Valor total em estoque: preço unitário × quantidade */
function calcStockValue(price, stock) {
  return (parseFloat(price) || 0) * (parseInt(stock, 10) || 0);
}

/** Valor de uma linha: preço × quantidade movimentada/vendida */
function calcLineValue(price, quantity) {
  return (parseFloat(price) || 0) * (parseInt(quantity, 10) || 0);
}

function parsePrice(val) {
  const n = parseFloat(String(val).replace(",", "."));
  return isNaN(n) || n < 0 ? 0 : n;
}

function parseQty(val) {
  const n = parseInt(val, 10);
  return isNaN(n) || n < 0 ? 0 : n;
}

function formatDateTime(iso) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatTime(iso) {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function escapeHtml(str) {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

function productImageHtml(image, name, size) {
  const cls = size === "lg" ? "img-lg" : size === "sm" ? "img-sm" : "img-md";
  if (image) {
    return `<img class="product-img ${cls}" src="${image}" alt="${escapeHtml(name)}">`;
  }
  return `<div class="product-img ${cls} product-img--empty" aria-hidden="true">📦</div>`;
}

function readImageFile(file, maxSize = 800) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Selecione uma imagem válida"));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error("Imagem muito grande (máx. 8MB)"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxSize || h > maxSize) {
          if (w > h) {
            h = (h / w) * maxSize;
            w = maxSize;
          } else {
            w = (w / h) * maxSize;
            h = maxSize;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => reject(new Error("Erro ao processar imagem"));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Erro ao ler arquivo"));
    reader.readAsDataURL(file);
  });
}

function toast(msg, type = "info") {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.className = `toast toast--${type} toast--show`;
  el.textContent = msg;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("toast--show"), 3200);
}

function setActiveNav() {
  const page = document.body.dataset.page;
  document.querySelectorAll(".nav-item").forEach((a) => {
    a.classList.toggle("nav-item--active", a.dataset.page === page);
  });
}

function stockBadge(stock) {
  if (stock === 0) return `<span class="badge badge--danger">${stock} un.</span>`;
  if (stock <= 5) return `<span class="badge badge--warn">${stock} un.</span>`;
  return `<span class="badge badge--ok">${stock} un.</span>`;
}
