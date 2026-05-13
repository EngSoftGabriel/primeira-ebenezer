# Primeira Ebenezer

Projeto de cadastro de membros da Igreja Ebenezer.

## Objetivo
Permitir que todos os dispositivos visualizem os membros cadastrados em tempo real usando um banco de dados remoto.

## Como usar

1. Crie um projeto no Supabase.
2. Adicione variáveis de ambiente no Vercel:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
3. Crie a tabela `membros` no Supabase com as seguintes colunas:
   - `id` (integer, primary key, autoincrement)
   - `nome` (text)
   - `cpf` (text, unique)
   - `idade` (integer)
   - `created` (text)

### Exemplo SQL
```sql
create table membros (
  id serial primary key,
  nome text not null,
  cpf text unique not null,
  idade integer not null,
  created text not null
);
```

## Desenvolvimento local

- Execute `npm install`
- Execute `npm start`

O projeto também suporta fallback local em `localStorage` quando a API remota não estiver disponível.
