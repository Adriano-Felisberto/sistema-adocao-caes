-- =====================================
-- BANCO DE DADOS: ADOCAO DE CACHORROS
-- =====================================

DROP DATABASE IF EXISTS adocao_cachorros;

CREATE DATABASE adocao_cachorros;
USE adocao_cachorros;

-- =====================================
-- 1. CRIANDO AS TABELAS
-- =====================================

CREATE TABLE Abrigo (
    id_abrigo INT NOT NULL AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    endereco VARCHAR(200) NOT NULL,
    telefone VARCHAR(20) NOT NULL,
    PRIMARY KEY (id_abrigo)
) ENGINE=InnoDB;

CREATE TABLE Cachorro (
    id_cachorro INT NOT NULL AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    raca VARCHAR(100) NOT NULL,
    sexo VARCHAR(10) NOT NULL,
    porte VARCHAR(20) NOT NULL,
    idade INT NOT NULL,
    cor VARCHAR(50) NOT NULL,
    situacao VARCHAR(30) NOT NULL DEFAULT 'Disponível',
    idAbrigo INT NOT NULL,
    PRIMARY KEY (id_cachorro),
    CONSTRAINT fk_cachorro_abrigo
        FOREIGN KEY (idAbrigo) REFERENCES Abrigo(id_abrigo)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE Adotante (
    id_adotante INT NOT NULL AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    cpf CHAR(11) NOT NULL,
    endereco VARCHAR(200) NOT NULL,
    telefone VARCHAR(20) NOT NULL,
    PRIMARY KEY (id_adotante),
    UNIQUE KEY uq_adotante_cpf (cpf)
) ENGINE=InnoDB;

CREATE TABLE Adocao (
    id_adocao INT NOT NULL AUTO_INCREMENT,
    status VARCHAR(30) NOT NULL DEFAULT 'Em análise',
    data_adocao DATE NOT NULL,
    observacoes VARCHAR(255),
    idcachorro INT NOT NULL,
    idAdotante INT NOT NULL,
    PRIMARY KEY (id_adocao),
    CONSTRAINT fk_adocao_cachorro
        FOREIGN KEY (idcachorro) REFERENCES Cachorro(id_cachorro)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_adocao_adotante
        FOREIGN KEY (idAdotante) REFERENCES Adotante(id_adotante)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;

-- =====================================
-- 2. CRIANDO OS ÍNDICES
-- =====================================

CREATE INDEX idx_cachorro_situacao ON Cachorro(situacao);
CREATE INDEX idx_cachorro_abrigo ON Cachorro(idAbrigo);
CREATE INDEX idx_adocao_cachorro ON Adocao(idcachorro);
CREATE INDEX idx_adocao_adotante ON Adocao(idAdotante);

-- =====================================
-- 3. CRIANDO O TRIGGER
-- Ao inserir uma adoção concluída,
-- o cachorro será marcado como adotado.
-- =====================================

DELIMITER $$

CREATE TRIGGER trg_adocao_atualiza_cachorro
AFTER INSERT ON Adocao
FOR EACH ROW
BEGIN
    IF NEW.status = 'Concluída' THEN
        UPDATE Cachorro
        SET situacao = 'Adotado'
        WHERE id_cachorro = NEW.idcachorro;
    END IF;
END$$

DELIMITER ;

-- =====================================
-- 4. INSERINDO 10 REGISTROS EM ABRIGO
-- =====================================

INSERT INTO Abrigo (nome, endereco, telefone) VALUES
('Abrigo Patinhas Felizes', 'Rua das Flores, 120 - Sapé/PB', '(83) 99999-1111'),
('Lar dos Amigos Peludos', 'Av. Principal, 450 - João Pessoa/PB', '(83) 98888-2222'),
('Casa do Vira-Lata', 'Rua do Sol, 33 - Campina Grande/PB', '(83) 97777-3333'),
('Anjos de Quatro Patas', 'Rua da Paz, 80 - Santa Rita/PB', '(83) 96666-4444'),
('Refúgio Animal', 'Av. Brasil, 900 - Bayeux/PB', '(83) 95555-5555'),
('Amigo Fiel', 'Rua XV de Novembro, 15 - Cabedelo/PB', '(83) 94444-6666'),
('Abrigo Esperança', 'Rua Nova, 210 - Guarabira/PB', '(83) 93333-7777'),
('Pata Amiga', 'Rua Central, 77 - Mamanguape/PB', '(83) 92222-8888'),
('Cantinho dos Pets', 'Av. Epitácio Pessoa, 1200 - João Pessoa/PB', '(83) 91111-9999'),
('Resgate Pet', 'Rua Verde, 5 - Sapé/PB', '(83) 90000-0000');

-- =====================================
-- 5. INSERINDO 10 REGISTROS EM CACHORRO
-- =====================================

INSERT INTO Cachorro (nome, raca, sexo, porte, idade, cor, idAbrigo) VALUES
('Thor', 'Vira-lata', 'Macho', 'Médio', 3, 'Caramelo', 1),
('Luna', 'Labrador', 'Fêmea', 'Grande', 2, 'Preta', 1),
('Mel', 'Poodle', 'Fêmea', 'Pequeno', 5, 'Branca', 2),
('Bidu', 'Beagle', 'Macho', 'Médio', 4, 'Tricolor', 2),
('Rex', 'Pastor Alemão', 'Macho', 'Grande', 6, 'Preto e Marrom', 3),
('Nina', 'Shih Tzu', 'Fêmea', 'Pequeno', 1, 'Branca e Marrom', 4),
('Bob', 'Golden Retriever', 'Macho', 'Grande', 3, 'Dourado', 5),
('Lola', 'Pinscher', 'Fêmea', 'Pequeno', 7, 'Marrom', 6),
('Zeca', 'Vira-lata', 'Macho', 'Médio', 2, 'Preto', 7),
('Bela', 'Border Collie', 'Fêmea', 'Médio', 4, 'Preto e Branco', 8);

-- =====================================
-- 6. INSERINDO 10 REGISTROS EM ADOTANTE
-- =====================================

INSERT INTO Adotante (nome, cpf, endereco, telefone) VALUES
('Maria Silva', '12345678901', 'Rua A, 10 - Sapé/PB', '(83) 97777-1010'),
('João Souza', '98765432100', 'Rua B, 55 - João Pessoa/PB', '(83) 96666-2020'),
('Ana Costa', '11122233344', 'Rua C, 78 - Campina Grande/PB', '(83) 95555-3030'),
('Carlos Lima', '55566677788', 'Rua D, 120 - Santa Rita/PB', '(83) 94444-4040'),
('Fernanda Alves', '22233344455', 'Rua E, 34 - Bayeux/PB', '(83) 93333-5050'),
('Pedro Santos', '33344455566', 'Rua F, 90 - Cabedelo/PB', '(83) 92222-6060'),
('Juliana Rocha', '44455566677', 'Rua G, 15 - Guarabira/PB', '(83) 91111-7070'),
('Rafael Mendes', '66677788899', 'Rua H, 200 - Mamanguape/PB', '(83) 90000-8080'),
('Beatriz Ferreira', '77788899900', 'Rua I, 63 - João Pessoa/PB', '(83) 98888-9090'),
('Lucas Oliveira', '88899900011', 'Rua J, 41 - Sapé/PB', '(83) 97777-0101');

-- =====================================
-- 7. INSERINDO 10 REGISTROS EM ADOCAO
-- =====================================

INSERT INTO Adocao (status, data_adocao, observacoes, idcachorro, idAdotante) VALUES
('Concluída', '2026-09-10', 'Adoção sem problemas, casa com quintal.', 4, 2),
('Concluída', '2026-09-22', 'Adotante já possui outro cachorro.', 1, 1),
('Concluída', '2026-10-05', 'Família com crianças, cão se adaptou bem.', 3, 3),
('Em análise', '2026-10-18', 'Aguardando visita ao local.', 5, 4),
('Concluída', '2026-10-20', 'Apartamento com tela de proteção.', 6, 5),
('Cancelada', '2026-10-25', 'Adotante desistiu antes da entrega.', 7, 6),
('Em análise', '2026-11-02', 'Documentação pendente.', 8, 7),
('Concluída', '2026-11-05', 'Adoção aprovada na primeira entrevista.', 2, 8),
('Em análise', '2026-11-10', 'Segunda adoção do mesmo adotante em análise.', 9, 2),
('Em análise', '2026-11-15', 'Aguardando comprovante de residência.', 10, 10);

-- =====================================
-- PARTE 3 - 20 OPERAÇÕES
-- UPDATE, ALTER TABLE E DELETE
-- =====================================

SET SQL_SAFE_UPDATES = 0;

-- 01) UPDATE simples: alterar telefone de um abrigo

UPDATE Abrigo
SET telefone = '(83) 98100-0001'
WHERE id_abrigo = 1;

-- 02) UPDATE com IN: cães com adoção em andamento

UPDATE Cachorro
SET situacao = 'Em processo de adoção'
WHERE id_cachorro IN (5, 8, 10);

-- 03) UPDATE com cálculo: aumentar em 1 ano a idade dos cães do abrigo 1

UPDATE Cachorro
SET idade = idade + 1
WHERE idAbrigo = 1;

-- 04) UPDATE usando CPF como condição

UPDATE Adotante
SET endereco = 'Rua Nova, 300 - Sapé/PB'
WHERE cpf = '12345678901';

-- 05) UPDATE em Adocao: aprovar adoção em análise

UPDATE Adocao
SET status = 'Concluída',
    observacoes = 'Visita realizada e adoção aprovada.'
WHERE id_adocao = 4;

-- 06) UPDATE: marcar como adotado o cão da adoção aprovada

UPDATE Cachorro
SET situacao = 'Adotado'
WHERE id_cachorro = 5;

-- 07) UPDATE com LIKE e AND

UPDATE Cachorro
SET cor = 'Caramelo claro'
WHERE nome LIKE 'T%' AND raca = 'Vira-lata';

-- 08) UPDATE com BETWEEN

UPDATE Adocao
SET observacoes = 'Visita de acompanhamento agendada.'
WHERE data_adocao BETWEEN '2026-10-01' AND '2026-10-31'
AND status = 'Concluída';

-- 09) UPDATE: renomear um abrigo

UPDATE Abrigo
SET nome = 'Abrigo Resgate Pet'
WHERE id_abrigo = 10;

-- 10) ALTER TABLE ADD: coluna de vacinação

ALTER TABLE Cachorro
ADD COLUMN vacinado BOOLEAN NOT NULL DEFAULT FALSE;

-- 11) UPDATE com OR

UPDATE Cachorro
SET vacinado = TRUE
WHERE idade >= 3 OR porte = 'Grande';

-- 12) ALTER TABLE ADD: coluna de e-mail

ALTER TABLE Adotante
ADD COLUMN email VARCHAR(100);

-- 13) UPDATE com IS NULL e CONCAT

UPDATE Adotante
SET email = CONCAT('adotante', id_adotante, '@email.com')
WHERE email IS NULL;

-- 14) ALTER TABLE MODIFY: aumentar tamanho do telefone

ALTER TABLE Abrigo
MODIFY telefone VARCHAR(25) NOT NULL;

-- 15) UPDATE: cancelar uma adoção

UPDATE Adocao
SET status = 'Cancelada',
    observacoes = 'Adotante desistiu do processo.'
WHERE id_adocao = 10;

-- 16) UPDATE: cão da adoção cancelada volta a ficar disponível

UPDATE Cachorro
SET situacao = 'Disponível'
WHERE id_cachorro = 10;

-- 17) DELETE com condições

DELETE FROM Adocao
WHERE status = 'Cancelada'
AND data_adocao < '2026-12-01';

-- 18) DELETE com subconsulta: remover abrigo sem cães

DELETE FROM Abrigo
WHERE nome LIKE '%Resgate Pet%'
AND id_abrigo NOT IN (
    SELECT DISTINCT idAbrigo FROM Cachorro
);

-- 19) DELETE com subconsulta: remover adotante sem adoção

DELETE FROM Adotante
WHERE id_adotante = 9
AND id_adotante NOT IN (
    SELECT DISTINCT idAdotante FROM Adocao
);

-- 20) DELETE: remover cão sem adoção registrada

DELETE FROM Cachorro
WHERE id_cachorro = 7
AND id_cachorro NOT IN (
    SELECT DISTINCT idcachorro FROM Adocao
);

SET SQL_SAFE_UPDATES = 1;

-- =====================================
-- PARTE 4 - 20 CONSULTAS (SELECT)
-- =====================================

-- 01) TODOS OS CÃES

CREATE OR REPLACE VIEW todos_os_caes AS
SELECT * FROM Cachorro;

SELECT * FROM todos_os_caes;

-- 02) SÓ AS FÊMEAS

CREATE OR REPLACE VIEW femeas AS
SELECT * FROM Cachorro
WHERE sexo = 'Fêmea';

SELECT * FROM femeas;

-- 03) SÓ OS MACHOS

CREATE OR REPLACE VIEW machos AS
SELECT * FROM Cachorro
WHERE sexo = 'Macho';

SELECT * FROM machos;

-- 04) CÃES DE PORTE PEQUENO

CREATE OR REPLACE VIEW porte_pequeno AS
SELECT * FROM Cachorro
WHERE porte = 'Pequeno';

SELECT * FROM porte_pequeno;

-- 05) CÃES DE PORTE GRANDE

CREATE OR REPLACE VIEW porte_grande AS
SELECT * FROM Cachorro
WHERE porte = 'Grande';

SELECT * FROM porte_grande;

-- 06) CÃES CUJO NOME COMEÇA COM B

CREATE OR REPLACE VIEW nome_comeca_com_b AS
SELECT * FROM Cachorro
WHERE nome LIKE 'B%';

SELECT * FROM nome_comeca_com_b;

-- 07) CÃES DE RAÇAS ESPECÍFICAS

CREATE OR REPLACE VIEW racas_selecionadas AS
SELECT * FROM Cachorro
WHERE raca IN ('Labrador', 'Poodle', 'Beagle', 'Golden Retriever');

SELECT * FROM racas_selecionadas;

-- 08) CÃES DE PORTE MÉDIO

CREATE OR REPLACE VIEW porte_medio AS
SELECT * FROM Cachorro
WHERE porte = 'Médio';

SELECT * FROM porte_medio;

-- 09) ESTATÍSTICAS DE IDADE

CREATE OR REPLACE VIEW estatisticas_idade AS
SELECT COUNT(*) AS total_caes,
       SUM(idade) AS soma_idades,
       ROUND(AVG(idade), 1) AS idade_media,
       MAX(idade) AS maior_idade,
       MIN(idade) AS menor_idade
FROM Cachorro;

SELECT * FROM estatisticas_idade;

-- 10) QUANTIDADE DE CÃES POR SITUAÇÃO

CREATE OR REPLACE VIEW caes_por_situacao AS
SELECT situacao, COUNT(*) AS quantidade
FROM Cachorro
GROUP BY situacao;

SELECT * FROM caes_por_situacao;

-- 11) ABRIGOS COM 2 OU MAIS CÃES

CREATE OR REPLACE VIEW abrigos_com_2_ou_mais_caes AS
SELECT idAbrigo, COUNT(*) AS total_caes
FROM Cachorro
GROUP BY idAbrigo
HAVING COUNT(*) >= 2;

SELECT * FROM abrigos_com_2_ou_mais_caes;

-- 12) CÃES COM OS DADOS DO ABRIGO

CREATE OR REPLACE VIEW caes_com_abrigo AS
SELECT c.*,
       a.nome AS abrigo,
       a.endereco AS endereco_abrigo,
       a.telefone AS telefone_abrigo
FROM Cachorro c
INNER JOIN Abrigo a ON a.id_abrigo = c.idAbrigo;

SELECT * FROM caes_com_abrigo ORDER BY abrigo;

-- 13) ABRIGOS SEM CÃES

CREATE OR REPLACE VIEW abrigos_sem_caes AS
SELECT a.id_abrigo, a.nome
FROM Abrigo a
LEFT JOIN Cachorro c ON c.idAbrigo = a.id_abrigo
WHERE c.id_cachorro IS NULL;

SELECT * FROM abrigos_sem_caes;

-- 14) HISTÓRICO COMPLETO DE ADOÇÕES

CREATE OR REPLACE VIEW historico_de_adocoes AS
SELECT ad.id_adocao,
       ad.data_adocao,
       ad.status,
       c.*,
       t.nome AS adotante,
       ab.nome AS abrigo
FROM Adocao ad
INNER JOIN Cachorro c ON c.id_cachorro = ad.idcachorro
INNER JOIN Adotante t ON t.id_adotante = ad.idAdotante
INNER JOIN Abrigo ab ON ab.id_abrigo = c.idAbrigo;

SELECT * FROM historico_de_adocoes ORDER BY data_adocao DESC;

-- 15) ADOTANTES COM MAIS DE UMA ADOÇÃO

CREATE OR REPLACE VIEW adotantes_com_mais_de_1_adocao AS
SELECT t.nome, COUNT(ad.id_adocao) AS total_adocoes
FROM Adotante t
INNER JOIN Adocao ad ON ad.idAdotante = t.id_adotante
GROUP BY t.id_adotante, t.nome
HAVING COUNT(ad.id_adocao) > 1;

SELECT * FROM adotantes_com_mais_de_1_adocao;

-- 16) CÃES SEM ADOÇÃO CONCLUÍDA

CREATE OR REPLACE VIEW caes_sem_adocao_concluida AS
SELECT *
FROM Cachorro
WHERE id_cachorro NOT IN (
    SELECT idcachorro
    FROM Adocao
    WHERE status = 'Concluída'
);

SELECT * FROM caes_sem_adocao_concluida;

-- 17) ADOTANTES QUE NUNCA REALIZARAM ADOÇÃO

CREATE OR REPLACE VIEW adotantes_sem_adocao AS
SELECT t.id_adotante, t.nome, t.telefone
FROM Adotante t
LEFT JOIN Adocao ad ON ad.idAdotante = t.id_adotante
WHERE ad.id_adocao IS NULL;

SELECT * FROM adotantes_sem_adocao;

-- 18) CÃES CLASSIFICADOS POR FAIXA ETÁRIA

CREATE OR REPLACE VIEW caes_por_faixa_etaria AS
SELECT c.*,
       CASE
           WHEN c.idade <= 2 THEN 'Filhote'
           WHEN c.idade BETWEEN 3 AND 5 THEN 'Adulto'
           ELSE 'Idoso'
       END AS faixa_etaria
FROM Cachorro c;

SELECT * FROM caes_por_faixa_etaria ORDER BY idade;

-- 19) ABRIGOS COM PELO MENOS UM CÃO DISPONÍVEL

CREATE OR REPLACE VIEW abrigos_com_cao_disponivel AS
SELECT a.nome, a.endereco
FROM Abrigo a
WHERE EXISTS (
    SELECT 1
    FROM Cachorro c
    WHERE c.idAbrigo = a.id_abrigo
    AND c.situacao = 'Disponível'
);

SELECT * FROM abrigos_com_cao_disponivel;

-- 20) QUANTIDADE DE ADOÇÕES POR MÊS

CREATE OR REPLACE VIEW adocoes_por_mes AS
SELECT MONTH(data_adocao) AS mes,
       COUNT(*) AS total_adocoes
FROM Adocao
GROUP BY MONTH(data_adocao);

SELECT * FROM adocoes_por_mes ORDER BY mes;

-- =====================================
-- FIM DO SCRIPT
-- =====================================
