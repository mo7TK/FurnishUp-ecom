const express = require("express");
const Commande = require("../models/commandeModel");
const Produit = require("../models/produitModel");
const User = require("../models/userModel");
const router = express.Router();
const {
  verifyToken,
  requireAdmin,
  isSelfOrAdmin,
  refuser,
} = require("../middleware/authMiddleware");

// Le panier est la commande "En attente" qui ne vient pas d'"Acheter maintenant"
const filtrePanier = (utilisateur) => ({
  utilisateur,
  statut: "En attente",
  achatDirect: { $ne: true },
});

const quantiteValide = (q) => Number.isInteger(q) && q >= 1;

// Renvoie un message d'erreur, ou null si le produit peut être commandé
const verifierStock = async (produitId, quantite) => {
  const produit = await Produit.findOne({ _id: String(produitId), valider: true });
  if (!produit) return "Produit indisponible";
  if (quantite > produit.quantite_disponible) {
    return `Stock insuffisant pour ${produit.nom} : ${produit.quantite_disponible} disponible(s)`;
  }
  return null;
};

// "Acheter maintenant" : commande séparée du panier
router.post("/achetermnt", verifyToken, async (req, res) => {
  try {
    const { produits } = req.body;

    if (!Array.isArray(produits) || produits.length === 0 ||
        !produits.every((p) => p?.produitId && quantiteValide(p.quantite))) {
      return res.status(400).json({ success: false, message: "Produits et quantités valides requis" });
    }

    for (const p of produits) {
      const erreur = await verifierStock(p.produitId, p.quantite);
      if (erreur) return res.status(400).json({ success: false, message: erreur });
    }

    const commande = await Commande.create({
      utilisateur: req.user.userId,
      produits: produits.map((p) => ({ produit: p.produitId, quantite: p.quantite })),
      achatDirect: true,
    });

    res.json({ success: true, commande });
  } catch (error) {
    console.error("Erreur création commande:", error);
    res.status(500).json({ success: false, message: "Erreur serveur" });
  }
});

// Ajouter un produit au panier
router.post("/ajouter", verifyToken, async (req, res) => {
  try {
    const utilisateur = req.user.userId;
    const { produitId, quantite } = req.body;

    if (!produitId || !quantiteValide(quantite)) {
      return res.status(400).json({ message: "Produit ID et quantité valide requis" });
    }

    const commande =
      (await Commande.findOne(filtrePanier(utilisateur))) ||
      new Commande({ utilisateur, produits: [] });

    const ligne = commande.produits.find((p) => p.produit.toString() === produitId);
    const quantiteTotale = (ligne?.quantite || 0) + quantite;

    const erreur = await verifierStock(produitId, quantiteTotale);
    if (erreur) return res.status(400).json({ message: erreur });

    if (ligne) {
      ligne.quantite = quantiteTotale;
    } else {
      commande.produits.push({ produit: produitId, quantite });
    }
    await commande.save();

    res.json({ message: "Produit ajouté au panier", commande });
  } catch (error) {
    console.error("Erreur lors de l'ajout au panier:", error);
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
});

// Récupérer le panier d'un utilisateur (uniquement les commandes "En attente")
router.get("/", verifyToken, async (req, res) => {
  try {
    const utilisateurId = req.user.userId;
    const commande = await Commande.findOne(filtrePanier(utilisateurId)).populate("produits.produit");
    
    if (!commande) return res.json({ produits: [] });

    // Un produit supprimé entre-temps ne doit pas casser le panier
    const panier = commande.toObject();
    panier.produits = panier.produits.filter((p) => p.produit);
    res.json(panier);
  } catch (error) {
    console.error("Erreur serveur :", error);
    res.status(500).json({ message: "Erreur serveur", error });
  }
});
  router.get("/commande", verifyToken, requireAdmin, async (req, res) => {
    try {
      const commandes = await Commande.find()
        .populate("utilisateur", "nom lastname email address") // infos client
        .populate("produits.produit"); // détail produit
  
      res.json(commandes);
    } catch (err) {
      console.error("Erreur getAllCommandes:", err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });
// Modifier la quantité d'un produit dans le panier
router.put("/modifier", verifyToken, async (req, res) => {
  try {
    const { produitId, quantite } = req.body;
    const utilisateurId = req.user.userId;

    // Validation des données
    if (!produitId || !quantiteValide(quantite)) {
      return res.status(400).json({ 
        success: false,
        message: "ID produit et quantité valide requis" 
      });
    }

    // Trouver la commande en attente de l'utilisateur
    const commande = await Commande.findOne(filtrePanier(utilisateurId)).populate("produits.produit");

    if (!commande) {
      return res.status(404).json({ 
        success: false,
        message: "Panier introuvable" 
      });
    }

    // Trouver l'index du produit dans le panier
    const produitIndex = commande.produits.findIndex(
      p => p.produit?._id.toString() === produitId
    );

    if (produitIndex === -1) {
      return res.status(404).json({ 
        success: false,
        message: "Produit non trouvé dans le panier" 
      });
    }

    // Vérifier le stock disponible
    const produit = commande.produits[produitIndex].produit;
    if (quantite > produit.quantite_disponible) {
      return res.status(400).json({ 
        success: false,
        message: "Quantité demandée supérieure au stock disponible" 
      });
    }

    // Mettre à jour la quantité
    commande.produits[produitIndex].quantite = quantite;
    await commande.save();

    // Renvoyer la commande mise à jour
    const commandeUpdated = await Commande.findById(commande._id)
      .populate("produits.produit");

    res.json({ 
      success: true,
      message: "Quantité mise à jour",
      commande: commandeUpdated
    });

  } catch (error) {
    console.error("Erreur modification quantité:", error);
    res.status(500).json({ 
      success: false,
      message: "Erreur serveur",
      error: error.message 
    });
  }
});

// Supprimer un produit du panier
router.delete("/supprimer/:produitId", verifyToken, async (req, res) => {
  try {
    const { produitId } = req.params;
    const utilisateurId = req.user.userId;
    
    // Trouver la commande en attente de l'utilisateur
    let commande = await Commande.findOne(filtrePanier(utilisateurId));
    
    if (!commande) {
      return res.status(404).json({ message: "Commande introuvable" });
    }
    
    // Filtrer le produit à supprimer
    commande.produits = commande.produits.filter(p => p.produit.toString() !== produitId);
    
    // Si le panier est vide après suppression, supprimer la commande
    if (commande.produits.length === 0) {
      await Commande.findByIdAndDelete(commande._id);
      return res.json({ message: "Dernier produit supprimé, commande annulée" });
    }
    
    // Sinon, sauvegarder la commande mise à jour
    await commande.save();
    
    res.json({ 
      message: "Produit supprimé du panier", 
      commande 
    });
    
  } catch (error) {
    console.error("Erreur suppression produit:", error);
    res.status(500).json({ 
      message: "Erreur serveur", 
      error: error.message 
    });
  }
});
// Vider complètement le panier (sans toucher aux commandes déjà passées)
router.delete("/vider", verifyToken, async (req, res) => {
  try {
    await Commande.deleteMany(filtrePanier(req.user.userId));
    res.json({ message: "Panier vidé", commande: { produits: [] } });
  } catch (error) {
    res.status(500).json({ message: "Erreur serveur", error });
  }
});

// Retire les quantités du stock. Tout ou rien : renvoie le nom du produit manquant, ou null.
const retirerDuStock = async (lignes) => {
  const retirees = [];
  const remettre = () =>
    Promise.all(
      retirees.map((l) =>
        Produit.updateOne({ _id: l.produit._id }, { $inc: { quantite_disponible: l.quantite } })
      )
    );

  try {
    for (const ligne of lignes) {
      const { modifiedCount } = await Produit.updateOne(
        { _id: ligne.produit._id, quantite_disponible: { $gte: ligne.quantite } },
        { $inc: { quantite_disponible: -ligne.quantite } }
      );
      if (modifiedCount === 0) {
        await remettre();
        return ligne.produit.nom;
      }
      retirees.push(ligne);
    }
    return null;
  } catch (error) {
    await remettre();
    throw error;
  }
};

// Confirmer une commande
router.post("/confirmer", verifyToken, async (req, res) => {
  try {
    const { commandeId, shippingAddress } = req.body;
    const { address1, city, zip, country } = shippingAddress || {};

    if (!commandeId || !address1 || !city || !zip || !country) {
      return res.status(400).json({ success: false, message: "Commande et adresse complète requises" });
    }

    const filtre = { _id: String(commandeId), utilisateur: req.user.userId, statut: "En attente" };
    const commande = await Commande.findOne(filtre).populate("produits.produit");

    if (!commande) {
      return res.status(404).json({ success: false, message: "Commande non trouvée" });
    }
    if (commande.produits.length === 0 || commande.produits.some((p) => !p.produit)) {
      return res.status(400).json({ success: false, message: "Un produit de la commande n'est plus disponible" });
    }

    // Changement de statut atomique : un double clic ne retire pas le stock deux fois
    const { modifiedCount } = await Commande.updateOne(filtre, {
      statut: "Confirmée",
      lieu: `${address1}, ${city}, ${zip}, ${country}`,
      total: commande.produits.reduce((acc, p) => acc + p.produit.prix * p.quantite, 0),
    });
    if (modifiedCount === 0) {
      return res.status(409).json({ success: false, message: "Commande déjà confirmée" });
    }

    const annuler = () => Commande.updateOne({ _id: commande._id }, { statut: "En attente" });
    let produitManquant;
    try {
      produitManquant = await retirerDuStock(commande.produits);
    } catch (error) {
      await annuler();
      throw error;
    }
    if (produitManquant) {
      await annuler();
      return res.status(400).json({ success: false, message: `Stock insuffisant pour ${produitManquant}` });
    }

    res.json({
      success: true,
      commande: await Commande.findById(commande._id).populate("produits.produit"),
    });
  } catch (error) {
    console.error("Erreur confirmation commande:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// Récupérer les commandes confirmées/envoyées d'un utilisateur
router.get("/cmdconfirmer", verifyToken, async (req, res) => {
  try {
    const commandes = await Commande.find({
      utilisateur: req.user.userId,
      statut: { $in: ["Confirmée", "Envoyée"] }
    }).populate("produits.produit");
    
    res.json(commandes);
  } catch (error) {
    console.error("Erreur:", error);
    res.status(500).json({ message: "Erreur serveur" });
  }
});


///// recuperer commandes confirmees d'un vendeur
router.get("/cmdconfirmervendeur", verifyToken, async (req, res) => {
  try {
    const mesProduits = await Produit.find({ vendeur_id: req.user.userId }).distinct("_id");
    const commandes = await Commande.find({
      statut: { $in: ["Confirmée", "Envoyée"] },
      "produits.produit": { $in: mesProduits }
    })
    .select("-total") // total de toute la commande, autres vendeurs compris
    .populate("utilisateur", "nom lastname")
    .populate({
      path: "produits.produit",
      populate: {
        path: "vendeur_id",
        select: "nom lastname"
      }
    });

    // Ne montrer au vendeur que ses propres lignes
    res.json(commandes.map((commande) => ({
      ...commande.toObject(),
      produits: commande.toObject().produits.filter(
        (p) => p.produit?.vendeur_id?._id.toString() === req.user.userId
      ),
    })));
  } catch (error) {
    console.error("Erreur:", error);
    res.status(500).json({ message: "Erreur serveur" });
  }
});


// Marquer un produit comme envoyé
router.put("/produit/envoyer/:commandeId/:produitId", verifyToken, async (req, res) => {
  try {
    const { commandeId, produitId } = req.params;
    
    const commande = await Commande.findById(commandeId);
    if (!commande) {
      return res.status(404).json({ message: "Commande introuvable" });
    }

    // Trouver le produit dans la commande
    const produit = commande.produits.find(
      p => p.produit.toString() === produitId
    );
    
    if (!produit) {
      return res.status(404).json({ message: "Produit non trouvé dans la commande" });
    }

    const article = await Produit.findById(produitId).select("vendeur_id");
    if (!article || !(await isSelfOrAdmin(req, article.vendeur_id))) return refuser(res);
    if (commande.statut === "En attente") {
      return res.status(400).json({ message: "Commande pas encore confirmée" });
    }

    // Mettre à jour le statut d'envoi
    produit.envoyer = true;
    await commande.save();

    // Vérifier si tous les produits sont envoyés pour mettre à jour le statut global
    const tousEnvoyes = commande.produits.every(p => p.envoyer);
    if (tousEnvoyes) {
      commande.statut = "Envoyée";
      await commande.save();
    }

    res.json({ 
      success: true,
      message: "Produit marqué comme envoyé",
      statut: commande.statut
    });
    
  } catch (error) {
    console.error("Erreur marquage produit envoyé:", error);
    res.status(500).json({ 
      success: false,
      message: "Erreur serveur",
      error: error.message 
    });
  }
});


const idsAdmins = async () =>
  (await User.find({ role: "admin" }).distinct("_id")).map(String);

// Route pour calculer le profit de l'admin
router.get("/profit-admin", verifyToken, requireAdmin, async (req, res) => {
  try {
    const adminIds = await idsAdmins();
    const commandes = await Commande.find({ statut: "Confirmée" })
      .populate({
        path: "produits.produit",
        select: "vendeur_id prix" // Optimisation: ne récupérer que les champs nécessaires
      });

    let totalProfit = 0;

    for (const commande of commandes) {
      for (const item of commande.produits) {
        const produit = item.produit;
        // Vérification robuste
        if (adminIds.includes(produit?.vendeur_id?.toString())) {
          totalProfit += (produit.prix || 0) * (item.quantite || 0);
        }
      }
    }

    res.json({ profitAdmin: totalProfit });
  } catch (error) {
    console.error("Erreur calcul profit admin:", error);
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
});

// Route pour calculer les 5% des autres vendeurs
router.get("/profit-autres", verifyToken, requireAdmin, async (req, res) => {
  try {
    const adminIds = await idsAdmins();
    const commandes = await Commande.find({ statut: "Confirmée" })
      .populate({
        path: "produits.produit",
        select: "vendeur_id prix" // Optimisation: ne récupérer que les champs nécessaires
      });

    let totalAutres = 0;
    let commission = 0;

    for (const commande of commandes) {
      for (const item of commande.produits) {
        const produit = item.produit;
        // Vérification robuste
        if (produit?.vendeur_id && !adminIds.includes(produit.vendeur_id.toString())) {
          const montant = (produit.prix || 0) * (item.quantite || 0);
          totalAutres += montant;
          commission += montant * 0.05;
        }
      }
    }

    res.json({ 
      commission: parseFloat(commission.toFixed(2)), 
      totalAutres: parseFloat(totalAutres.toFixed(2)) 
    });
  } catch (error) {
    console.error("Erreur calcul profit autres:", error);
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
});


// Route pour récupérer les statistiques du dashboard
router.get("/com/stats", verifyToken, requireAdmin, async (req, res) => {
  try {
    const commandesEnAttente = await Commande.countDocuments({ statut: "En attente" });
    const totalCommandes = await Commande.countDocuments(); // Total de toutes les commandes
    res.json({ commandesEnAttente, totalCommandes });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

module.exports = router;
