const express = require("express");
const Produit = require("../models/produitModel");
const upload = require("../middleware/upload");
const User = require("../models/userModel");
const {
  verifyToken,
  requireAdmin,
  requireSelfOrAdmin,
  isAdmin,
  isSelfOrAdmin,
  refuser,
} = require("../middleware/authMiddleware");

const router = express.Router();

const idsAdmins = () => User.find({ role: "admin" }).distinct("_id");

const echapperRegex = (texte) => texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Seuls champs qu'un vendeur peut modifier (ni "valider", ni "vendeur_id")
const CHAMPS_MODIFIABLES = [
  "nom", "description", "prix", "prixReduction", "categorie",
  "couleur", "materiau", "etat", "quantite_disponible",
];

// obtenir tt les ms qui ne sont pas de ladmin
router.get("/all", async (req, res) => {
  try {
    const produits = await Produit.find({
      valider: true,
      vendeur_id: { $nin: await idsAdmins() }
    });
    res.json(produits);
  } catch (error) {
    res.status(500).json({ message: "Erreur serveur", error });
  }
});

// Obtenir tous les produits d'un administrateur
router.get("/", async (req, res) => {
  try {
    const produits = await Produit.find({ vendeur_id: { $in: await idsAdmins() } });
    res.json(produits);
  } catch (error) {
    res.status(500).json({ message: "Erreur serveur", error });
  }
});

// Obtenir tous les produits selon la categorie
router.get("/categorie", async (req, res) => {
  try {
    const { q } = req.query; // Récupérer la catégorie depuis la requête
    if (typeof q !== "string" || !q) {
      return res.status(400).json({ message: "Catégorie requise" });
    }

    const produits = await Produit.find({ categorie: q, valider: true });
    res.json(produits);
  } catch (error) {
    res.status(500).json({ message: "Erreur serveur", error });
  }
});

// Route pour rechercher des produits
router.get("/recherche", async (req, res) => {
    try {
      const query = req.query.q;
      if (typeof query !== "string" || !query) {
        return res.status(400).json({ message: "Veuillez fournir un terme de recherche." });
      }
  
      // Recherche dans MongoDB
      const produits = await Produit.find({
        nom: { $regex: echapperRegex(query), $options: "i" }, 
        valider: true      // Recherche insensible à la casse
      });
  
      res.json(produits);
    } catch (error) {
      console.error("Erreur de recherche :", error);
      res.status(500).json({ message: "Erreur interne du serveur" });
    }
  });

  //ajouter un commentaire

  router.post("/:id/comment", verifyToken, async (req, res) => {
    try {
        const { commentaire, note } = req.body;
        const produitId = req.params.id;
        const userId = req.user.userId; // Récupère l'ID de l'utilisateur depuis le token

        const produit = await Produit.findById(produitId);
        if (!produit) {
            return res.status(404).json({ message: "Produit non trouvé" });
        }

        const auteur = await User.findById(userId).select("nom");
        if (!auteur) {
            return res.status(401).json({ message: "Utilisateur introuvable" });
        }

        produit.commentaires.push({
            utilisateur_id: userId,
            nom_utilisateur: auteur.nom,
            commentaire,
            note,
            date: new Date()
        });

        await produit.save();
        res.status(201).json({ message: "Commentaire ajouté avec succès !" });
    } catch (error) {
        res.status(500).json({ message: "Erreur serveur" });
    }
});

// Route pour récupérer les produits vendus par l'utilisateur
router.get("/user/:userId", verifyToken, async (req, res) => {
  try {
    const userId = req.params.userId; // L'ID de l'utilisateur depuis l'URL

    // Trouver tous les produits dont le vendeur est l'utilisateur spécifié
    const produits = await Produit.find({ vendeur_id: userId, valider: true });


    res.json(produits); // Retourner les produits trouvés
  } catch (error) {
    console.error("Erreur lors de la récupération des produits:", error);
    res.status(500).json({ message: "Erreur serveur lors de la récupération des produits." });
  }
});

// Route pour récupérer les produits pas encore valide par l'utilisateur 
router.get("/nnvalide/user/:userId", verifyToken, requireSelfOrAdmin("userId"), async (req, res) => {
  try {
    const userId = req.params.userId; // L'ID de l'utilisateur depuis l'URL

    // Trouver tous les produits dont le vendeur est l'utilisateur spécifié
    const produits = await Produit.find({ vendeur_id: userId, valider: false });


    res.json(produits); // Retourner les produits trouvés
  } catch (error) {
    console.error("Erreur lors de la récupération des produits:", error);
    res.status(500).json({ message: "Erreur serveur lors de la récupération des produits." });
  }
});


// Route pour récupérer tout les produits pas encore valide 
router.get("/nnvalide/user", verifyToken, requireAdmin, async (req, res) => {
  try {
    const produits = await Produit.find({  valider: false });
    res.json(produits); // Retourner les produits trouvés
  } catch (error) {
    console.error("Erreur lors de la récupération des produits:", error);
    res.status(500).json({ message: "Erreur serveur lors de la récupération des produits." });
  }
});

// Ajouter un produit avec upload d'images
router.post("/", verifyToken, upload.array("images", 4), async (req, res) => {
  try {
    const {
      nom,
      description,
      prixReduction,
      prix,
      categorie,
      dimensions,
      couleur,
      materiau,
      etat,
      quantite_disponible,
    } = req.body;
    const images = req.files.map(upload.cheminPublic);

    const userId = req.user.userId;

    const produit = new Produit({
      nom,
      description,
      prixReduction,
      prix,
      categorie,
      dimensions: JSON.parse(dimensions), // Convertir en objet si envoyé en JSON
      couleur,
      materiau,
      etat,
      quantite_disponible,
      vendeur_id: userId,
      images,
      commentaires: [],
      valider: await isAdmin(userId) // Les produits d'un admin sont validés d'office
    });

    await produit.save();
    res
      .status(201)
      .json({ message: "Produit ajouté avec succès", produit: produit });
  } catch (error) {
    console.error("Erreur lors de l'ajout du produit :", error);
    res.status(500).json({ message: "Erreur serveur", error });
  }
});

// Obtenir tous les produits d'un vendeur spécifique
router.get("/vendeur/:vendeurId", async (req, res) => {
  try {
    const produits = await Produit.find({ vendeur_id: req.params.vendeurId ,valider: true});
    res.json(produits);
  } catch (error) {
    res.status(500).json({ message: "Erreur serveur", error });
  }
});

// Supprimer un produit
router.delete("/:id", verifyToken, async (req, res) => {
  try {
    const produit = await Produit.findById(req.params.id);
    if (!produit) return res.status(404).json({ message: "Produit non trouvé" });
    if (!(await isSelfOrAdmin(req, produit.vendeur_id))) return refuser(res);

    await produit.deleteOne();
    res.json({ message: "Produit supprimé" });
  } catch (error) {
    res.status(500).json({ message: "Erreur serveur", error });
  }
});

// Mettre à jour un produit
router.put("/:id", verifyToken, async (req, res, next) => {
  // Droits vérifiés avant d'enregistrer le moindre fichier
  try {
    req.produit = await Produit.findById(req.params.id);
    if (!req.produit) return res.status(404).json({ message: "Produit non trouvé" });
    if (!(await isSelfOrAdmin(req, req.produit.vendeur_id))) return refuser(res);
    next();
  } catch (error) {
    next(error);
  }
}, upload.array("images", 4), async (req, res) => {
  try {
    const { produit } = req;

    for (const champ of CHAMPS_MODIFIABLES) {
      if (req.body[champ] !== undefined) produit[champ] = req.body[champ];
    }
    if (req.body.dimensions) {
      produit.dimensions = JSON.parse(req.body.dimensions);
    }

    // Images conservées (parmi celles du produit) puis nouvelles images
    const conservees = req.body.existingImages
      ? JSON.parse(req.body.existingImages).filter((img) => produit.images.includes(img))
      : [];
    produit.images = [...conservees, ...(req.files || []).map(upload.cheminPublic)];

    await produit.save();

    res.json({ message: "Produit mis à jour avec succès", produit });
  } catch (error) {
    console.error("Erreur lors de la mise à jour du produit :", error);
    res.status(500).json({ message: "Erreur serveur", error });
  }
});

// Route pour récupérer les statistiques du dashboard
router.get("/pro/stats", verifyToken, requireAdmin, async (req, res) => {
  try {
    const produitsAValider = await Produit.countDocuments({ valider: false });
    const totalProduits = await Produit.countDocuments(); // Total de tous les produits
    res.json({ produitsAValider, totalProduits });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// Valider un produit
router.put("/valider/:id", verifyToken, requireAdmin, async (req, res) => {
  try {
    const produit = await Produit.findById(req.params.id);
    if (!produit) {
      return res.status(404).json({ message: "Produit introuvable" });
    }

    produit.valider = true;
    await produit.save();

    res.status(200).json({ success: true, message: "Produit validé avec succès", produit });
  } catch (error) {
    console.error("Erreur de validation :", error);
    res.status(500).json({ message: "Erreur serveur" });
  }
});

// Route pour récupérer tous les commentaires d'un utilisateur spécifique
router.get("/commentaires-par-utilisateur/:userId", verifyToken, requireSelfOrAdmin("userId"), async (req, res) => {
  try {
    const userId = req.params.userId;
    
    // Trouver tous les produits qui ont des commentaires de cet utilisateur
    const produitsAvecCommentaires = await Produit.find({
      "commentaires.utilisateur_id": userId
    });

    // Filtrer pour ne garder que les commentaires de cet utilisateur
    const result = produitsAvecCommentaires.map(produit => {
      return {
        ...produit._doc,
        commentaires: produit.commentaires.filter(c => c.utilisateur_id?.toString() === userId)
      };
    });

    res.json(result);
  } catch (error) {
    console.error("Erreur lors de la récupération des commentaires:", error);
    res.status(500).json({ message: "Erreur serveur" });
  }
});


// Route pour supprimer un commentaire
router.delete("/:produitId/comment/:commentId", verifyToken, async (req, res) => {
  try {
    const { produitId, commentId } = req.params;
    const userId = req.user.userId; // ID de l'utilisateur connecté

    // Trouver le produit
    const produit = await Produit.findById(produitId);
    if (!produit) {
      return res.status(404).json({ message: "Produit non trouvé" });
    }

    // Trouver le commentaire
    const commentaireIndex = produit.commentaires.findIndex(
      c => c._id.toString() === commentId
    );

    if (commentaireIndex === -1) {
      return res.status(404).json({ message: "Commentaire non trouvé" });
    }

    const commentaire = produit.commentaires[commentaireIndex];

    // Vérifier les droits (soit l'auteur du commentaire, soit l'admin)
    if (!(await isSelfOrAdmin(req, commentaire.utilisateur_id))) {
      return res.status(403).json({ 
        message: "Vous n'avez pas les droits pour supprimer ce commentaire" 
      });
    }

    // Supprimer le commentaire
    produit.commentaires.splice(commentaireIndex, 1);
    await produit.save();

    res.status(200).json({ message: "Commentaire supprimé avec succès" });
  } catch (error) {
    console.error("Erreur lors de la suppression du commentaire:", error);
    res.status(500).json({ message: "Erreur serveur" });
  }
});


module.exports = router;
