-- Cadastro inicial do Prumo: subcategorias, instituições, contas e formas de pagamento
-- para o primeiro usuário (o criado com o comando "usuario.js criar").
-- Pode rodar mais de uma vez: o que já existe fica como está.
--
-- No servidor, na pasta do projeto:
--   docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < infra/cadastro-inicial.sql

\set ON_ERROR_STOP on
begin;
create temp table eu on commit drop as select id from usuarios order by criado_em limit 1;
do $$ begin
  if not exists (select 1 from eu) then
    raise exception 'Nenhum usuário cadastrado. Crie o seu com o comando usuario.js criar.';
  end if;
end $$;

-- Categorias principais novas (as padrão já vêm ao criar o usuário).
insert into categorias (usuario_id, nome, tipo, icone, cor)
select (select id from eu), n, 'despesa', i, c from (values
  ('Pets', 'pet', 'verde'),
  ('Viagens', 'viagem', 'ciano'),
  ('Impostos e taxas', 'impostos', 'cinza'),
  ('Presentes e doações', 'presente', 'rosa')
) v(n, i, c)
on conflict do nothing;

insert into categorias (usuario_id, nome, tipo, pai_id)
select (select id from eu), v.sub, p.tipo, p.id
from (values
  ('despesa', 'Alimentação', 'Delivery'), ('despesa', 'Alimentação', 'Mercado'),
  ('despesa', 'Alimentação', 'Restaurante'), ('despesa', 'Alimentação', 'Lanches e café'),
  ('despesa', 'Alimentação', 'Padaria'),
  ('despesa', 'Moradia', 'Aluguel'), ('despesa', 'Moradia', 'Energia'), ('despesa', 'Moradia', 'Água'),
  ('despesa', 'Moradia', 'Condomínio'), ('despesa', 'Moradia', 'Internet'), ('despesa', 'Moradia', 'Gás'),
  ('despesa', 'Moradia', 'IPTU'), ('despesa', 'Moradia', 'Manutenção da casa'),
  ('despesa', 'Moradia', 'Limpeza'),
  ('despesa', 'Transporte', 'Combustível'), ('despesa', 'Transporte', 'Manutenção'),
  ('despesa', 'Transporte', 'Aplicativo'), ('despesa', 'Transporte', 'Ônibus e metrô'),
  ('despesa', 'Transporte', 'Estacionamento'), ('despesa', 'Transporte', 'Pedágio'),
  ('despesa', 'Transporte', 'Seguro do carro'), ('despesa', 'Transporte', 'IPVA e licenciamento'),
  ('despesa', 'Saúde', 'Farmácia'), ('despesa', 'Saúde', 'Consultas'), ('despesa', 'Saúde', 'Exames'),
  ('despesa', 'Saúde', 'Plano de saúde'), ('despesa', 'Saúde', 'Dentista'),
  ('despesa', 'Saúde', 'Academia'),
  ('despesa', 'Educação', 'Cursos'), ('despesa', 'Educação', 'Faculdade'),
  ('despesa', 'Educação', 'Livros'), ('despesa', 'Educação', 'Material escolar'),
  ('despesa', 'Lazer', 'Cinema e shows'), ('despesa', 'Lazer', 'Bares'),
  ('despesa', 'Lazer', 'Passeios'), ('despesa', 'Lazer', 'Jogos'), ('despesa', 'Lazer', 'Hobbies'),
  ('despesa', 'Assinaturas', 'Streaming'), ('despesa', 'Assinaturas', 'Música'),
  ('despesa', 'Assinaturas', 'Celular'), ('despesa', 'Assinaturas', 'Apps e software'),
  ('despesa', 'Compras pessoais', 'Roupas'), ('despesa', 'Compras pessoais', 'Calçados'),
  ('despesa', 'Compras pessoais', 'Beleza e cuidados'),
  ('despesa', 'Compras pessoais', 'Eletrônicos'),
  ('despesa', 'Compras pessoais', 'Casa e decoração'),
  ('despesa', 'Pets', 'Ração'), ('despesa', 'Pets', 'Veterinário'),
  ('despesa', 'Pets', 'Banho e tosa'),
  ('despesa', 'Viagens', 'Passagens'), ('despesa', 'Viagens', 'Hospedagem'),
  ('despesa', 'Viagens', 'Passeios'),
  ('despesa', 'Impostos e taxas', 'Tarifas bancárias'),
  ('despesa', 'Impostos e taxas', 'Juros e multas'), ('despesa', 'Impostos e taxas', 'IOF'),
  ('despesa', 'Impostos e taxas', 'Imposto de renda'),
  ('despesa', 'Presentes e doações', 'Presentes'), ('despesa', 'Presentes e doações', 'Doações'),
  ('receita', 'Salário', '13º salário'), ('receita', 'Salário', 'Férias'),
  ('receita', 'Salário', 'Bônus'),
  ('receita', 'Rendimentos', 'Juros'), ('receita', 'Rendimentos', 'Dividendos'),
  ('receita', 'Outros recebimentos', 'Reembolsos'),
  ('receita', 'Outros recebimentos', 'Presentes recebidos')
) v(tipo, pai, sub)
join categorias p
  on p.usuario_id = (select id from eu) and p.pai_id is null and p.tipo = v.tipo and lower(p.nome) = lower(v.pai)
on conflict do nothing;

-- Instituições com o código ISPB oficial (para aparecer o logo).
insert into instituicoes (usuario_id, nome, ispb)
select (select id from eu), n, i from (values
  ('Nubank', '18236120'), ('Itaú', '60701190'), ('Banco do Brasil', '00000000'),
  ('Caixa', '00360305'), ('Bradesco', '60746948'), ('Inter', '00416968'),
  ('Santander', '90400888'), ('Sicredi', '01181521'), ('Mercado Pago', '10573521'),
  ('PicPay', '22896431'), ('C6 Bank', '31872495')
) v(n, i)
on conflict do nothing;

-- Contas com saldo zero a partir de hoje (ajuste o saldo real na tela).
insert into contas (usuario_id, nome, tipo, instituicao_id, saldo_inicial, data_saldo_inicial)
select (select id from eu), n, t,
  (select id from instituicoes where usuario_id = (select id from eu) and lower(nome) = lower(b)), 0, current_date
from (values
  ('Carteira', 'carteira', null), ('Nubank', 'corrente', 'Nubank'),
  ('Inter', 'corrente', 'Inter'), ('Poupança Caixa', 'poupanca', 'Caixa')
) v(n, t, b)
on conflict do nothing;

insert into formas_pagamento (usuario_id, nome, tipo, uso, conta_id, detalhes)
select (select id from eu), n, t, u,
  (select id from contas where usuario_id = (select id from eu) and lower(nome) = lower(c)), d::jsonb
from (values
  ('Dinheiro', 'dinheiro', 'ambos', 'Carteira', '{}'),
  ('PIX Nubank', 'pix', 'ambos', 'Nubank', '{"tipoChave":null,"chave":null}'),
  ('Débito Nubank', 'debito', 'pagamentos', 'Nubank', '{}'),
  ('Cartão Nubank', 'credito', 'pagamentos', 'Nubank',
    '{"final":null,"limite":null,"diaFechamento":3,"diaVencimento":10}'),
  ('Boleto', 'boleto', 'pagamentos', 'Nubank',
    '{"agencia":null,"posto":null,"codigoBeneficiario":null,"juros":null,"multa":null,"diasProtesto":null,"diasValidade":null,"comPix":false}'),
  ('Transferência', 'transferencia', 'ambos', 'Nubank', '{}'),
  ('Débito automático', 'debito_automatico', 'pagamentos', 'Nubank', '{}'),
  ('PIX Inter', 'pix', 'ambos', 'Inter', '{"tipoChave":null,"chave":null}'),
  ('Cartão Inter', 'credito', 'pagamentos', 'Inter',
    '{"final":null,"limite":null,"diaFechamento":25,"diaVencimento":5}')
) v(n, t, u, c, d)
on conflict do nothing;

select 'categorias' as cadastro, count(*) as total from categorias where usuario_id = (select id from eu)
union all select 'instituições', count(*) from instituicoes where usuario_id = (select id from eu)
union all select 'contas', count(*) from contas where usuario_id = (select id from eu)
union all select 'formas de pagamento', count(*) from formas_pagamento where usuario_id = (select id from eu);
commit;
