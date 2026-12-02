// CONFIGURACIÓN: los dos datos salen de tu proyecto de Supabase.
// La clave pública ("publishable") puede verse. NUNCA pongas aquí una clave "secret".
// Mientras estén vacíos, el botón "Participar" no aparece.
const SUPABASE_URL = "https://sapmibaihsbhkkgoqqcg.supabase.co";
const SUPABASE_KEY = "sb_publishable_fFyNF3ekdIK7a5KpRPX_cA_HKtU5apB";

// A partir de aquí no hace falta tocar nada.
const participationOn = Boolean(SUPABASE_URL && SUPABASE_KEY);
const euros = cents => (cents / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
const giftId = gift => gift.id || gift.name;
const painters = new Map();
let pledges = null; // null: aún no se ha cargado

const saved = {
  get(key) {
    try { return localStorage.getItem("lista-" + key) || ""; } catch { return ""; }
  },
  set(key, value) {
    try { localStorage.setItem("lista-" + key, value); } catch { /* sin memoria */ }
  }
};
let code = saved.get("codigo");
let tokens = saved.get("tokens").split(",").filter(Boolean);

// "1.200,50 €" o "18.95 €" -> céntimos; 0 si no hay precio
function toCents(text) {
  const clean = String(text || "").replace(/\s/g, "").replace(/[.,](?=\d{3}(?!\d))/g, "");
  const match = clean.match(/\d+(?:[.,]\d{1,2})?/);
  return match ? Math.round(Number(match[0].replace(",", ".")) * 100) : 0;
}

const MESSAGES = {
  CODIGO: "Ese código no es correcto.",
  NO_CABE: "Alguien se ha adelantado o la cantidad es mayor de lo que falta. Mira cómo está ahora.",
};

async function call(name, data) {
  let response;
  try {
    response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_codigo: code, ...data }),
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    throw new Error("No hay conexión. Inténtalo otra vez.");
  }
  if (response.ok) return response.status === 204 ? null : response.json();
  const error = await response.json().catch(() => ({}));
  const failure = new Error(MESSAGES[error.message] || "Algo ha fallado. Inténtalo otra vez.");
  failure.code = error.message;
  throw failure;
}

async function loadPledges() {
  pledges = await call("ver_aportes", { p_tokens: tokens });
  paintAll();
}

function giftState(gift) {
  const list = (pledges || []).filter(p => p.regalo === giftId(gift));
  const price = toCents(gift.price);
  const total = list.reduce((sum, p) => sum + p.centimos, 0);
  return { list, price, total, left: Math.max(0, price - total),
           done: list.length > 0 && total >= price };
}

// Añade a una tarjeta el botón y la etiqueta de estado (lo llama app.js)
function addParticipation(front, back, gift) {
  if (!participationOn) return;
  const badge = make("span", "gift-badge");
  badge.hidden = true;
  front.append(badge);
  const button = make("button", "gift-join", "Participar");
  button.type = "button";
  button.setAttribute("aria-label", `Participar en ${gift.name}`);
  button.addEventListener("click", event => {
    event.stopPropagation(); // que no gire la tarjeta
    openJoin(gift);
  });
  back.insertBefore(button, back.querySelector(".gift-close"));
  const paint = () => {
    const s = giftState(gift);
    badge.hidden = !s.list.length;
    badge.textContent = s.done ? "Reservado" : `Faltan ${euros(s.left)}`;
    button.textContent = s.done ? "Ver quién lo regala" : "Participar";
    button.setAttribute("aria-label", `${button.textContent}: ${gift.name}`);
  };
  painters.set(giftId(gift), paint);
  paint();
}
function paintAll() {
  for (const paint of painters.values()) paint();
}

// Ventana de participar
let dialog, currentGift, notice = "", busy = false;

function openJoin(gift) {
  currentGift = gift;
  notice = "";
  renderJoin();
  dialog.showModal();
  if (code) run(loadPledges);
}

async function run(task) {
  if (busy) return;
  busy = true;
  notice = "";
  for (const el of dialog.querySelectorAll("button:not(.join-close)")) el.disabled = true;
  try {
    await task();
  } catch (error) {
    notice = error.message;
    if (error.code === "CODIGO") { code = ""; pledges = null; saved.set("codigo", ""); paintAll(); }
    if (error.code === "NO_CABE") await loadPledges().catch(() => {});
  }
  busy = false;
  renderJoin();
}

function field(labelText, input) {
  const label = make("label", "join-field", labelText);
  label.append(input);
  return label;
}
function textInput(name, value, extra = {}) {
  return Object.assign(make("input", "join-input"), { name, value, required: true, ...extra });
}

function renderJoin() {
  const gift = currentGift;
  // Conserva lo escrito si hay que volver a pintar
  const typed = name => dialog.dataset.gift === giftId(gift) ? dialog.querySelector(`[name=${name}]`)?.value : undefined;
  const oldName = typed("nombre") ?? saved.get("nombre");
  const oldAmount = typed("cantidad") ?? "";
  dialog.dataset.gift = giftId(gift);
  const title = make("h2", "join-title", gift.name);
  title.id = "join-title";
  const parts = [title];
  const message = make("p", "join-notice", notice);
  message.setAttribute("role", "alert");

  if (!code) parts.push(message, codeForm());
  else if (!pledges) {
    if (notice) {
      const retry = make("button", "welcome-button", "Reintentar");
      retry.type = "button";
      retry.addEventListener("click", () => run(loadPledges));
      parts.push(message, retry);
    } else parts.push(make("p", "join-text", "Cargando…"));
  } else {
    const s = giftState(gift);
    if (s.price) {
      parts.push(make("p", "join-text", `${euros(s.total)} de ${euros(s.price)}`));
      const bar = make("progress", "join-bar");
      bar.max = s.price;
      bar.value = s.total;
      bar.setAttribute("aria-label", "Dinero reunido");
      parts.push(bar);
    }
    if (s.list.length) parts.push(peopleList(s));
    parts.push(message);
    if (s.done) parts.push(make("p", "join-text", "Este regalo ya está completo."));
    else parts.push(joinForm(gift, s, oldName, oldAmount));
  }
  const close = make("button", "join-close", "Cerrar");
  close.type = "button";
  close.addEventListener("click", () => dialog.close());
  parts.push(close);
  dialog.replaceChildren(...parts);
}

function codeForm() {
  const form = make("form", "join-form");
  const input = textInput("codigo", "", { type: "password", autocomplete: "off" });
  const send = make("button", "welcome-button", "Entrar");
  form.append(make("p", "join-text", "Escribe el código de la familia. Si eres quien recibe los regalos, ¡no mires!"),
    field("Código", input), send);
  form.addEventListener("submit", event => {
    event.preventDefault();
    code = input.value.trim();
    run(async () => {
      await loadPledges();
      saved.set("codigo", code);
    });
  });
  return form;
}

function peopleList(s) {
  const list = make("ul", "join-people");
  for (const p of s.list) {
    const item = make("li", "join-person");
    item.append(make("span", "", s.price ? `${p.nombre}: ${euros(p.centimos)}` : p.nombre));
    if (p.token) {
      const remove = make("button", "join-remove", "Quitar");
      remove.type = "button";
      remove.setAttribute("aria-label", "Quitar mi participación");
      remove.addEventListener("click", () => run(async () => {
        await call("cancelar", { p_token: p.token });
        await loadPledges();
      }));
      item.append(remove);
    }
    list.append(item);
  }
  return list;
}

function joinForm(gift, s, oldName, oldAmount) {
  const form = make("form", "join-form");
  const name = textInput("nombre", oldName, { maxLength: 40, autocomplete: "name" });
  form.append(field("Tu nombre", name));
  const token = crypto.randomUUID();
  const submit = cents => {
    if (!name.value.trim()) return name.reportValidity();
    run(async () => {
      saved.set("nombre", name.value.trim());
      tokens.push(token);
      saved.set("tokens", tokens.join(","));
      await call("apuntar", {
        p_token: token, p_regalo: giftId(gift), p_nombre: name.value.trim(),
        p_centimos: cents, p_precio: s.price
      });
      dialog.dataset.gift = ""; // vacía la cantidad
      await loadPledges();
    });
  };
  const whole = make("button", "welcome-button",
    s.total ? `Pongo lo que falta (${euros(s.left)})` : "Lo regalo yo entero");
  whole.type = "button";
  whole.addEventListener("click", () => submit(s.left));
  form.append(whole);
  if (s.price) {
    const amount = textInput("cantidad", oldAmount, { inputMode: "decimal", placeholder: "Ej.: 10,50" });
    const send = make("button", "gift-join", "Aportar esta cantidad");
    form.append(field("O aporta una parte (€)", amount), send);
    form.addEventListener("submit", event => {
      event.preventDefault();
      const text = amount.value.trim();
      const cents = /^\d{1,5}([.,]\d{1,2})?$/.test(text) ? toCents(text) : 0;
      if (cents < 1 || cents > s.left) {
        amount.setCustomValidity(`Escribe una cantidad entre 0,01 € y ${euros(s.left)}`);
        amount.reportValidity();
        return;
      }
      submit(cents);
    });
    amount.addEventListener("input", () => amount.setCustomValidity(""));
  } else {
    form.addEventListener("submit", event => { event.preventDefault(); submit(0); });
  }
  return form;
}

if (participationOn) {
  dialog = document.createElement("dialog");
  dialog.className = "welcome join";
  dialog.setAttribute("aria-labelledby", "join-title");
  document.body.append(dialog);
  const refresh = () => {
    if (code && !document.hidden && !dialog.open) loadPledges().catch(() => {});
  };
  document.addEventListener("visibilitychange", refresh);
  refresh();
}
