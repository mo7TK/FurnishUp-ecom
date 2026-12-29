const jwt = require("jsonwebtoken");
const User = require("../models/userModel");

const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Accès refusé, token manquant" });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ message: "Token invalide ou expiré" });
  }
  next();
};

// Le rôle est lu en base à chaque fois : un token ne suffit pas à être admin
const isAdmin = async (userId) =>
  Boolean(await User.exists({ _id: userId, role: "admin" }));

const isSelfOrAdmin = async (req, userId) =>
  req.user.userId === String(userId) || (await isAdmin(req.user.userId));

const refuser = (res) =>
  res.status(403).json({ message: "Vous n'avez pas les droits nécessaires" });

// À utiliser après verifyToken
const requireAdmin = async (req, res, next) => {
  try {
    if (!(await isAdmin(req.user.userId))) return refuser(res);
    next();
  } catch (error) {
    next(error);
  }
};

// À utiliser après verifyToken : l'utilisateur visé par l'URL, ou un admin
const requireSelfOrAdmin = (param) => async (req, res, next) => {
  try {
    if (!(await isSelfOrAdmin(req, req.params[param]))) return refuser(res);
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  verifyToken,
  requireAdmin,
  requireSelfOrAdmin,
  isAdmin,
  isSelfOrAdmin,
  refuser,
};
