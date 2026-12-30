![FurnishUp, achetez et vendez vos meubles en ligne](docs/banniere.png)

# FurnishUp

Application web e-commerce dédiée au mobilier. Les utilisateurs achètent des meubles, mettent les leurs en vente et suivent leurs commandes. Un administrateur valide les annonces et pilote l'activité depuis un tableau de bord.

Ce projet a été réalisé en 2024 dans le cadre d'un projet universitaire.

## Fonctionnalités

**Acheteurs**
- Catalogue par catégorie, recherche et fiches produit avec avis
- Panier conservé avant la connexion, puis fusionné avec celui du compte
- Commande en trois étapes : adresse, paiement (simulé), récapitulatif
- Assistant conversationnel qui recherche des produits en langage naturel

**Vendeurs**
- Mise en vente avec photos, modification et suppression des annonces
- Suivi des ventes et de l'expédition, article par article

**Administrateurs**
- Validation des annonces avant publication
- Tableau de bord : revenus, commissions, commandes, utilisateurs
- Gestion des utilisateurs et modération des avis

## Technologies

| Partie | Outils |
| --- | --- |
| Frontend | React 18, React Router, MUI, Ant Design, Recharts, React Hook Form, Yup |
| Backend | Node.js, Express, Mongoose, JWT, bcrypt, Multer |
| Base de données | MongoDB |
| Assistant | API Google Gemini |

## Points techniques

- **Droits d'accès** : les rôles sont vérifiés par l'API à chaque requête, et chacun ne peut modifier que ses propres annonces et commandes.
- **Stock** : il est réservé de façon atomique à la confirmation. Si un article manque, toute la commande est annulée et le stock rétabli.
- **Assistant** : le modèle ne choisit que des filtres prédéfinis. L'API construit elle-même la requête, limitée aux produits publiés.
- **Protection de l'API** : nombre de tentatives de connexion limité, types d'images contrôlés à l'envoi, secrets fournis par l'environnement.

## Structure

```
backend/
  config/       Connexion à MongoDB
  middleware/   Authentification, envoi d'images, limitation des requêtes
  models/       Utilisateur, produit, commande
  routes/       Points d'entrée de l'API
  scripts/      Création d'un administrateur
  uploads/      Images des produits
frontend/
  public/       Fichiers statiques
  src/
    components/ Composants réutilisables et thème
    pages/      Pages de l'application
    api.js      Appels à l'API
```

## Installation

Prérequis : Node.js 18 ou plus récent, et une base MongoDB locale ou distante.

```bash
git clone https://github.com/mo7TK/FurnishUp-web.git
cd FurnishUp-web
```

### Backend

Créer un fichier `backend/.env` :

| Variable | Rôle | Obligatoire |
| --- | --- | --- |
| `MONGO_URI` | Adresse de la base MongoDB | Oui |
| `JWT_SECRET` | Longue valeur aléatoire qui signe les sessions | Oui |
| `GEMINI_API_KEY` | Clé de l'API Gemini pour l'assistant | Non |
| `PORT` | Port de l'API, 5005 par défaut | Non |

```bash
cd backend
npm install
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm start
```

L'application s'ouvre sur `http://localhost:3000`. Pour utiliser une autre API que `http://localhost:5005`, définir `REACT_APP_API_URL` dans `frontend/.env`.

### Compte administrateur

Créer un compte depuis l'application, puis lui donner le rôle :

```bash
cd backend
npm run make-admin -- email@exemple.com
```

## Tests

```bash
cd frontend
npm test
```

## Équipe

Projet universitaire réalisé en 2024 par :

- Mohammed Trad Khodja
- Rima Smail
- Anis Taliouine
- Massinissa Yahiaoui
- Lyna Tiab
