export const GEMINI_STORAGE_KEY = "cnvs_gemini_key";

export const GEMINI_HELP_TEXT =
  "Paste your free Gemini API key to start generating. Get one free at ai.google.dev";

export const readGeminiKey = () => {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(GEMINI_STORAGE_KEY) || "";
};

export const saveGeminiKey = (key: string) => {
  if (typeof window === "undefined") return;
  const trimmed = key.trim();
  if (trimmed) {
    window.localStorage.setItem(GEMINI_STORAGE_KEY, trimmed);
  } else {
    window.localStorage.removeItem(GEMINI_STORAGE_KEY);
  }
};

