import { ipKeyGenerator, rateLimit } from "express-rate-limit";

function createLimiter({ windowMs, limit, message, keyGenerator }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    ...(keyGenerator ? { keyGenerator } : {}),
    handler(request, response) {
      response.status(429).json({ error: message });
    }
  });
}

// Endpoints publicos de cadastro: protege contra e-mail bombing e abuso de cota
export const signupCodeRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: "Muitas solicitacoes de codigo. Tente novamente em alguns minutos."
});

export const completeSignupRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Muitas tentativas de cadastro. Tente novamente em alguns minutos."
});

// Chat IA: limita chamadas ao webhook externo (N8N/LLM) por usuario autenticado
export const chatMessageRateLimiter = createLimiter({
  windowMs: 5 * 60 * 1000,
  limit: 20,
  keyGenerator: (request) => request.user?.uid || ipKeyGenerator(request.ip || ""),
  message: "Muitas mensagens enviadas em pouco tempo. Aguarde alguns instantes."
});
