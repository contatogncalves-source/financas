// datas.js — datas e horas no fuso de São Paulo.
//
// Por quê: o banco guarda data_hora como um instante no horário mundial (UTC). Para filtrar
// "novembro" ou "dia 30" do jeito que o Gustavo vê no relógio, os limites precisam estar no
// fuso de São Paulo, e a data mostrada precisa ser convertida de volta para esse fuso.
//
// Datas no formato 'AAAA-MM-DD' (o mesmo do <input type="date">) e horas 'HH:MM' (<input type="time">).

// shortcut: fuso fixo -03:00 (Brasil sem horário de verão desde 2019); se voltar, usar o deslocamento do Intl por data.
const FUSO = '-03:00';

// Intl.DateTimeFormat com timeZone: converte um instante para as partes (dia, mês, hora...)
// como um relógio em São Paulo mostraria. 'en-CA' é escolhido só porque já dá datas AAAA-MM-DD.
// 'Etc/GMT+3' = sempre 3 horas a menos que o UTC (o sinal do nome é invertido mesmo).
// Usamos ele, e não 'America/Sao_Paulo', porque o banco recebe tudo com -03:00 fixo: datas de antes
// de 2019 (época do horário de verão) apareceriam uma hora adiantadas, às vezes no dia seguinte.
export const FUSO_FIXO = 'Etc/GMT+3';
const relogioSP = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO_FIXO,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

const doisDigitos = (n) => String(n).padStart(2, '0');

// Soma dias/meses a uma data do calendário. Date.UTC faz as viradas (31/12 + 1 dia = 01/01)
// sem depender do fuso do computador onde o código roda.
function calendario(ano, mes, dia) {
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return `${d.getUTCFullYear()}-${doisDigitos(d.getUTCMonth() + 1)}-${doisDigitos(d.getUTCDate())}`;
}

const meiaNoite = (data) => `${data}T00:00:00${FUSO}`;

// '2026-11' → do dia 1º de novembro (incluso) até 1º de dezembro (fora)
export function intervaloDoMes(mes) {
  const [ano, m] = mes.split('-').map(Number);
  return { inicio: meiaNoite(calendario(ano, m, 1)), fim: meiaNoite(calendario(ano, m + 1, 1)) };
}

// '2026-11-30' → da meia-noite do dia 30 (incluso) até a do dia 1º/12 (fora)
export function intervaloDoDia(dia) {
  const [ano, m, d] = dia.split('-').map(Number);
  return { inicio: meiaNoite(dia), fim: meiaNoite(calendario(ano, m, d + 1)) };
}

// ('2026-11-30', '23:30') → '2026-11-30T23:30:00-03:00' (o formato que o banco entende)
export function paraDataHora(data, hora) {
  return `${data}T${hora}:00${FUSO}`;
}

// Instante vindo do banco → como o relógio de São Paulo mostra.
export function deDataHora(iso) {
  // formatToParts devolve uma lista [{type:'year', value:'2026'}, ...]; viramos num objeto.
  const p = Object.fromEntries(relogioSP.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  const data = `${p.year}-${p.month}-${p.day}`;
  return { data, hora: `${p.hour}:${p.minute}`, mes: data.slice(0, 7) };
}

// Data e hora de agora, em São Paulo.
export function agora() {
  return deDataHora(new Date().toISOString());
}
