import { loadDb, saveMember, deleteMember, isRemoteStorage, getNextId, escapeSql, isCpfRegistered } from './database.js';

let db = [];
let nextId = 1;
let remoteEnabled = false;

const elements = {
  form: document.getElementById('member-form'),
  nome: document.getElementById('inp-nome'),
  cpf: document.getElementById('inp-cpf'),
  idade: document.getElementById('inp-idade'),
  errNome: document.getElementById('err-nome'),
  errCpf: document.getElementById('err-cpf'),
  errIdade: document.getElementById('err-idade'),
  memberList: document.getElementById('member-list'),
  totalMembers: document.getElementById('total-members'),
  avgAge: document.getElementById('avg-age'),
  storageBadge: document.querySelector('.sql-badge'),
  toast: document.getElementById('toast'),
  exportPdf: document.getElementById('export-pdf'),
  exportSql: document.getElementById('export-sql')
};

function formatCPF(value) {
  const digits = value.replace(/\D/g, '');
  if (digits.length > 9) {
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, '$1.$2.$3-$4');
  }
  if (digits.length > 6) {
    return digits.replace(/(\d{3})(\d{3})(\d{1,3})/, '$1.$2.$3');
  }
  if (digits.length > 3) {
    return digits.replace(/(\d{3})(\d{1,3})/, '$1.$2');
  }
  return digits;
}

function validarCPF(cpf) {
  cpf = cpf.replace(/\D/g, '');
  if (cpf.length !== 11) return false;
  if (/^(\d)\1+$/.test(cpf)) return false;

  const calculaDigito = (base) => {
    let soma = 0;
    for (let i = 0; i < base.length; i += 1) {
      soma += Number(base[i]) * (base.length + 1 - i);
    }
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  const digito1 = calculaDigito(cpf.slice(0, 9));
  const digito2 = calculaDigito(cpf.slice(0, 10));

  return digito1 === Number(cpf[9]) && digito2 === Number(cpf[10]);
}

function showToast(message, success = true) {
  if (!elements.toast) return;
  elements.toast.textContent = message;
  elements.toast.style.background = success ? '#2d5a3d' : '#a32d2d';
  elements.toast.classList.add('show');
  clearTimeout(window.toastTimeout);
  window.toastTimeout = setTimeout(() => elements.toast.classList.remove('show'), 2800);
}

function getInitials(nome) {
  return nome.split(' ').filter(Boolean).slice(0, 2).map(word => word[0].toUpperCase()).join('') || '??';
}

function resetForm() {
  elements.form.reset();
  document.querySelectorAll('.form-input').forEach(input => input.classList.remove('error'));
  document.querySelectorAll('.error-msg').forEach(msg => msg.style.display = 'none');
}

function updateStats() {
  elements.totalMembers.textContent = String(db.length);
  elements.avgAge.textContent = db.length === 0 ? '-' : String(Math.round(db.reduce((acc, member) => acc + member.idade, 0) / db.length));
}

function updateStorageBadge() {
  if (!elements.storageBadge) return;
  elements.storageBadge.textContent = remoteEnabled ? 'Armazenamento remoto' : 'Armazenamento local';
}

function renderEmptyState() {
  elements.memberList.innerHTML = `
    <div class="empty-state">
      <div style="font-size:24px; display:block; margin-bottom:8px;">👥</div>
      Nenhum membro cadastrado ainda
    </div>
  `;
}

function renderList() {
  if (db.length === 0) {
    renderEmptyState();
    return;
  }

  elements.memberList.innerHTML = db.slice().reverse().map(member => `
    <div class="member-item">
      <div class="member-avatar">${getInitials(member.nome)}</div>
      <div class="member-info">
        <div class="member-name">${member.nome}</div>
        <div class="member-meta">CPF: ${member.cpf} · ${member.idade} anos</div>
      </div>
      <div class="member-actions">
        <button type="button" class="btn-pdf" data-id="${member.id}">PDF</button>
        <button type="button" class="btn-del" data-id="${member.id}">Excluir</button>
      </div>
    </div>
  `).join('');

  elements.memberList.querySelectorAll('.btn-del').forEach(button => {
    button.addEventListener('click', () => deletar(Number(button.dataset.id)));
  });

  elements.memberList.querySelectorAll('.btn-pdf').forEach(button => {
    button.addEventListener('click', () => gerarPDF(Number(button.dataset.id)));
  });
}

function abrirNovaJanela() {
  const win = window.open('', '_blank', 'noopener');
  if (!win) {
    showToast('Por favor, permita popups para gerar PDF.', false);
    return null;
  }
  return win;
}

function gerarPDF(id) {
  const member = db.find(item => item.id === id);
  if (!member) return;

  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Ficha - ${member.nome}</title><style>
    body { font-family: Georgia, serif; max-width: 680px; margin: 36px auto; color: #222; }
    h1 { color: #2d5a3d; font-size: 26px; margin-bottom: 8px; }
    .sub { color: #666; font-size: 13px; margin-bottom: 24px; }
    .cross { font-size: 42px; text-align: center; color: #2d5a3d; margin-bottom: 18px; }
    .field { margin-bottom: 18px; border-bottom: 1px solid #e6e6e4; padding-bottom: 12px; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 4px; }
    .value { font-size: 16px; font-weight: 700; }
    .footer { margin-top: 32px; font-size: 11px; color: #999; text-align: center; }
  </style></head><body>
    <div class="cross">✝</div>
    <h1>Ficha do Membro</h1>
    <p class="sub">Registro da Congregação — ID #${String(member.id).padStart(4, '0')}</p>
    <div class="field"><div class="label">Nome Completo</div><div class="value">${member.nome}</div></div>
    <div class="field"><div class="label">CPF</div><div class="value">${member.cpf}</div></div>
    <div class="field"><div class="label">Idade</div><div class="value">${member.idade} anos</div></div>
    <div class="field"><div class="label">Data de Cadastro</div><div class="value">${member.created}</div></div>
    <div class="footer">Documento gerado automaticamente · ${new Date().toLocaleString('pt-BR')}</div>
  </body></html>`;

  const janela = abrirNovaJanela();
  if (!janela) return;
  janela.document.write(html);
  janela.document.close();
  setTimeout(() => janela.print(), 300);
}

function exportarTodosPDF() {
  if (db.length === 0) {
    showToast('Nenhum membro para exportar.', false);
    return;
  }

  const rows = db.map(member => `
    <tr>
      <td>${String(member.id).padStart(4, '0')}</td>
      <td>${member.nome}</td>
      <td>${member.cpf}</td>
      <td>${member.idade} anos</td>
      <td>${member.created}</td>
    </tr>
  `).join('');

  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Relatório de Membros</title><style>
    body { font-family: Georgia, serif; margin: 40px; color: #222; }
    h1 { color: #2d5a3d; font-size: 24px; }
    .sub { color: #666; font-size: 13px; margin-bottom: 20px; }
    .cross { font-size: 36px; color: #2d5a3d; text-align: center; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 20px; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #e8e8e3; }
    th { background: #2d5a3d; color: #f0e8cc; text-align: left; font-size: 11px; text-transform: uppercase; }
    tr:nth-child(even) td { background: #f8f8f5; }
    .footer { margin-top: 28px; font-size: 11px; color: #999; text-align: center; }
    .total { margin-top: 16px; font-size: 13px; color: #2d5a3d; font-weight: 700; }
  </style></head><body>
    <div class="cross">✝</div>
    <h1>Relatório de Membros</h1>
    <p class="sub">Total de ${db.length} membro(s) · Emitido em ${new Date().toLocaleString('pt-BR')}</p>
    <table>
      <thead><tr><th>ID</th><th>Nome</th><th>CPF</th><th>Idade</th><th>Cadastro</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="total">Total: ${db.length} membros · Idade média: ${Math.round(db.reduce((sum, member) => sum + member.idade, 0) / db.length)} anos</p>
    <div class="footer">Documento gerado automaticamente pelo Sistema de Cadastro da Igreja</div>
  </body></html>`;

  const janela = abrirNovaJanela();
  if (!janela) return;
  janela.document.write(html);
  janela.document.close();
  setTimeout(() => janela.print(), 300);
}

function exportarSQL() {
  const createSql = `CREATE TABLE membros (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  nome TEXT NOT NULL,\n  cpf TEXT UNIQUE NOT NULL,\n  idade INTEGER NOT NULL,\n  data_cadastro TEXT\n);\n\n`;
  const inserts = db.length
    ? db.map(member => `INSERT INTO membros (nome, cpf, idade, data_cadastro) VALUES ('${escapeSql(member.nome)}', '${escapeSql(member.cpf)}', ${member.idade}, '${escapeSql(member.created)}');`).join('\n')
    : '-- Nenhum membro cadastrado ainda';

  const sql = createSql + inserts;
  const blob = new Blob([sql], { type: 'text/sql' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'membros_igreja.sql';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast('Script SQL exportado!');
}

async function deletar(id) {
  try {
    await deleteMember(id);
    db = db.filter(member => member.id !== id);
    renderList();
    updateStats();
    updateStorageBadge();
    showToast('Membro removido.', false);
  } catch (error) {
    showToast(error.message || 'Erro ao remover membro.', false);
  }
}

function validarFormulario() {
  let valido = true;
  document.querySelectorAll('.form-input').forEach(input => input.classList.remove('error'));
  document.querySelectorAll('.error-msg').forEach(msg => msg.style.display = 'none');

  const nome = elements.nome.value.trim();
  const cpf = elements.cpf.value.trim();
  const idade = Number(elements.idade.value);

  if (!nome || nome.split(' ').filter(Boolean).length < 2) {
    elements.nome.classList.add('error');
    elements.errNome.style.display = 'block';
    valido = false;
  }

  if (!validarCPF(cpf)) {
    elements.cpf.classList.add('error');
    elements.errCpf.textContent = 'CPF inválido.';
    elements.errCpf.style.display = 'block';
    valido = false;
  } else if (isCpfRegistered(db, cpf)) {
    elements.cpf.classList.add('error');
    elements.errCpf.textContent = 'CPF já cadastrado.';
    elements.errCpf.style.display = 'block';
    valido = false;
  }

  if (!idade || idade < 1 || idade > 120) {
    elements.idade.classList.add('error');
    elements.errIdade.style.display = 'block';
    valido = false;
  }

  return valido;
}

async function cadastrarMembro() {
  const nome = elements.nome.value.trim();
  const cpf = formatCPF(elements.cpf.value);
  const idade = Number(elements.idade.value);

  elements.cpf.value = cpf;

  if (!validarFormulario()) return;

  try {
    const novoMembro = await saveMember({ nome, cpf, idade });
    if (!novoMembro || !novoMembro.id) {
      throw new Error('Não foi possível cadastrar o membro.');
    }

    db.push(novoMembro);
    nextId = getNextId(db);
    resetForm();
    renderList();
    updateStats();
    updateStorageBadge();
    showToast(`${nome.split(' ')[0]} cadastrado(a) com sucesso!`);
  } catch (error) {
    showToast(error.message || 'Erro ao cadastrar membro.', false);
  }
}

async function init() {
  db = await loadDb();
  remoteEnabled = isRemoteStorage();
  nextId = getNextId(db);
  renderList();
  updateStats();
  updateStorageBadge();

  elements.form.addEventListener('submit', event => {
    event.preventDefault();
    cadastrarMembro();
  });

  elements.cpf.addEventListener('input', () => {
    elements.cpf.value = formatCPF(elements.cpf.value);
  });

  elements.exportPdf.addEventListener('click', exportarTodosPDF);
  elements.exportSql.addEventListener('click', exportarSQL);
}

document.addEventListener('DOMContentLoaded', init);
