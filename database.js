const STORAGE_KEY = 'churchMembersStorage';

export function loadDb() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

export function saveDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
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
