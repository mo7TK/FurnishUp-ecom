const express = require("express");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const Produit = require("../models/produitModel");
const { chatbotLimiter } = require("../middleware/rateLimit");

const router = express.Router();

const MODELE = process.env.GEMINI_MODEL || "gemini-flash-latest";
const LONGUEUR_MAX = 500;
const CATEGORIES = [
  "Salon", "Cuisine", "Salle de bains", "Rangement",
  "Exterieur", "Chambre", "Bureau", "Decoration",
];
const TRIS = {
  prix_croissant: { prix: 1 },
  prix_decroissant: { prix: -1 },
  recent: { date_ajout: -1 },
};

const CONTEXTE = `Tu es l'assistant du site e-commerce FurnishUp, qui vend des meubles pour la maison.

Fonctionnement du site :
- Pour acheter : l'utilisateur consulte les produits, les ajoute au panier puis paie, ou clique sur "Acheter maintenant". Il doit être connecté et fournir une adresse de livraison.
- Pour vendre : l'utilisateur ajoute un produit depuis son profil (catégorie, prix, état, etc.). Un administrateur le valide avant qu'il soit visible.

Réponds UNIQUEMENT avec un objet JSON, dans l'une de ces formes :
1. Question sur le site : {"type":"reponse","texte":"..."}
2. Recherche de produits : {"type":"recherche","filtres":{...}}
3. Nombre de produits : {"type":"compte","filtres":{...}}

Filtres possibles, tous facultatifs :
- categorie : ${CATEGORIES.join(", ")}
- motCle : un mot du nom ou de la description (ex : "canapé")
- couleur, materiau : texte
- etat : "Neuf" ou "Occasion"
- prixMin, prixMax : nombres
- tri : ${Object.keys(TRIS).join(", ")}

Si la question est sans rapport avec FurnishUp ou les meubles, refuse poliment avec la forme 1.`;

const contient = (texte) => ({
  $regex: texte.slice(0, 50).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  $options: "i",
});
const estTexte = (v) => typeof v === "string" && v.trim() !== "";

// L'IA ne choisit que des filtres : la requête est toujours construite ici,
// et ne peut lire que les produits validés.
const construireFiltre = (filtres) => {
  const f = filtres && typeof filtres === "object" ? filtres : {};
  const filtre = { valider: true };

  if (CATEGORIES.includes(f.categorie)) filtre.categorie = f.categorie;
  if (["Neuf", "Occasion"].includes(f.etat)) filtre.etat = f.etat;
  if (estTexte(f.couleur)) filtre.couleur = contient(f.couleur);
  if (estTexte(f.materiau)) filtre.materiau = contient(f.materiau);
  if (estTexte(f.motCle)) {
    filtre.$or = [{ nom: contient(f.motCle) }, { description: contient(f.motCle) }];
  }
  if (Number.isFinite(f.prixMin)) filtre.prix = { ...filtre.prix, $gte: f.prixMin };
  if (Number.isFinite(f.prixMax)) filtre.prix = { ...filtre.prix, $lte: f.prixMax };

  return filtre;
};

const repondre = async (demande) => {
  if (demande?.type === "recherche") {
    const tri = Object.hasOwn(TRIS, demande.filtres?.tri) ? TRIS[demande.filtres.tri] : {};
    const products = await Produit.find(construireFiltre(demande.filtres)).sort(tri).limit(3);

    if (products.length === 0) {
      return { answer: "Désolé, je n'ai trouvé aucun produit correspondant à votre demande." };
    }
    return {
      answer: products.length === 1 ? "Voici le produit trouvé :" : "Voici quelques produits :",
      products,
    };
  }

  if (demande?.type === "compte") {
    const nombre = await Produit.countDocuments(construireFiltre(demande.filtres));
    return {
      answer: nombre === 0
        ? "Désolé, aucun produit trouvé."
        : `Il y a ${nombre} produit(s) correspondant(s) à votre demande.`,
    };
  }

  if (demande?.type === "reponse" && estTexte(demande.texte)) {
    return { answer: demande.texte };
  }

  return { answer: "Désolé, je n'ai pas pu traiter votre demande correctement." };
};

router.post("/", chatbotLimiter, async (req, res) => {
  const question = req.body.message;
  if (!estTexte(question) || question.length > LONGUEUR_MAX) {
    return res.status(400).json({ error: `Question requise (${LONGUEUR_MAX} caractères maximum)` });
  }
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: "Chatbot indisponible" });
  }

  try {
    const model = new GoogleGenerativeAI(process.env.GEMINI_API_KEY).getGenerativeModel({
      model: MODELE,
      systemInstruction: CONTEXTE,
      generationConfig: { responseMimeType: "application/json" },
    });
    const result = await model.generateContent(question);
    res.json(await repondre(JSON.parse(result.response.text())));
  } catch (error) {
    console.error("Erreur chatbot :", error.message);
    if (error.status === 429) {
      return res.status(429).json({ error: "Trop de requêtes, réessayez plus tard." });
    }
    res.status(500).json({ error: "Erreur lors de la réponse du chatbot" });
  }
});

module.exports = router;
module.exports.repondre = repondre;
module.exports.construireFiltre = construireFiltre;
