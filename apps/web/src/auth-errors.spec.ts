import { describe, expect, it } from "vitest";
import { authFailureMessage } from "./auth-errors";

function failure(status: number) {
  return Object.assign(new Error("sensitive provider details"), { status });
}

describe("authentication failure messages", () => {
  it("maps invalid credentials without exposing provider details", () => {
    const message = authFailureMessage(failure(401), "login");
    expect(message).toBe("E-mail ou senha inválidos.");
    expect(message).not.toContain("sensitive");
  });

  it("does not confirm whether a registration e-mail exists", () => {
    const message = authFailureMessage(failure(409), "register");
    expect(message).toContain("Se ele já estiver em uso");
    expect(message).not.toContain("sensitive");
  });

  it.each([
    [429, "Muitas tentativas."],
    [503, "temporariamente indisponível"],
    [502, "temporariamente indisponível"],
    [504, "temporariamente indisponível"],
  ])("maps HTTP %s to actionable feedback", (status, expected) => {
    expect(authFailureMessage(failure(status), "login")).toContain(expected);
    expect(authFailureMessage(failure(status), "register")).toContain(expected);
  });

  it("maps transport failures to a connection message", () => {
    expect(authFailureMessage(new TypeError("fetch failed"), "login")).toContain("Não foi possível conectar.");
  });

  it("uses generic fallbacks for unexpected responses", () => {
    expect(authFailureMessage(failure(500), "login")).toBe("Não foi possível entrar. Tente novamente.");
    expect(authFailureMessage(failure(500), "register")).toBe("Não foi possível criar a conta. Tente novamente.");
  });
});
