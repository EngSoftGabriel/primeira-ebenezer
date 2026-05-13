const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const tableName = 'membros';

const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

module.exports = async (req, res) => {
  if (!supabase) {
    return sendJson(res, 500, { error: 'Supabase não está configurado. Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.' });
  }

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from(tableName)
      .select('*')
      .order('id', { ascending: false });

    if (error) {
      return sendJson(res, 500, { error: error.message });
    }

    return sendJson(res, 200, data || []);
  }

  if (req.method === 'POST') {
    const { nome, cpf, idade } = req.body || {};

    if (!nome || typeof nome !== 'string' || !cpf || typeof cpf !== 'string' || !idade || Number.isNaN(Number(idade))) {
      return sendJson(res, 400, { error: 'Dados inválidos. Forneça nome, cpf e idade.' });
    }

    const created = new Date().toLocaleDateString('pt-BR');
    const { data, error } = await supabase
      .from(tableName)
      .insert([{ nome: nome.trim(), cpf: cpf.trim(), idade: Number(idade), created }])
      .select()
      .single();

    if (error) {
      return sendJson(res, 400, { error: error.message });
    }

    return sendJson(res, 201, data);
  }

  if (req.method === 'DELETE') {
    const id = Number(req.query?.id || req.body?.id);
    if (!id) {
      return sendJson(res, 400, { error: 'ID do membro não informado.' });
    }

    const { error } = await supabase
      .from(tableName)
      .delete()
      .eq('id', id);

    if (error) {
      return sendJson(res, 500, { error: error.message });
    }

    return sendJson(res, 200, { success: true });
  }

  res.setHeader('Allow', 'GET, POST, DELETE');
  return sendJson(res, 405, { error: `Método ${req.method} não permitido.` });
};
