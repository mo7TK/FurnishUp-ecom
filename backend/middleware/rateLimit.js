const { rateLimit } = require("express-rate-limit");

const limiter = (minutes, limit) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Trop de requêtes, réessayez plus tard." },
  });

module.exports = {
  authLimiter: limiter(15, 30),
  chatbotLimiter: limiter(1, 10),
};
