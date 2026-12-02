/* =========================================================
   Smart Parking – Tec de Monterrey (Lab 3)
   Simulación de sensores IoT en un estacionamiento
   ========================================================= */

// ---------- Configuración del estacionamiento ----------
// Cada sección es una "isla" de cajones (2 columnas) dentro del lote girado.
// x, y, ancho y alto están en % del rectángulo del estacionamiento.
const SECCIONES = [
  { id: "A", x: 13.5, y: 16, ancho: 11, alto: 74, filas: 17 },
  { id: "B", x: 31.5, y: 16, ancho: 11, alto: 74, filas: 17 },
  { id: "C", x: 49.5, y: 16, ancho: 11, alto: 74, filas: 17 },
  { id: "D", x: 67.5, y: 16, ancho: 11, alto: 74, filas: 17 },
  { id: "E", x: 86,   y: 16, ancho: 11, alto: 74, filas: 17 },
];

const PROB_OCUPADO_INICIAL = 0.65; // probabilidad de que un cajón empiece ocupado
const CAMBIOS_POR_LECTURA = 3;     // máximo de sensores que cambian por ciclo
const MAX_BITACORA = 40;

// ---------- Estado ----------
let cajones = [];          // { id, seccion, ocupado, elemento }
let intervalo = null;
let segundos = 2;
let pausado = false;

// ---------- Referencias al DOM ----------
const lote = document.getElementById("lote");
const $total = document.getElementById("total");
const $ocupados = document.getElementById("ocupados");
const $disponibles = document.getElementById("disponibles");
const $porcentaje = document.getElementById("porcentaje");
const $barra = document.getElementById("barra-relleno");
const $mensaje = document.getElementById("mensaje-ocupacion");
const $secciones = document.getElementById("secciones");
const $bitacora = document.getElementById("bitacora");
const $hora = document.getElementById("hora");
const $btnPausa = document.getElementById("btn-pausa");
const $btnAleatorio = document.getElementById("btn-aleatorio");
const $velocidad = document.getElementById("velocidad");
const $velocidadTexto = document.getElementById("velocidad-texto");
const $live = document.getElementById("indicador-live");
const $liveTexto = document.getElementById("texto-live");

// ---------- 1. Construir el mapa ----------
function crearEstacionamiento() {
  SECCIONES.forEach((sec) => {
    const isla = document.createElement("div");
    isla.className = "isla";
    isla.style.left = sec.x + "%";
    isla.style.top = sec.y + "%";
    isla.style.width = sec.ancho + "%";
    isla.style.height = sec.alto + "%";
    isla.style.gridTemplateColumns = "1fr 1fr";
    isla.style.gridTemplateRows = `repeat(${sec.filas}, 1fr)`;

    for (let fila = 1; fila <= sec.filas; fila++) {
      for (let col = 1; col <= 2; col++) {
        const num = (fila - 1) * 2 + col;
        const id = `${sec.id}-${String(num).padStart(2, "0")}`;

        const boton = document.createElement("button");
        boton.className = "cajon";
        boton.dataset.id = id;
        isla.appendChild(boton);

        cajones.push({ id, seccion: sec.id, ocupado: false, elemento: boton });
      }
    }
    lote.appendChild(isla);
  });

  // 3. Interacción: un solo listener para todos los cajones
  lote.addEventListener("click", (e) => {
    const boton = e.target.closest(".cajon");
    if (!boton) return;
    const cajon = cajones.find((c) => c.id === boton.dataset.id);
    cambiarEstado(cajon, !cajon.ocupado, "manual");
    actualizarDashboard();
  });
}

// ---------- 2. Simulación de sensores ----------
function asignarEstadosAleatorios() {
  cajones.forEach((c) => {
    c.ocupado = Math.random() < PROB_OCUPADO_INICIAL;
    pintarCajon(c);
  });
  registrar(`Sistema iniciado: ${cajones.length} sensores reportando`, "manual");
  actualizarDashboard();
}

// Simula una lectura: algunos sensores detectan que un auto entra o sale
function lecturaSensores() {
  const cantidad = 1 + Math.floor(Math.random() * CAMBIOS_POR_LECTURA);
  for (let i = 0; i < cantidad; i++) {
    const c = cajones[Math.floor(Math.random() * cajones.length)];
    cambiarEstado(c, !c.ocupado, "sensor");
  }
  actualizarDashboard();
}

function cambiarEstado(cajon, ocupado, origen) {
  cajon.ocupado = ocupado;
  pintarCajon(cajon);

  // Resalta el cambio por un momento
  cajon.elemento.classList.add("cambio");
  setTimeout(() => cajon.elemento.classList.remove("cambio"), 1200);

  if (origen === "manual") {
    registrar(`${cajon.id} → ${ocupado ? "ocupado" : "disponible"} (manual)`, "manual");
  } else {
    registrar(
      `Sensor ${cajon.id}: ${ocupado ? "vehículo detectado" : "espacio liberado"}`,
      ocupado ? "entra" : "sale"
    );
  }
}

function pintarCajon(c) {
  c.elemento.classList.toggle("ocupado", c.ocupado);
  c.elemento.classList.toggle("disponible", !c.ocupado);
  c.elemento.title = `Cajón ${c.id} · Sensor IoT-${c.id}\nEstado: ${c.ocupado ? "Ocupado" : "Disponible"}`;
}

// ---------- 4. Dashboard ----------
function actualizarDashboard() {
  const total = cajones.length;
  const ocupados = cajones.filter((c) => c.ocupado).length;
  const disponibles = total - ocupados;
  const porcentaje = total ? (ocupados / total) * 100 : 0;

  $total.textContent = total;
  $ocupados.textContent = ocupados;
  $disponibles.textContent = disponibles;
  $porcentaje.textContent = porcentaje.toFixed(1) + "%";

  $barra.style.width = porcentaje + "%";
  if (porcentaje >= 85) {
    $barra.style.backgroundColor = "var(--ocupado)";
    $mensaje.textContent = "Estacionamiento casi lleno";
  } else if (porcentaje >= 60) {
    $barra.style.backgroundColor = "#f59e0b";
    $mensaje.textContent = "Ocupación alta";
  } else {
    $barra.style.backgroundColor = "var(--disponible)";
    $mensaje.textContent = "Hay buena disponibilidad";
  }

  // Ocupación por sección
  $secciones.innerHTML = "";
  SECCIONES.forEach((sec) => {
    const deSeccion = cajones.filter((c) => c.seccion === sec.id);
    const libres = deSeccion.filter((c) => !c.ocupado).length;
    const pct = ((deSeccion.length - libres) / deSeccion.length) * 100;

    const li = document.createElement("li");
    li.innerHTML = `
      <span>Sección ${sec.id}</span>
      <div class="mini-barra"><div style="width:${pct}%"></div></div>
      <span class="num">${libres} libres</span>`;
    $secciones.appendChild(li);
  });

  $hora.textContent = new Date().toLocaleTimeString("es-MX");
}

// ---------- Bitácora de lecturas ----------
function registrar(texto, tipo) {
  const li = document.createElement("li");
  li.className = tipo;
  li.textContent = `[${new Date().toLocaleTimeString("es-MX")}] ${texto}`;
  $bitacora.prepend(li);
  while ($bitacora.children.length > MAX_BITACORA) {
    $bitacora.lastChild.remove();
  }
}

// ---------- 5. Actualización automática ----------
function iniciarSimulacion() {
  clearInterval(intervalo);
  intervalo = setInterval(lecturaSensores, segundos * 1000);
}

$btnPausa.addEventListener("click", () => {
  pausado = !pausado;
  if (pausado) {
    clearInterval(intervalo);
    $btnPausa.textContent = "▶ Reanudar";
    $liveTexto.textContent = "Simulación en pausa";
  } else {
    iniciarSimulacion();
    $btnPausa.textContent = "⏸ Pausar";
    $liveTexto.textContent = "Sensores en línea";
  }
  $live.classList.toggle("pausado", pausado);
});

$btnAleatorio.addEventListener("click", asignarEstadosAleatorios);

$velocidad.addEventListener("input", () => {
  segundos = Number($velocidad.value);
  $velocidadTexto.textContent = segundos + " s";
  if (!pausado) iniciarSimulacion();
});

// ---------- Inicio ----------
crearEstacionamiento();
asignarEstadosAleatorios();
iniciarSimulacion();
