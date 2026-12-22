import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.vue";

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
  login: vi.fn(),
  restore: vi.fn(),
  signOut: vi.fn(),
  clearSession: vi.fn(),
}));
vi.mock("./auth", () => ({
  localMode: false,
  neonMode: true,
  registrationEnabled: true,
  authClient: null,
  neonRegister: mocks.register,
  neonSignIn: mocks.login,
  neonRestore: mocks.restore,
  neonSignOut: mocks.signOut,
  clearNeonSession: mocks.clearSession,
}));
vi.mock("./TaskDashboard.vue", () => ({ default: { template: '<div data-testid="private-dashboard">Tarefas privadas</div>' } }));

const user = { id: "user-1", email: "user@example.test" };
const password = "long-example-password";
function failure(status: number) {
  return Object.assign(new Error("sensitive provider details"), { status });
}

async function fillAndSubmit(wrapper: ReturnType<typeof mount>, email = user.email, secret = password) {
  await wrapper.find("#login-email").setValue(email);
  await wrapper.find("#login-password").setValue(secret);
  await wrapper.find("form").trigger("submit");
  await flushPromises();
}

describe("independent authentication form", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.restore.mockResolvedValue(null);
    mocks.login.mockResolvedValue(user);
    mocks.register.mockResolvedValue({ data: user });
    mocks.signOut.mockResolvedValue(undefined);
  });

  it("validates empty fields before calling the API", async () => {
    const wrapper = mount(App);
    await flushPromises();
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Informe seu e-mail.");
    expect(wrapper.text()).toContain("Informe sua senha.");
    expect(wrapper.get("#login-email").attributes("aria-invalid")).toBe("true");
    expect(mocks.login).not.toHaveBeenCalled();
    expect(mocks.register).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("validates e-mail format and password length during registration", async () => {
    const wrapper = mount(App);
    await flushPromises();
    await wrapper.get('button[type="button"]').trigger("click");
    expect(wrapper.text()).toContain("Use pelo menos 12 caracteres.");
    await fillAndSubmit(wrapper, "email-invalido", "curta");
    expect(wrapper.text()).toContain("Informe um e-mail válido.");
    expect(wrapper.text()).toContain("A senha deve ter pelo menos 12 caracteres.");
    expect(mocks.register).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("shows invalid credential feedback without provider details", async () => {
    mocks.login.mockRejectedValue(failure(401));
    const wrapper = mount(App);
    await flushPromises();
    await fillAndSubmit(wrapper);
    expect(wrapper.text()).toContain("E-mail ou senha inválidos.");
    expect(wrapper.text()).not.toContain("sensitive provider details");
    expect(wrapper.find('[data-testid="private-dashboard"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("reports a duplicate registration and does not attempt login", async () => {
    mocks.register.mockRejectedValue(failure(409));
    const wrapper = mount(App);
    await flushPromises();
    await wrapper.get('button[type="button"]').trigger("click");
    await fillAndSubmit(wrapper);
    expect(wrapper.text()).toContain("Não foi possível cadastrar este e-mail.");
    expect(mocks.login).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Já tenho conta");
    wrapper.unmount();
  });

  it("shows loading feedback and blocks duplicate submissions", async () => {
    let resolveLogin!: (value: typeof user) => void;
    mocks.login.mockImplementationOnce(() => new Promise(done => { resolveLogin = done; }));
    const wrapper = mount(App);
    await flushPromises();
    await wrapper.find("#login-email").setValue(user.email);
    await wrapper.find("#login-password").setValue(password);
    await wrapper.find("form").trigger("submit");
    const submit = wrapper.get('button[type="submit"]');
    expect(submit.attributes("disabled")).toBeDefined();
    expect(submit.text()).toBe("Entrando...");
    await wrapper.find("form").trigger("submit");
    expect(mocks.login).toHaveBeenCalledOnce();
    resolveLogin(user);
    await flushPromises();
    expect(wrapper.find('[data-testid="private-dashboard"]').exists()).toBe(true);
    wrapper.unmount();
  });

  it("registers, signs in automatically and confirms account creation", async () => {
    const wrapper = mount(App);
    await flushPromises();
    await wrapper.get('button[type="button"]').trigger("click");
    await fillAndSubmit(wrapper);
    expect(mocks.register).toHaveBeenCalledExactlyOnceWith(user.email, password);
    expect(mocks.login).toHaveBeenCalledExactlyOnceWith(user.email, password);
    expect(wrapper.find('[data-testid="private-dashboard"]').exists()).toBe(true);
    expect(wrapper.text()).toContain("Conta criada com sucesso.");
    expect(wrapper.find("form").exists()).toBe(false);
    wrapper.unmount();
  });

  it("restores a persisted session after reload", async () => {
    mocks.restore.mockResolvedValue(user);
    const wrapper = mount(App);
    await flushPromises();
    expect(wrapper.find('[data-testid="private-dashboard"]').exists()).toBe(true);
    expect(wrapper.find("form").exists()).toBe(false);
    wrapper.unmount();
  });
});
