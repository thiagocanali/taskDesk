type AuthAction = "login" | "register";

const CONNECTION_MESSAGE = "Não foi possível conectar. Verifique sua conexão e tente novamente.";
const UNAVAILABLE_MESSAGE = "O acesso está temporariamente indisponível. Tente novamente em instantes.";
const THROTTLED_MESSAGE = "Muitas tentativas. Aguarde alguns minutos e tente novamente.";

function statusOf(error: unknown): number | null {
  if (typeof error !== "object" || error === null || !("status" in error)) return null;
  return typeof error.status === "number" ? error.status : null;
}

export function authFailureMessage(error: unknown, action: AuthAction): string {
  const status = statusOf(error);
  if (status === null) return CONNECTION_MESSAGE;
  if (status === 429) return THROTTLED_MESSAGE;
  if (status === 503 || status === 502 || status === 504) return UNAVAILABLE_MESSAGE;
  if (action === "register") {
    if (status === 409) return "Não foi possível cadastrar este e-mail. Se ele já estiver em uso, entre com sua conta.";
    if (status === 403) return "O cadastro de contas está indisponível no momento.";
    if (status === 400) return "Confira os dados informados. A senha deve ter pelo menos 12 caracteres.";
    return "Não foi possível criar a conta. Tente novamente.";
  }
  if (status === 401 || status === 400) return "E-mail ou senha inválidos.";
  return "Não foi possível entrar. Tente novamente.";
}
