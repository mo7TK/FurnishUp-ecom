import { imageUrl } from "./config";
import { isUserAdmin, isUserConnected, logout, saveSession } from "./isUserConnected";

const user = {
  _id: "1", nom: "Test", lastname: "User", email: "t@t.test", address: "rue 1", role: "user",
};

beforeEach(() => localStorage.clear());

test("logout efface toutes les données de session", () => {
  saveSession("jeton", user);
  expect(isUserConnected()).toBe(true);

  logout();
  expect(isUserConnected()).toBe(false);
  expect(localStorage.length).toBe(0);
});

test("seul le rôle admin donne accès à l'administration", () => {
  saveSession("jeton", user);
  expect(isUserAdmin()).toBe(false);

  saveSession("jeton", { ...user, role: "admin" });
  expect(isUserAdmin()).toBe(true);
});

test("imageUrl accepte les chemins Windows", () => {
  expect(imageUrl("uploads\\1.jpg")).toBe(imageUrl("uploads/1.jpg"));
  expect(imageUrl(undefined)).toBe("");
});
