const STORAGE_KEY = 'churchMembersStorage';
const API_URL = '/api/members';
let remoteEnabled = false;

function loadLocalDb() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function saveLocalDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  return db;
}

function deleteLocalDb(id) {
  const current = loadLocalDb();
  const updated = current.filter(member => member.id !== id);
  saveLocalDb(updated);
}

export async function loadDb() {
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error('Não foi possível carregar dados remotos.');
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Resposta remota inválida.');
    remoteEnabled = true;
    return data;
  } catch (error) {
    remoteEnabled = false;
    return loadLocalDb();
  }
}

export function isRemoteStorage() {
  return remoteEnabled;
}

export async function saveMember(member) {
  if (remoteEnabled) {
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(member)
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || 'Falha ao salvar no servidor.');
      }

      return await response.json();
    } catch (error) {
      remoteEnabled = false;
    }
  }

  const db = loadLocalDb();
  const nextId = db.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  const created = {
    id: nextId,
    ...member,
    created: new Date().toLocaleDateString('pt-BR')
  };
  db.push(created);
  saveLocalDb(db);
  return created;
}

export async function deleteMember(id) {
  if (remoteEnabled) {
    try {
      const response = await fetch(`${API_URL}?id=${id}`, { method: 'DELETE' });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || 'Falha ao deletar no servidor.');
      }
      return;
    } catch (error) {
      remoteEnabled = false;
    }
  }

  deleteLocalDb(id);
}

export function getNextId(db) {
  return db.reduce((max, member) => Math.max(max, member.id), 0) + 1;
}

export function escapeSql(value) {
  return String(value).replace(/'/g, "''");
}

export function isCpfRegistered(db, cpf) {
  const cleanCpf = cpf.replace(/\D/g, '');
  return db.some(member => member.cpf.replace(/\D/g, '') === cleanCpf);
}
