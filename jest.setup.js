// Variáveis de ambiente necessárias para os módulos que o Jest carrega
// (src/config/env.ts valida isso no momento do import e lança erro se faltar).
process.env.EXPO_PUBLIC_API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'https://api.mercado.test';
