// Datos de ejemplo (ficticios) para que la demo se vea real sin backend.
// Cámbialos o pídele a la IA: "genera 20 tiendas más con este mismo formato".

export const TIENDAS = [
  { id: "t1", nombre: "Arepas Doña Rosa", tipo: "restaurante", categoria: "colombiana", ciudad: "Bogotá", rating: 4.7, tiempoMin: 25, costoEnvio: 3900 },
  { id: "t2", nombre: "Sushi Go", tipo: "restaurante", categoria: "japonesa", ciudad: "Bogotá", rating: 4.5, tiempoMin: 35, costoEnvio: 4900 },
  { id: "t3", nombre: "Burger Lab", tipo: "restaurante", categoria: "hamburguesas", ciudad: "Medellín", rating: 4.3, tiempoMin: 30, costoEnvio: 2900 },
  { id: "t4", nombre: "Verde Bowl", tipo: "restaurante", categoria: "saludable", ciudad: "Bogotá", rating: 4.8, tiempoMin: 20, costoEnvio: 0 },
  { id: "t5", nombre: "Súper Express 24h", tipo: "supermercado", categoria: "mercado", ciudad: "Bogotá", rating: 4.4, tiempoMin: 15, costoEnvio: 2500 },
  { id: "t6", nombre: "Farmacia Vital", tipo: "farmacia", categoria: "salud", ciudad: "Cali", rating: 4.6, tiempoMin: 18, costoEnvio: 1900 },
];

export const PRODUCTOS = [
  { id: "p1", tiendaId: "t1", nombre: "Arepa de choclo con queso", precio: 12000, tags: ["vegetariano"] },
  { id: "p2", tiendaId: "t1", nombre: "Arepa reina pepiada", precio: 15000, tags: ["pollo"] },
  { id: "p3", tiendaId: "t2", nombre: "Roll acevichado x10", precio: 32000, tags: ["mariscos"] },
  { id: "p4", tiendaId: "t3", nombre: "Doble smash burger", precio: 28000, tags: ["res"] },
  { id: "p5", tiendaId: "t4", nombre: "Bowl de quinoa y pollo", precio: 24000, tags: ["saludable", "alto en proteína"] },
  { id: "p6", tiendaId: "t4", nombre: "Bowl vegano de garbanzo", precio: 22000, tags: ["vegano", "saludable"] },
  { id: "p7", tiendaId: "t5", nombre: "Leche entera 1L", precio: 4800, tags: ["lácteos"] },
  { id: "p8", tiendaId: "t5", nombre: "Huevos x30", precio: 18500, tags: ["básicos"] },
  { id: "p9", tiendaId: "t5", nombre: "Pan tajado integral", precio: 7900, tags: ["panadería"] },
  { id: "p10", tiendaId: "t6", nombre: "Acetaminofén 500mg x10", precio: 3500, tags: ["sin fórmula"] },
];

export const PEDIDOS = [
  { id: "o1", usuario: "Laura", tiendaId: "t2", total: 36900, estado: "entregado", minutos: 41, queja: "Llegó frío" },
  { id: "o2", usuario: "Andrés", tiendaId: "t5", total: 31200, estado: "en camino", minutos: 12, queja: null },
  { id: "o3", usuario: "Camila", tiendaId: "t3", total: 30900, estado: "cancelado", minutos: 55, queja: "Demoró demasiado" },
  { id: "o4", usuario: "Juan", tiendaId: "t4", total: 24000, estado: "entregado", minutos: 19, queja: null },
  { id: "o5", usuario: "Valentina", tiendaId: "t1", total: 27000, estado: "entregado", minutos: 33, queja: "Faltó una arepa" },
];

export const REPARTIDORES = [
  { id: "r1", nombre: "Carlos", vehiculo: "moto", zona: "Chapinero", pedidosHoy: 14, gananciaHoy: 98000, rating: 4.9 },
  { id: "r2", nombre: "Daniela", vehiculo: "bicicleta", zona: "Usaquén", pedidosHoy: 9, gananciaHoy: 61000, rating: 4.8 },
  { id: "r3", nombre: "Miguel", vehiculo: "moto", zona: "Suba", pedidosHoy: 11, gananciaHoy: 77000, rating: 4.6 },
];

export const DATOS = { tiendas: TIENDAS, productos: PRODUCTOS, pedidos: PEDIDOS, repartidores: REPARTIDORES };
