export const C = {
  bg: "#f4efe8",
  surface: "#fffaf4",
  white: "#fffdf8",
  dark: "#40261a",
  brown: "#5c3c2f",
  accent: "#8e5d49",
  accentLt: "#c79986",
  gold: "#e4c3ae",
  muted: "#7a6458",
  border: "#e3d7ce",
  borderLt: "#efe6de",
};

export const ROAST_LEVELS = ["Light", "Medium-Light", "Medium", "Medium-Dark", "Dark"];
export const PROCESSES = ["Washed", "Natural", "Honey", "Anaerobic", "Other"];
export const BREW_METHODS = ["AeroPress", "Pour Over", "V60", "Chemex", "French Press", "Espresso", "Moka Pot", "Cold Brew", "Other"];

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export const todayFn = () => new Date().toISOString().slice(0, 10);
