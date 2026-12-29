// Session de l'utilisateur, gardée dans localStorage
const CLES = ["token", "userid", "username", "userlastname", "useremail", "useraddress", "userrole"];

// Émis à chaque connexion ou déconnexion
export const SESSION_EVENT = "session-change";
const prevenir = () => window.dispatchEvent(new Event(SESSION_EVENT));

export const saveSession = (token, user) => {
  localStorage.setItem("token", token);
  localStorage.setItem("userid", user._id);
  localStorage.setItem("username", user.nom);
  localStorage.setItem("userlastname", user.lastname);
  localStorage.setItem("useremail", user.email);
  localStorage.setItem("useraddress", user.address);
  localStorage.setItem("userrole", user.role);
  prevenir();
};

export const isUserConnected = () => !!localStorage.getItem("token");

// Pour l'affichage seulement : les droits sont vérifiés par le backend
export const isUserAdmin = () =>
  isUserConnected() && localStorage.getItem("userrole") === "admin";

export const logout = () => {
  CLES.forEach((cle) => localStorage.removeItem(cle));
  prevenir();
};
