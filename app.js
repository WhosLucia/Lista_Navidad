// TUS REGALOS: copia un bloque { ... } y cambia sus datos para añadir otro.
// Solo "name" y "category" son obligatorios. Deja "" en lo que no uses.
// image: ruta de una foto, por ejemplo "img/libro.jpg"
// link: dirección de la tienda, por ejemplo "https://..."
// details: talla, color, modelo... Usa \n para saltar de línea
// id: ponlo solo si cambias un nombre y alguien ya participa. Escribe ahí el nombre antiguo
const GIFTS = [
  {
    name: "El Profesor Layton y el Nuevo Mundo a Vapor",
    category: "Juegos",
    price: "65 €",
    details: "Licencia digital de Steam. Para más detalles de cómo regalarlo, preguntar a mamá y papá",
    image: "img/Layton_a_Vapor.jpg",
    link: "https://store.steampowered.com/app/3384600/El_profesor_Layton_y_el_Nuevo_Mundo_a_vapor/"
  },
  {
    name: "Una Corte de Niebla y Furia",
    category: "Libros",
    price: "18.95 €",
    details: "Segundo libro de la saga ACOTAR",
    image: "img/Corte_Niebla_Furia.jpg",
    link: "https://www.casadellibro.com/libro-una-corte-de-niebla-y-furia-nueva-presentacion-una-corte-de-rosas-y-espinas-2/9788408257110/12789046"
  },
  {
    name: "Una Corte de Alas y Ruina",
    category: "Libros",
    price: "18.95 €",
    details: "Tercer libro de la saga ACOTAR",
    image: "img/Corte_Alas_Ruina.jpg",
    link: "https://www.casadellibro.com/libro-una-corte-de-alas-y-ruina-nueva-presentacion-una-corte-de-rosas-y-espinas-3/9788408257127/12816877"
  },  
  {
    name: "Plancha Vapor",
    category: "Casa",
    price: "31.49 €",
    details: "Se me da muy mal planchar con la plancha normal y no quiero llevar la ropa arrugada :)",
    image: "img/Plancha_Vapor.jpg",
    link: "https://www.amazon.es/dp/B0DM61D14L"
  },
  {
    name: "Mando para PC",
    category: "Juegos",
    price: "19.99 €",
    details: "",
    image: "img/Mando.jpg",
    link: "https://www.amazon.es/dp/B0D72RQCFZ"
  },
  {
    name: "Funda para la switch",
    category: "Juegos",
    price: "25.99 €",
    details: "",
    image: "img/Funda_Switch.jpg",
    link: "https://amzn.eu/d/0faeeA97"
  }, 
  {
    name: "Soporte para uñas postizas",
    category: "Manicura",
    price: "9.99 €",
    details: "Soporte para poder practicar haciendo uñitas",
    image: "img/Soporte_Uñas.jpg",
    link: "https://amzn.eu/d/05nfbrlk"
  },
  {
    name: "Maletín manicura",
    category: "Manicura",
    price: "20.99 €",
    details: "Un maletín para tener todas mis cosas guardadas en el mismo sitio ",
    image: "img/Maletin_Uñas.jpg",
    link: "https://amzn.eu/d/0eaiS549"
  }

  
];

// A partir de aquí no hace falta tocar nada.
const ALL = "Todos";
const filtersBox = document.querySelector("#filters");
const giftsBox = document.querySelector("#gifts");

function make(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

function makeCard(gift) {
  const card = make("article", "gift");
  const inner = make("div", "gift-inner");

  // Cara frontal: foto y precio
  const front = make("button", "gift-face gift-front");
  front.type = "button";
  front.setAttribute("aria-label", `Ver detalles de ${gift.name}${gift.price ? `, ${gift.price}` : ""}`);
  if (gift.image) {
    const img = make("img", "gift-image");
    img.src = gift.image;
    img.alt = "";
    img.loading = "lazy";
    front.append(img);
  } else {
    front.append(make("span", "gift-image", "🎁"));
  }
  if (gift.price) front.append(make("span", "gift-tag", gift.price));

  // Reverso: nombre, precio, detalles y enlace
  const back = make("div", "gift-face gift-back");
  back.append(make("h2", "gift-name", gift.name));
  if (gift.price) back.append(make("p", "gift-price", gift.price));
  if (gift.details) {
    const details = make("div", "gift-details");
    details.append(make("h3", "gift-details-title", "Detalles"));
    details.append(make("p", "gift-details-text", gift.details));
    back.append(details);
  }
  if (gift.link) {
    const link = make("a", "gift-link", "Ver en la tienda");
    link.href = gift.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", `Ver ${gift.name} en la tienda (se abre en otra pestaña)`);
    back.append(link);
  }
  const close = make("button", "gift-close", "↺ Girar");
  close.type = "button";
  close.setAttribute("aria-label", `Volver a la foto de ${gift.name}`);
  back.append(close);
  addParticipation(front, back, gift);

  // "inert" evita que se pueda pulsar la cara escondida
  function flip(open) {
    card.classList.toggle("is-flipped", open);
    front.inert = open;
    back.inert = !open;
  }
  back.inert = true;

  // Ratón: gira al entrar en la tarjeta y vuelve al salir
  card.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") flip(true);
  });
  card.addEventListener("pointerleave", event => {
    if (event.pointerType === "mouse") flip(false);
  });

  // Móvil y teclado: gira al pulsar
  front.addEventListener("click", () => {
    flip(true);
    close.focus({ preventScroll: true });
  });
  back.addEventListener("click", event => {
    if (event.target.closest("a")) return;
    // Con ratón, solo el botón "Girar" le da la vuelta
    if (event.pointerType === "mouse" && !event.target.closest(".gift-close")) return;
    flip(false);
    front.focus({ preventScroll: true });
  });

  inner.append(front, back);
  card.append(inner);
  return card;
}

function show(category) {
  const list = GIFTS.filter(g => category === ALL || g.category === category);
  giftsBox.replaceChildren(...list.map(makeCard));
  for (const button of filtersBox.children) {
    button.setAttribute("aria-pressed", button.textContent === category);
  }
}

for (const category of [ALL, ...new Set(GIFTS.map(g => g.category))]) {
  const button = make("button", "filter", category);
  button.type = "button";
  button.addEventListener("click", () => show(category));
  filtersBox.append(button);
}

show(ALL);

// Tarjeta de bienvenida: se cierra con el botón, con Esc o pulsando fuera
const welcome = document.querySelector("#welcome");
welcome.addEventListener("click", event => {
  const box = welcome.getBoundingClientRect();
  const inside = event.clientX >= box.left && event.clientX <= box.right &&
    event.clientY >= box.top && event.clientY <= box.bottom;
  if (event.target === welcome && !inside) welcome.close();
});
welcome.showModal();
