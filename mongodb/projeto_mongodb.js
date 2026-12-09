// =====================================================
// PROJETO: SISTEMA DE ADOÇÃO DE CACHORROS
// Banco de dados: adocao_cachorros
// Executar com: mongosh --file projeto_mongodb.js
// =====================================================

// Seleciona o banco de dados do projeto.
// Se ele ainda não existir, o MongoDB irá criá-lo.
db = db.getSiblingDB("adocao_cachorros");

// =====================================================
// 1. INSERÇÃO DOS ABRIGOS
// insertOne() insere um documento por vez.
// =====================================================

db.abrigos.insertOne({
    _id: "6afeec5f23bffbb558f3c912",
    nome: "abrigo esperança",
    telefone: "83 99834-2369",
    endereco: "rua cincero 183"
});

db.abrigos.insertOne({
    _id: "6afeecc623bffbb558f3c914",
    nome: "abrigo nathielly",
    telefone: "83 2348-3545",
    endereco: "rua nova"
});

db.abrigos.insertOne({
    _id: "6afeecdd23bffbb558f3c915",
    nome: "abrigo andressa",
    telefone: "83 3573-5797",
    endereco: "rua noel 790"
});

db.abrigos.insertOne({
    _id: "6afeed1623bffbb558f3c917",
    nome: "abrigo maria isabelly",
    telefone: "83 2381-6486",
    endereco: "rua pedrosa 596"
});

db.abrigos.insertOne({
    _id: "6afeed2e23bffbb558f3c918",
    nome: "abrigo davi",
    telefone: "83 5687-1233",
    endereco: "rua santa ana 459"
});

db.abrigos.insertOne({
    _id: "6afeed5823bffbb558f3c919",
    nome: "abrigo josé",
    telefone: "83 2731-4385",
    endereco: "rua tambau 123"
});

db.abrigos.insertOne({
    _id: "6afeed8223bffbb558f3c91a",
    nome: "abrigo ana luiza",
    telefone: "83 4956-2342",
    endereco: "rua magazine 678"
});

db.abrigos.insertOne({
    _id: "6afeedbf23bffbb558f3c91b",
    nome: "abrigo bolinha",
    telefone: "83 2384-6786",
    endereco: "rua dom pedro II 464"
});

db.abrigos.insertOne({
    _id: "6b002b49cbce924d7f22615e",
    nome: "abrigo de ana",
    telefone: "83 99821-1231",
    endereco: "rua do beco 112"
});

db.abrigos.insertOne({
    _id: "6b002b5dcbce924d7f22615f",
    nome: "abrigo de carlos",
    telefone: "83 12831-4568",
    endereco: "rua do gato 68"
});

db.abrigos.insertOne({
    _id: "6b002b76cbce924d7f226160",
    nome: "abrigo de marcos",
    telefone: "83 3843-1283",
    endereco: "rua do papagaio 239"
});

db.abrigos.insertOne({
    _id: "6b002b96cbce924d7f226161",
    nome: "abrigo de arthur",
    telefone: "83 1283-231",
    endereco: "rua castelo branco 129"
});

db.abrigos.insertOne({
    _id: "6b002bbbcbce924d7f226162",
    nome: "abrigo de sofia",
    telefone: "83 4583-2383",
    endereco: "rua nova 1273"
});

db.abrigos.insertOne({
    _id: "6b002bf0cbce924d7f226163",
    nome: "abrigo a",
    telefone: "83 1283-1238",
    endereco: "rua santa ana 238"
});

db.abrigos.insertOne({
    _id: "6b002c0ccbce924d7f226164",
    nome: "abrigo b",
    telefone: "83 2822-1238",
    endereco: "rua pedrosa 228"
});

db.abrigos.insertOne({
    _id: "6b002c21cbce924d7f226165",
    nome: "abrigo c",
    telefone: "83 3427-4567",
    endereco: "rua feliciano 769"
});

db.abrigos.insertOne({
    _id: "6b002c3dcbce924d7f226166",
    nome: "abrigo d",
    telefone: "83 5845-5979",
    endereco: "rua cardoso 587"
});

db.abrigos.insertOne({
    _id: "6b002c54cbce924d7f226167",
    nome: "abrigo e",
    telefone: "83 3722-4686",
    endereco: "rua cincero 899"
});

// =====================================================
// 2. INSERÇÃO DOS ADOTANTES
// =====================================================

db.adotantes.insertOne({
    _id: "6aff475182b5831a8ee98b4d",
    nome: "Ana Oliveira",
    cpf: "23456789012",
    endereco: "Rua Central 250",
    telefone: "83987654322"
});

db.adotantes.insertOne({
    _id: "6aff475f82b5831a8ee98b4e",
    nome: "Pedro Santos",
    cpf: "34567890123",
    endereco: "Avenida Brasil 300",
    telefone: "83987654323"
});

db.adotantes.insertOne({
    _id: "6aff477082b5831a8ee98b4f",
    nome: "Mariana Costa",
    cpf: "45678901234",
    endereco: "Rua das Acácias 80",
    telefone: "82 1283-1232"
});

db.adotantes.insertOne({
    _id: "6aff477f82b5831a8ee98b50",
    nome: "Lucas Ferreira",
    cpf: "56789012345",
    endereco: "rua nova 281",
    telefone: "83987654325"
});

db.adotantes.insertOne({
    _id: "6aff478e82b5831a8ee98b51",
    nome: "Julia Almeida",
    cpf: "67890123456",
    endereco: "Rua do Sol 90",
    telefone: "83987654326"
});

db.adotantes.insertOne({
    _id: "6aff479a82b5831a8ee98b52",
    nome: "Rafael Gomes",
    cpf: "78901234567",
    endereco: "Avenida Epitácio 500",
    telefone: "83987654327"
});

db.adotantes.insertOne({
    _id: "6aff47aa82b5831a8ee98b53",
    nome: "Beatriz Lima",
    cpf: "89012345678",
    endereco: "Rua Nova 160",
    telefone: "83987654328"
});

db.adotantes.insertOne({
    _id: "6aff47c282b5831a8ee98b54",
    nome: "Felipe Rodrigues",
    cpf: "90123456789",
    endereco: "Rua da Paz 220",
    telefone: "83987654329"
});

db.adotantes.insertOne({
    _id: "6aff47ce82b5831a8ee98b55",
    nome: "Camila Martins",
    cpf: "01234567890",
    endereco: "Rua Verde 70",
    telefone: "83987654330"
});

db.adotantes.insertOne({
    _id: "6b0352e46c33d1c0959ade56",
    nome: "Gabriel Oliveira",
    cpf: "12345678901",
    endereco: "Rua das Flores 145",
    telefone: "83987654331"
});

// =====================================================
// 3. INSERÇÃO DOS CACHORROS
// =====================================================

db.cachorros.insertOne({
    _id: "6aff3fba0169827396dcce7e",
    nome: "Thor",
    raca: "Pastor Alemão",
    sexo: "Macho",
    porte: "Grande",
    idade: 4,
    cor: "Preta e marrom",
    situacao: "Adotado",
    id_abrigo: "6afeecc623bffbb558f3c914"
});

db.cachorros.insertOne({
    _id: "6aff3fc90169827396dcce7f",
    nome: "Mel",
    raca: "Poodle",
    sexo: "Fêmea",
    porte: "Pequeno",
    idade: 1,
    cor: "Branca",
    situacao: "Adotado",
    id_abrigo: "6afeecdd23bffbb558f3c915"
});

db.cachorros.insertOne({
    _id: "6aff3fd80169827396dcce80",
    nome: "Rex",
    raca: "Vira-lata",
    sexo: "Macho",
    porte: "Médio",
    idade: 6,
    cor: "Vermelho",
    situacao: "Adotado",
    id_abrigo: "6b002bf0cbce924d7f226163"
});

db.cachorros.insertOne({
    _id: "6aff3fea0169827396dcce81",
    nome: "Nina",
    raca: "Shih-tzu",
    sexo: "Fêmea",
    porte: "Pequeno",
    idade: 1,
    cor: "Branca e marrom",
    situacao: "Adotado",
    id_abrigo: "6afeed1623bffbb558f3c917"
});

db.cachorros.insertOne({
    _id: "6aff3ffb0169827396dcce82",
    nome: "Max",
    raca: "Beagle",
    sexo: "Macho",
    porte: "Grande",
    idade: 3,
    cor: "Tricolor",
    situacao: "Adotado",
    id_abrigo: "6afeed2e23bffbb558f3c918"
});

db.cachorros.insertOne({
    _id: "6aff402a0169827396dcce85",
    nome: "Amora",
    raca: "Vira-lata",
    sexo: "Fêmea",
    porte: "Médio",
    idade: 1,
    cor: "Caramelo",
    situacao: "Adotado",
    id_abrigo: "6afeedbf23bffbb558f3c91b"
});

db.cachorros.insertOne({
    _id: "6b03529068bd4519e79c5aa2",
    nome: "Bob",
    raca: "Golden Retriever",
    sexo: "Macho",
    porte: "Grande",
    idade: 2,
    cor: "Dourada",
    situacao: "Adotado",
    id_abrigo: "6afeec5f23bffbb558f3c912"
});

db.cachorros.insertOne({
    _id: "6b03529068bd4519e79c5aa3",
    nome: "Luna",
    raca: "Labrador",
    sexo: "Fêmea",
    porte: "Grande",
    idade: 3,
    cor: "Preta",
    situacao: "Adotado",
    id_abrigo: "6afeecc623bffbb558f3c914"
});

db.cachorros.insertOne({
    _id: "6b03529068bd4519e79c5aa4",
    nome: "Fred",
    raca: "Pinscher",
    sexo: "Macho",
    porte: "Pequeno",
    idade: 5,
    cor: "Marrom",
    situacao: "Adotado",
    id_abrigo: "6afeecdd23bffbb558f3c915"
});

db.cachorros.insertOne({
    _id: "6b03529068bd4519e79c5aa5",
    nome: "Belinha",
    raca: "Yorkshire",
    sexo: "Fêmea",
    porte: "Pequeno",
    idade: 2,
    cor: "Cinza e dourada",
    situacao: "Adotado",
    id_abrigo: "6afeed1623bffbb558f3c917"
});

// =====================================================
// 4. INSERÇÃO DAS ADOÇÕES
// =====================================================

db.adocoes.insertOne({
    _id: "6aff4d7dc356a6fbd34ae386",
    status: "Concluída",
    data_adocao: ISODate("2026-10-16"),
    observacoes: "Cachorro entregue ao novo tutor.",
    id_cachorro: "6aff3fd80169827396dcce80",
    id_adotante: "6aff477082b5831a8ee98b4f"
});

db.adocoes.insertOne({
    _id: "6aff4d94c356a6fbd34ae388",
    status: "Concluída",
    data_adocao: ISODate("2026-10-20"),
    observacoes: "Adaptação inicial concluída.",
    id_cachorro: "6aff3fea0169827396dcce81",
    id_adotante: "6aff478e82b5831a8ee98b51"
});

db.adocoes.insertOne({
    _id: "6aff4da9c356a6fbd34ae38a",
    status: "Concluída",
    data_adocao: ISODate("2026-10-24"),
    observacoes: "Adoção finalizada.",
    id_cachorro: "6aff3ffb0169827396dcce82",
    id_adotante: "6aff47aa82b5831a8ee98b53"
});

db.adocoes.insertOne({
    _id: "6aff4dbcc356a6fbd34ae38c",
    status: "Concluída",
    data_adocao: ISODate("2026-10-28"),
    observacoes: "Adoção concluída com sucesso.",
    id_cachorro: "6aff402a0169827396dcce85",
    id_adotante: "6aff47ce82b5831a8ee98b55"
});

db.adocoes.insertOne({
    _id: "6b0355a84c7378d5af4732f7",
    status: "Concluída",
    data_adocao: ISODate("2026-11-18"),
    observacoes: "Adoção realizada com sucesso.",
    id_cachorro: "6aff3fba0169827396dcce7e",
    id_adotante: "6aff47c282b5831a8ee98b54"
});

db.adocoes.insertOne({
    _id: "6b0355a84c7378d5af4732f8",
    status: "Concluída",
    data_adocao: ISODate("2026-11-20"),
    observacoes: "Adotante recebeu todas as orientações.",
    id_cachorro: "6aff3fc90169827396dcce7f",
    id_adotante: "6b0352e46c33d1c0959ade56"
});

db.adocoes.insertOne({
    _id: "6b0358834fb946547b833da1",
    status: "Concluída",
    data_adocao: ISODate("2026-11-03"),
    observacoes: "Adoção realizada com sucesso.",
    id_cachorro: "6b03529068bd4519e79c5aa2",
    id_adotante: "6b0352e46c33d1c0959ade56"
});

db.adocoes.insertOne({
    _id: "6b0358834fb946547b833da2",
    status: "Concluída",
    data_adocao: ISODate("2026-11-07"),
    observacoes: "Animal entregue ao novo tutor.",
    id_cachorro: "6b03529068bd4519e79c5aa3",
    id_adotante: "6aff475f82b5831a8ee98b4e"
});

db.adocoes.insertOne({
    _id: "6b0358834fb946547b833da3",
    status: "Concluída",
    data_adocao: ISODate("2026-11-12"),
    observacoes: "Adotante recebeu orientações sobre os cuidados.",
    id_cachorro: "6b03529068bd4519e79c5aa4",
    id_adotante: "6aff477f82b5831a8ee98b50"
});

db.adocoes.insertOne({
    _id: "6b0358834fb946547b833da4",
    status: "Concluída",
    data_adocao: ISODate("2026-11-17"),
    observacoes: "Adoção finalizada com sucesso.",
    id_cachorro: "6b03529068bd4519e79c5aa5",
    id_adotante: "6aff479a82b5831a8ee98b52"
});

// =====================================================
// 5. 10 PROCEDIMENTOS DE ALTERAÇÃO
// updateOne() altera um documento que corresponda ao filtro.
// $set modifica o valor de um campo específico.
// =====================================================

// 1. Altera a cor do cachorro Thor.
db.cachorros.updateOne(
    { nome: "Thor" },
    { $set: { cor: "Preta" } }
);

// 2. Altera a cor da cachorra Mel.
db.cachorros.updateOne(
    { nome: "Mel" },
    { $set: { cor: "Branca e bege" } }
);

// 3. Altera a cor do cachorro Rex.
db.cachorros.updateOne(
    { nome: "Rex" },
    { $set: { cor: "Caramelo" } }
);

// 4. Altera a cor da cachorra Nina.
db.cachorros.updateOne(
    { nome: "Nina" },
    { $set: { cor: "Branca" } }
);

// 5. Altera a cor do cachorro Max.
db.cachorros.updateOne(
    { nome: "Max" },
    { $set: { cor: "Marrom e branca" } }
);

// 6. Altera a cor da cachorra Amora.
db.cachorros.updateOne(
    { nome: "Amora" },
    { $set: { cor: "Caramelo e branca" } }
);

// 7. Altera a cor do cachorro Bob.
db.cachorros.updateOne(
    { nome: "Bob" },
    { $set: { cor: "Dourada e branca" } }
);

// 8. Altera a cor da cachorra Luna.
db.cachorros.updateOne(
    { nome: "Luna" },
    { $set: { cor: "Preta e branca" } }
);

// 9. Altera a cor do cachorro Fred.
db.cachorros.updateOne(
    { nome: "Fred" },
    { $set: { cor: "Marrom e preto" } }
);

// 10. Altera a cor da cachorra Belinha.
db.cachorros.updateOne(
    { nome: "Belinha" },
    { $set: { cor: "Cinza" } }
);

// =====================================================
// 10 PROCEDIMENTOS DE EXCLUSÃO
// deleteOne() exclui um documento por vez.
// deleteMany() exclui todos os documentos encontrados.
// =====================================================

// 1. Exclui o cachorro Thor.
db.cachorros.deleteOne({ nome: "Thor" });

// 2. Exclui a cachorra Mel.
db.cachorros.deleteOne({ nome: "Mel" });

// 3. Exclui o cachorro Rex.
db.cachorros.deleteOne({ nome: "Rex" });

// 4. Exclui a cachorra Nina.
db.cachorros.deleteOne({ nome: "Nina" });

// 5. Exclui o cachorro Max.
db.cachorros.deleteOne({ nome: "Max" });

// 6. Exclui todos os cachorros de porte pequeno.
db.cachorros.deleteMany({ porte: "Pequeno" });

// 7. Exclui todos os cachorros da raça Vira-lata.
db.cachorros.deleteMany({ raca: "Vira-lata" });

// 8. Exclui todos os cachorros do sexo masculino.
db.cachorros.deleteMany({ sexo: "Macho" });

// 9. Exclui todos os cachorros com 1 ano de idade.
db.cachorros.deleteMany({ idade: 1 });

// 10. Exclui todos os cachorros com situação "Adotado".
db.cachorros.deleteMany({ situacao: "Adotado" });

// =====================================================
// 7. 10 CONSULTAS DE FILTRAGEM
// find() procura documentos que correspondem ao filtro.
// limit() limita a quantidade de resultados exibidos.
// =====================================================

// 1. Busca todos os cachorros do sexo masculino.
db.cachorros.find({ sexo: "Macho" });

// 2. Busca todos os cachorros do sexo feminino.
db.cachorros.find({ sexo: "Fêmea" });

// 3. Busca cachorros de porte pequeno.
db.cachorros.find({ porte: "Pequeno" });

// 4. Busca cachorros de porte grande.
db.cachorros.find({ porte: "Grande" });

// 5. Busca cachorros da raça Vira-lata.
db.cachorros.find({ raca: "Vira-lata" });

// 6. Busca cachorros que tenham 1 ano de idade.
db.cachorros.find({ idade: 1 });

// 7. Busca cachorros que tenham 3 anos ou mais.
db.cachorros.find({ idade: { $gte: 3 } });

// 8. Busca cachorros que tenham sido adotados.
db.cachorros.find({ situacao: "Adotado" });

// 9. Busca somente os dois primeiros cachorros encontrados.
db.cachorros.find().limit(2);

// 10. Busca cachorros de porte pequeno e exibe no máximo 3 resultados.
db.cachorros.find({ porte: "Pequeno" }).limit(3);

// =====================================================
// 8. CONSULTAS COM LIMIT E ORDENAÇÃO
// sort() organiza os resultados.
// 1 = ordem crescente; -1 = ordem decrescente.
// =====================================================

// Exibe no máximo 5 cachorros.
db.cachorros.find().limit(5);

// Exibe os 3 cachorros mais novos primeiro.
db.cachorros.find().sort({ idade: 1 }).limit(3);

// Exibe os 3 cachorros mais velhos primeiro.
db.cachorros.find().sort({ idade: -1 }).limit(3);

// =====================================================
// 9. VISUALIZAÇÃO DOS DADOS
// pretty() organiza a exibição dos documentos.
// =====================================================

print("===== ABRIGOS =====");
db.abrigos.find().pretty();

print("===== ADOTANTES =====");
db.adotantes.find().pretty();

print("===== CACHORROS =====");
db.cachorros.find().pretty();

print("===== ADOÇÕES =====");
db.adocoes.find().pretty();
