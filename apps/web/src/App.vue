<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import type { Session } from "@supabase/supabase-js";
import { authClient, localMode, neonMode, neonSignIn, neonSignOut, neonRegister, neonRestore, clearNeonSession } from "./auth";
import TaskDashboard from "./TaskDashboard.vue";

const session = ref<Session | null>(null);
const loading = ref(Boolean(authClient) || neonMode);
const neonUser = ref<{id:string;email:string}|null>(null);
const registering = ref(false);
const saving = ref(false);
const email = ref("");
const password = ref("");
const error = ref("");
let unsubscribe: (() => void) | undefined;

function sessionExpired() {
  session.value = null;
  neonUser.value = null;
  if (neonMode) clearNeonSession();
  error.value = "Sua sessão expirou. Entre novamente.";
}

onMounted(() => {
  if (neonMode) void neonRestore().then(user => {neonUser.value=user;loading.value=false;}).catch(()=>{loading.value=false;});
  window.addEventListener("taskdesk:unauthorized", sessionExpired);
  if (!authClient) return;
  const { data } = authClient.auth.onAuthStateChange((_event, nextSession) => {
    session.value = nextSession;
    loading.value = false;
  });
  unsubscribe = () => data.subscription.unsubscribe();
});
onUnmounted(() => {
  unsubscribe?.();
  window.removeEventListener("taskdesk:unauthorized", sessionExpired);
});

async function signIn() {
  if ((!authClient && !neonMode) || saving.value) return;
  saving.value = true;
  error.value = "";
  try {
    if (neonMode) {
      if(registering.value) { await neonRegister(email.value.trim(),password.value); registering.value=false; }
      neonUser.value=await neonSignIn(email.value.trim(),password.value);
    } else {
      const result = await authClient!.auth.signInWithPassword({email: email.value.trim(), password: password.value});
      if (result.error) throw result.error;
      session.value = result.data.session;
    }
    password.value = "";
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
  try {
    if (neonMode) { await neonSignOut(); neonUser.value=null; }
    else {
      const result = await authClient!.auth.signOut({scope: "local"});
      if (result.error) throw result.error;
      session.value = null;
    }
    password.value = "";
  } catch {
    error.value = "Não foi possível sair. Tente novamente.";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <template v-if="localMode || session || neonUser">
    <div v-if="session || neonUser" class="account-bar">
      <span>Conta conectada</span>
      <span v-if="error" role="alert">{{ error }}</span>
      <button class="secondary-button" :disabled="saving" @click="signOut">Sair</button>
    </div>
    <TaskDashboard :key="neonUser?.id ?? session?.user.id ?? 'local'" />
  </template>
  <main v-else class="auth-shell">
    <section class="auth-card" aria-labelledby="auth-title">
      <div class="auth-intro">
        <a class="brand auth-brand" href="/" aria-label="taskDesk início">
          <span class="brand-mark">t</span>
          <span>task<span class="brand-light">Desk</span></span>
        </a>
        <p class="eyebrow">SEU ESPAÇO DE TRABALHO</p>
        <h1 id="auth-title">Um passo de cada vez. O importante é seguir.</h1>
        <p class="auth-intro-copy">Um lugar tranquilo para organizar compromissos, acompanhar retornos e concluir o que importa.</p>
        <span class="auth-index">01 <span>—</span> FOCO NO QUE É ACIONÁVEL</span>
      </div>
      <div class="auth-form-panel">
        <p class="eyebrow">BEM-VINDO DE VOLTA</p>
        <h2>{{ registering ? "Crie seu espaço" : "Acesse sua conta" }}</h2>
        <p v-if="loading" class="auth-support" role="status">Verificando sua sessão...</p>
  <template v-else-if="!authClient && !neonMode">
        <div class="auth-unavailable" role="status">
          <span class="auth-unavailable-mark" aria-hidden="true">i</span>
          <div>
            <strong>Acesso não configurado</strong>
            <p>O provedor de autenticação não está disponível neste ambiente. Seu painel continuará protegido até que a configuração seja concluída.</p>
          </div>
        </div>
  </template>
        <form v-else @submit.prevent="signIn">
          <p class="auth-support">{{ registering ? "Comece a organizar suas tarefas." : "Entre para continuar de onde parou." }}</p>
          <p v-if="error" class="feedback feedback-error" role="alert">{{ error }}</p>
          <label class="field-label" for="login-email">E-mail</label>
          <input id="login-email" v-model="email" type="email" autocomplete="username" required :disabled="saving" placeholder="voce@exemplo.com" />
          <label class="field-label" for="login-password">Senha</label>
          <input id="login-password" v-model="password" type="password" :autocomplete="registering ? 'new-password' : 'current-password'" required :disabled="saving" placeholder="Sua senha" />
          <button class="primary-button auth-submit" type="submit" :disabled="saving">{{ saving ? "Aguarde..." : registering ? "Cadastrar e entrar" : "Entrar na sua conta" }}<span aria-hidden="true">→</span></button>
          <button v-if="neonMode" class="auth-switch" type="button" :disabled="saving" @click="registering = !registering">{{ registering ? "Já tem uma conta? Entre" : "Ainda não tem conta? Criar uma" }}</button>
        </form>
      </div>
    </section>
  </main>
</template>
