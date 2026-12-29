// Adresse du backend : local par défaut, modifiable avec REACT_APP_API_URL dans frontend/.env
const BACKEND_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:5005"
).replace(/\/+$/, "");

export const API_URL = `${BACKEND_URL}/api`;

// Accepte aussi les chemins Windows, avec des "\\"
export const imageUrl = (chemin) =>
  chemin ? `${BACKEND_URL}/${chemin.replace(/\\/g, "/")}` : "";
