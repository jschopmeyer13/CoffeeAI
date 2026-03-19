export const C = {
  bg: "#f6edd8",
  surface: "#fdf8ee",
  white: "#fffdf5",
  dark: "#1b0e06",
  brown: "#5c3317",
  accent: "#b5621c",
  accentLt: "#d4854a",
  gold: "#e8a84a",
  muted: "#8b6c4a",
  border: "#ddc49a",
  borderLt: "#ede8db",
};

export const ROAST_LEVELS = ["Light", "Medium-Light", "Medium", "Medium-Dark", "Dark"];
export const PROCESSES = ["Washed", "Natural", "Honey", "Anaerobic", "Other"];
export const BREW_METHODS = ["AeroPress", "Pour Over", "V60", "Chemex", "French Press", "Espresso", "Moka Pot", "Cold Brew", "Other"];

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export const todayFn = () => new Date().toISOString().slice(0, 10);
