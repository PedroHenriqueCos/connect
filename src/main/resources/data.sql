-- Inserir Categorias Padrão do Fórum apenas quando não houver nenhuma cadastrada,
-- para não desfazer edições nem recriar categorias excluídas pelo moderador
INSERT INTO tb_categorias (id, nome, descricao, cor)
SELECT padrao.id, padrao.nome, padrao.descricao, padrao.cor
FROM (VALUES
(1, 'Geral', 'Discussões gerais sobre o cotidiano universitário na UERJ-ZO', '#2563EB'),
(2, 'Estágios & Vagas', 'Divulgação de vagas de estágio, bolsas de IC, monitoria e extensão', '#16A34A'),
(3, 'Restaurante (RU)', 'Avisos, cardápios diários e tempo de fila do RU Campo Grande', '#EA580C'),
(4, 'Disciplinas', 'Dúvidas sobre matérias, provas antigas, resumos e grupos de estudo', '#7C3AED'),
(5, 'Avisos Acadêmicos', 'Comunicados da direção, prazos de matrícula e eventos do campus', '#DC2626')
) AS padrao (id, nome, descricao, cor)
WHERE NOT EXISTS (SELECT 1 FROM tb_categorias);

-- Definir a cor das categorias padrão criadas antes da coluna existir (não altera cores já definidas)
UPDATE tb_categorias AS c
SET cor = padrao.cor
FROM (VALUES (1, '#2563EB'), (2, '#16A34A'), (3, '#EA580C'), (4, '#7C3AED'), (5, '#DC2626')) AS padrao (id, cor)
WHERE c.id = padrao.id AND c.cor IS NULL;

-- Avançar a sequência, pois as categorias padrão usam IDs fixos (nunca retrocede)
SELECT setval(
    pg_get_serial_sequence('tb_categorias', 'id'),
    GREATEST(
        (SELECT MAX(id) FROM tb_categorias),
        pg_sequence_last_value(pg_get_serial_sequence('tb_categorias', 'id')::regclass)
    )
);

-- Inserir Usuário Inicial de Teste
INSERT INTO tb_usuarios (id, nome, email, matricula, senha_hash, curso) VALUES 
(1, 'Pedro Henrique', 'pedro.andrade@aluno.uerj.br', '20221000001', 'senha123', 'Ciência da Computação')
ON CONFLICT (id) DO NOTHING;