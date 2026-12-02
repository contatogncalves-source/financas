// notificacoes.js — o bloco "Notificações" do Perfil: ativar/desativar os avisos neste aparelho e
// escolher quais tipos receber.
//
// Como funciona o push: o navegador entrega ao app uma "assinatura" do aparelho (endereço + chaves).
// O app guarda isso no banco (tabela dispositivos_push, sql/11_notificacoes.sql); o robô de avisos
// (python/avisos/) usa essa assinatura para mandar a notificação, e o service worker (sw.js) a mostra.
// Regra de segurança: textos do banco entram com textContent, nunca innerHTML.

import { banco } from './supabase.js';
import { VAPID_CHAVE_PUBLICA } from './config.js';
import { elemento, mensagemErro } from './formulario.js';
import { chaveParaBytes, estadoDasNotificacoes, TIPOS_DE_AVISO } from './notificacoes-regras.js';

const suportado = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function assinaturaAtual() {
  if (!suportado()) return null;
  const registro = await navigator.serviceWorker.ready;
  return registro.pushManager.getSubscription();
}

// Grava (ou atualiza) este aparelho no banco. upsert = insere, ou atualiza se o endereço já existe.
async function guardarAparelho(assinatura) {
  const { endpoint, keys } = assinatura.toJSON();
  return banco.from('dispositivos_push')
    .upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: 'user_id,endpoint' });
}

export async function desenharNotificacoes(area) {
  area.textContent = '';
  area.append(elemento('h2', '', 'Notificações'));
  const corpo = elemento('div', 'notif-corpo');
  area.append(corpo);

  const assinatura = await assinaturaAtual();
  const estado = estadoDasNotificacoes({
    suportado: suportado(), temChave: VAPID_CHAVE_PUBLICA !== '',
    permissao: suportado() ? Notification.permission : 'default', inscrito: Boolean(assinatura),
  });
  if (!area.isConnected) return; // trocou de tela enquanto carregava

  const textos = {
    'nao-suportado': 'Este navegador não recebe notificações do app. No Android, instale o app na tela inicial.',
    'sem-chave': 'As notificações ainda não foram configuradas (falta a chave de envio).',
    bloqueado: 'As notificações estão bloqueadas para este app. Libere nas configurações do Android (Apps → Finanças → Notificações).',
  };
  if (textos[estado]) return corpo.append(elemento('p', 'ajuda-orcamento', textos[estado]));

  const aviso = elemento('p', 'login-erro', '');
  aviso.hidden = true;
  const falhar = (texto) => { aviso.textContent = texto; aviso.hidden = false; };

  if (estado === 'desligado') {
    corpo.append(elemento('p', 'ajuda-orcamento', 'Receba avisos sobre faturas, assinaturas, orçamento, metas e mais neste aparelho, mesmo com o app fechado.'));
    const ativar = elemento('button', 'botao-principal', 'Ativar neste aparelho');
    ativar.type = 'button';
    ativar.addEventListener('click', async () => {
      ativar.disabled = true;
      aviso.hidden = true;
      try {
        if (await Notification.requestPermission() !== 'granted') {
          ativar.disabled = false;
          return desenharNotificacoes(area); // negou: a tela passa a explicar como liberar
        }
        const registro = await navigator.serviceWorker.ready;
        const nova = await registro.pushManager.subscribe({
          userVisibleOnly: true, applicationServerKey: chaveParaBytes(VAPID_CHAVE_PUBLICA),
        });
        const { error } = await guardarAparelho(nova);
        if (error) {
          await nova.unsubscribe(); // não deixa um aparelho "ativado" que o robô não conhece
          throw error;
        }
        desenharNotificacoes(area);
      } catch (erro) {
        ativar.disabled = false;
        falhar(mensagemErro(erro, 'Não foi possível ativar as notificações. Tente de novo.'));
      }
    });
    corpo.append(ativar, aviso);
    return;
  }

  // estado === 'ligado': mantém o banco em dia (o endereço pode ter mudado) e mostra as preferências.
  guardarAparelho(assinatura);
  corpo.append(elemento('p', 'ajuda-orcamento', 'Ativadas neste aparelho. Escolha o que receber:'));
  const { data, error } = await banco.from('avisos_preferencias').select('tipo, ativo');
  if (!area.isConnected) return;
  if (error) corpo.append(elemento('p', 'login-erro', mensagemErro(error, 'Não foi possível carregar as preferências.')));
  const desligados = new Set((data ?? []).filter((p) => !p.ativo).map((p) => p.tipo));
  for (const { tipo, rotulo, ajuda } of TIPOS_DE_AVISO) {
    const linha = elemento('label', 'notif-linha');
    const caixa = elemento('input');
    caixa.type = 'checkbox';
    caixa.checked = !desligados.has(tipo);
    caixa.addEventListener('change', async () => {
      const { error: falha } = await banco.from('avisos_preferencias')
        .upsert({ tipo, ativo: caixa.checked }, { onConflict: 'user_id,tipo' });
      if (falha) {
        caixa.checked = !caixa.checked; // não salvou: volta ao que estava
        falhar(mensagemErro(falha, 'Não foi possível salvar. Tente de novo.'));
      } else aviso.hidden = true;
    });
    const texto = elemento('span', '', rotulo);
    texto.append(elemento('small', '', ajuda));
    linha.append(caixa, texto);
    corpo.append(linha);
  }
  const desativar = elemento('button', 'botao-secundario', 'Desativar neste aparelho');
  desativar.type = 'button';
  desativar.addEventListener('click', async () => {
    desativar.disabled = true;
    const { endpoint } = assinatura;
    try {
      await assinatura.unsubscribe();
      await banco.from('dispositivos_push').delete().eq('endpoint', endpoint); // se falhar, o robô limpa sozinho (404/410)
      desenharNotificacoes(area);
    } catch (erro) {
      desativar.disabled = false;
      falhar(mensagemErro(erro, 'Não foi possível desativar. Tente de novo.'));
    }
  });
  corpo.append(aviso, desativar);
}
