// assinaturas-regras.js — calcula as cobranças de assinatura que ainda VÃO acontecer (as "Futuras").
// Por quê: a cobrança real só é criada pelo banco no dia dela; para mostrar o que vem por aí na lista
// de Transações, o app calcula a data de cada ciclo com a mesma regra do banco (somar_meses):
// ciclo k = mês do início + k, no mesmo dia (ou no último dia do mês, se ele não existir) e na mesma hora.
import { deDataHora, paraDataHora } from './datas.js';

const doisDigitos = (n) => String(n).padStart(2, '0');

// assinaturas: linhas da tabela; mes: 'AAAA-MM'; agoraIso: instante de "agora".
// Devolve [{ assinatura, data_hora }] só com ciclos ativos, ainda não cobrados e no futuro.
export function cobrancasDoMes(assinaturas, mes, agoraIso) {
  const [ano, m] = mes.split('-').map(Number);
  const resultado = [];
  for (const a of assinaturas) {
    if (!a.ativa) continue;
    const inicio = deDataHora(a.inicio);
    const [anoIni, mIni, diaIni] = inicio.data.split('-').map(Number);
    const k = (ano - anoIni) * 12 + (m - mIni); // número do ciclo neste mês
    if (k < 0 || k <= a.ultimo_ciclo) continue;
    const ultimoDia = new Date(Date.UTC(ano, m, 0)).getUTCDate(); // dia 0 do mês seguinte = último deste
    const data = `${ano}-${doisDigitos(m)}-${doisDigitos(Math.min(diaIni, ultimoDia))}`;
    const data_hora = paraDataHora(data, inicio.hora);
    if (new Date(data_hora) > new Date(agoraIso)) resultado.push({ assinatura: a, data_hora });
  }
  return resultado;
}
