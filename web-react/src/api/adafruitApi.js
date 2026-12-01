import axios from "axios";

const api = axios.create({
  baseURL: "/adafruit/",
  timeout: 10000,
  headers: {
    accept: "application/json",
    "Content-Type": "application/json",
  },
});

const adafruitApi = {
  // Estado do LED
  toggleLED: (stateLED) => api.post("estadoled/data", stateLED),
  getLED: () => api.get("estadoled/data/last"),

  // Luminosidade medida pelo LDR
  getLuminosidade: () => api.get("luminosidade/data/last"),

  // Modo automático
  getModoAutomatico: () => api.get("modoautomatico/data/last"),
  setModoAutomatico: (modo) => api.post("modoautomatico/data", modo),

  // Limite de luminosidade
  getLimiteLuz: () => api.get("limiteluz/data/last"),
  setLimiteLuz: (limite) => api.post("limiteluz/data", limite),
};

export default adafruitApi;