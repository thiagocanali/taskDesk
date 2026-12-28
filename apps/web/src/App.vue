<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import type { Session } from "@supabase/supabase-js";
import { authClient, localMode, neonMode, registrationEnabled, neonSignIn, neonSignOut, neonRegister, neonRestore, clearNeonSession } from "./auth";
import { authFailureMessage } from "./auth-errors";
import TaskDashboard from "./TaskDashboard.vue";

interface FieldErrors { email: string; password: string; }
type NeonUser = { id: string; email: string };

const session = ref<Session | null>(null);
const loading = ref(Boolean(authClient) || neonMode);
const neonUser = ref<NeonUser | null>(null);
const registering = ref(false);
const saving = ref(false);
const email = ref("");
const password = ref("");
const error = ref("");
const notice = ref("");
const fieldErrors = ref<FieldErrors>({ email: "", password: "" });
let unsubscribe: (() => void) | undefined;
const restoreFailed = ref(false);
let restoring = false;
let restoreVersion = 0;
let disposed = false;

function clearFeedback() {
  error.value = "";
  fieldErrors.value = { email: "", password: "" };
}

function validateCredentials(normalizedEmail: string, passwordValue: string, isRegistering: boolean): FieldErrors {
  const errors: FieldErrors = { email: "", password: "" };
  if (!normalizedEmail) errors.email = "Informe seu e-mail.";
  else if (normalizedEmail.length > 320) errors.email = "O e-mail informado é muito longo.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) errors.email = "Informe um e-mail válido.";
  if (!passwordValue) errors.password = "Informe sua senha.";
  else if (isRegistering && passwordValue.length < 12) errors.password = "A senha deve ter pelo menos 12 caracteres.";
  else if (isRegistering && new TextEncoder().encode(passwordValue).length > 1024) errors.password = "A senha informada é muito longa.";
  return errors;
}

function toggleMode() {
  registering.value = !registering.value;
  error.value = "";
  fieldErrors.value = { email: "", password: "" };
}

async function restoreSession() {
  if (restoring || disposed) return;
  restoring = true;
  const version = ++restoreVersion;
  loading.value = true;
  restoreFailed.value = false;
  try {
    const user = await neonRestore();
    if (!disposed && version === restoreVersion) neonUser.value = user;
  } catch {
    if (!disposed && version === restoreVersion) restoreFailed.value = true;
  } finally {
    restoring = false;
    if (!disposed && version === restoreVersion) loading.value = false;
  }
}

function connectionRestored() {
  if (restoreFailed.value) void restoreSession();
}

function sessionExpired() {
  restoreVersion++;
  restoreFailed.value = false;
  loading.value = false;
  session.value = null;
  neonUser.value = null;
  password.value = "";
  registering.value = false;
  notice.value = "";
  fieldErrors.value = { email: "", password: "" };
  if (neonMode) clearNeonSession();
  error.value = "Sua sessão expirou. Entre novamente.";
}

onMounted(() => {
  if (neonMode) {
    void restoreSession();
    window.addEventListener("online", connectionRestored);
  }
  window.addEventListener("taskdesk:unauthorized", sessionExpired);
  if (neonMode || !authClient) return;
  const { data } = authClient.auth.onAuthStateChange((_event, nextSession) => {
    session.value = nextSession;
    loading.value = false;
  });
  unsubscribe = () => data.subscription.unsubscribe();
});
onUnmounted(() => {
  disposed = true;
  restoreVersion++;
  window.removeEventListener("online", connectionRestored);
  unsubscribe?.();
  window.removeEventListener("taskdesk:unauthorized", sessionExpired);
});

async function signIn() {
  if ((!authClient && !neonMode) || saving.value) return;
  const normalizedEmail = email.value.trim();
  const validation = validateCredentials(normalizedEmail, password.value, registering.value);
  fieldErrors.value = validation;
  error.value = "";
  notice.value = "";
  if (validation.email || validation.password) return;

  saving.value = true;
  try {
    if (neonMode) {
      let accountCreated = false;
      if (registering.value) {
        try {
          await neonRegister(normalizedEmail, password.value);
        } catch (cause) {
          error.value = authFailureMessage(cause, "register");
          return;
        }
        accountCreated = true;
        registering.value = false;
      }
      try {
        neonUser.value = await neonSignIn(normalizedEmail, password.value);
      } catch (cause) {
        error.value = accountCreated
          ? "Conta criada, mas não foi possível entrar automaticamente. Entre com sua senha."
          : authFailureMessage(cause, "login");
        return;
      }
      password.value = "";
      if (accountCreated) notice.value = "Conta criada com sucesso.";
    } else {
      const result = await authClient!.auth.signInWithPassword({ email: normalizedEmail, password: password.value });
      if (result.error) throw result.error;
      session.value = result.data.session;
      password.value = "";
    }
  } catch {
    error.value = "Não foi possível entrar. Confira seus dados e tente novamente.";
  } finally {
    saving.value = false;
  }
}

async function signOut() {
  if ((!authClient && !neonMode) || saving.value) return;
  saving.value = true;
  error.value = "";
  notice.value = "";
  fieldErrors.value = { email: "", password: "" };
  try {
    if (neonMode) {
      neonUser.value = null;
      password.value = "";
      await neonSignOut();
    } else {
      const result = await authClient!.auth.signOut({ scope: "local" });
      if (result.error) throw result.error;
      session.value = null;
    }
    password.value = "";
  } catch {
    error.value = neonMode
      ? "Você saiu deste dispositivo. Não foi possível confirmar o encerramento da sessão no servidor."
      : "Não foi possível sair. Tente novamente.";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <template v-if="localMode || session || neonUser">
    <a class="skip-link" href="#tasks">Pular para as tarefas</a>
    <div v-if="session || neonUser" class="account-bar">
      <span>Conta conectada</span>
      <span v-if="notice" class="account-notice" role="status">{{ notice }}</span>
      <span v-if="error" role="alert">{{ error }}</span>
      <button class="secondary-button" type="button" :disabled="saving" @click="signOut">Sair</button>
    </div>
    <TaskDashboard :key="neonUser?.id ?? session?.user.id ?? 'local'" />
  </template>
  <main v-else class="auth-shell">
    <section class="auth-card" aria-labelledby="auth-title">
      <p class="eyebrow">SEU ESPAÇO DE TRABALHO</p>
      <h1 id="auth-title">taskDesk</h1>
      <p v-if="loading" role="status">Verificando sua sessão...</p>
      <template v-else-if="restoreFailed">
        <p class="feedback feedback-error" role="alert">Não foi possível verificar sua sessão. Seus dados de acesso foram preservados. Tente novamente quando a conexão estiver disponível.</p>
        <button class="primary-button" type="button" data-testid="retry-session" @click="restoreSession">Tentar novamente</button>
      </template>
      <template v-else-if="!authClient && !neonMode">
        <h2>Acesso indisponível</h2>
        <p>Estamos preparando seu espaço. Tente novamente mais tarde.</p>
      </template>
      <form v-else novalidate :aria-busy="saving ? 'true' : 'false'" @submit.prevent="signIn">
        <p>{{ registering ? "Crie sua conta para começar." : "Entre para acessar suas tarefas." }}</p>
        <p v-if="error" class="feedback feedback-error" role="alert">{{ error }}</p>
        <label class="field-label" for="login-email">E-mail</label>
        <input
          id="login-email"
          v-model="email"
          type="email"
          @input="clearFeedback"
          inputmode="email"
          autocomplete="username"
          required
          :disabled="saving"
          :aria-invalid="fieldErrors.email ? 'true' : undefined"
          :aria-describedby="fieldErrors.email ? 'login-email-error' : undefined"
        />
        <p v-if="fieldErrors.email" id="login-email-error" class="field-error" role="alert">{{ fieldErrors.email }}</p>
        <label class="field-label" for="login-password">Senha</label>
        <input
          id="login-password"
          v-model="password"
          type="password"
          @input="clearFeedback"
          :autocomplete="registering ? 'new-password' : 'current-password'"
          required
          :minlength="registering ? 12 : undefined"
          :disabled="saving"
          :aria-invalid="fieldErrors.password ? 'true' : undefined"
          :aria-describedby="fieldErrors.password ? 'login-password-error' : (registering ? 'login-password-hint' : undefined)"
        />
        <p v-if="fieldErrors.password" id="login-password-error" class="field-error" role="alert">{{ fieldErrors.password }}</p>
        <p v-else-if="registering" id="login-password-hint" class="field-hint">Use pelo menos 12 caracteres.</p>
        <button class="primary-button" type="submit" :disabled="saving" :aria-busy="saving ? 'true' : 'false'">{{ saving ? (registering ? "Cadastrando..." : "Entrando...") : registering ? "Cadastrar e entrar" : "Entrar" }}</button>
        <button v-if="registrationEnabled" class="secondary-button" type="button" :disabled="saving" @click="toggleMode">{{ registering ? "Já tenho conta" : "Criar conta" }}</button>
      </form>
    </section>
  </main>
</template>
