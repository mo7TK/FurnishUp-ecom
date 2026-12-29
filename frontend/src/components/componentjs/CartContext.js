import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { 
  getCommande, 
  addToCommande, 
  deleteFromCommande, 
  updateCommandeQuantity
} from "../../api";
import { isUserConnected, SESSION_EVENT } from "../../isUserConnected";

// Création du contexte du panier
const CartContext = createContext();

// Hook personnalisé pour accéder au contexte
export const useCart = () => useContext(CartContext);

// Fournisseur du contexte qui englobe l'application
export const CartProvider = ({ children }) => {
  // État du panier initialisé depuis le sessionStorage ou vide
  const [cart, setCart] = useState(() => 
    JSON.parse(sessionStorage.getItem("cart")) || []
  );

  // Sauvegarde automatique dans sessionStorage quand le panier change (si déconnecté)
  useEffect(() => {
    if (!isUserConnected()) {
      sessionStorage.setItem("cart", JSON.stringify(cart));
    }
  }, [cart]);

  // Recharge le panier depuis la base
  const refreshCart = useCallback(async () => {
    const commandeData = await getCommande();
    setCart(commandeData?.produits || []);
  }, []);

  // Synchronisation du panier au montage, puis à chaque connexion ou déconnexion
  const syncEnCours = useRef(false);
  useEffect(() => {
    const handleCartSync = async () => {
      if (!isUserConnected()) {
        setCart(JSON.parse(sessionStorage.getItem("cart")) || []);
        return;
      }
      if (syncEnCours.current) return;
      syncEnCours.current = true;

      try {
        const localCart = JSON.parse(sessionStorage.getItem("cart")) || [];

        sessionStorage.removeItem("cart");

        // Panier rempli avant la connexion : ajouté à celui en base,
        // le backend additionne les quantités
        for (const item of localCart) {
          try {
            await addToCommande(item.produit._id, item.quantite);
          } catch (error) {
            // Produit épuisé ou retiré : on garde les autres
            console.error(`${item.produit.nom} :`, error.message);
          }
        }

        await refreshCart();
      } catch (error) {
        console.error("Erreur lors de la synchronisation du panier:", error);
      } finally {
        syncEnCours.current = false;
      }
    };

    handleCartSync();
    window.addEventListener(SESSION_EVENT, handleCartSync);
    return () => window.removeEventListener(SESSION_EVENT, handleCartSync);
  }, [refreshCart]);

  /**
   * Ajoute un produit au panier
   * @param {Object} produit - Produit à ajouter
   * @param {number} quantite - Quantité (par défaut 1)
   * @returns {Promise<boolean>} true si le produit a été ajouté
   */
  const addToCart = async (produit, quantite = 1) => {
    const dansPanier = cart.find((p) => p.produit._id === produit._id)?.quantite || 0;
    if (dansPanier + quantite > produit.quantite_disponible) {
      alert(`Stock insuffisant. Disponible: ${produit.quantite_disponible}`);
      return false;
    }

    if (isUserConnected()) {
      try {
        await addToCommande(produit._id, quantite);
      } catch (error) {
        alert(error.message);
        return false;
      }
    }

    setCart((prevCart) =>
      prevCart.some((p) => p.produit._id === produit._id)
        ? prevCart.map((p) =>
            p.produit._id === produit._id ? { ...p, quantite: p.quantite + quantite } : p
          )
        : [...prevCart, { produit, quantite }]
    );
    return true;
  };

// Mise à jour de la quantité d'un produit
const updateCartQuantity = async (produitId, quantite) => {
  try {
    // Trouver le produit dans le panier actuel
    const produitInCart = cart.find(item => item.produit._id === produitId);
    
    if (!produitInCart) {
      throw new Error("Produit non trouvé dans le panier");
    }

    // Validation de la quantité
    if (quantite < 1) {
      throw new Error("La quantité ne peut pas être inférieure à 1");
    }

    // Vérification du stock disponible
    if (quantite > produitInCart.produit.quantite_disponible) {
      throw new Error(`Stock insuffisant. Disponible: ${produitInCart.produit.quantite_disponible}`);
    }

    // Mise à jour optimiste de l'UI
    setCart(prevCart => 
      prevCart.map(item => 
        item.produit._id === produitId 
          ? { ...item, quantite } 
          : item
      )
    );

    // Si connecté, mettre à jour le backend
    if (isUserConnected()) {
      try {
        await updateCommandeQuantity(produitId, quantite);
        
        // Optionnel: Rafraîchir les données du panier après mise à jour
        const updatedCommande = await getCommande();
        if (updatedCommande && updatedCommande.produits) {
          setCart(updatedCommande.produits);
        }
      } catch (error) {
        // En cas d'erreur du serveur, annuler la modification locale
        setCart(prevCart => 
          prevCart.map(item => 
            item.produit._id === produitId 
              ? { ...item, quantite: produitInCart.quantite } 
              : item
          )
        );
        throw error;
      }
    }

  } catch (error) {
    console.error("Erreur dans updateCartQuantity:", error);
    // Afficher une notification à l'utilisateur
    alert(error.message);
  }
};

  /**
   * Supprime un produit du panier
   * @param {string} produitId - ID du produit à supprimer
   */
  const removeFromCart = async (produitId) => {
    try {
      if (isUserConnected()) {
        await deleteFromCommande(produitId);
      }
      
      setCart(prevCart => 
        prevCart.filter(p => p.produit._id !== produitId)
      );
    } catch (error) {
      console.error("Erreur lors de la suppression du produit:", error);
      // Vous pourriez afficher une notification d'erreur ici
    }
  };

  // Valeurs exposées par le contexte
  const contextValue = {
    cart,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    refreshCart
  };

  return (
    <CartContext.Provider value={contextValue}>
      {children}
    </CartContext.Provider>
  );
};
