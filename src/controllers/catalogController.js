const catalog = require('../models/catalogRepository');
const adoptionRepository = require('../models/adoptionRepository');
const { consumeFlash } = require('../utils/flashMessage');
const whatsappPhone = require('../utils/whatsappPhone');

function dataError(res, error, operation) {
    console.error(`Erro ao ${operation}:`, error.message);
    return res.status(500).render('dataError');
}

exports.listDogs = async (req, res) => {
    const filters = {
        search: typeof req.query.search === 'string' ? req.query.search.trim() : '',
        age: typeof req.query.age === 'string' ? req.query.age : '',
        size: typeof req.query.size === 'string' ? req.query.size : '',
        sex: typeof req.query.sex === 'string' ? req.query.sex : '',
        situation: typeof req.query.situation === 'string' ? req.query.situation : '',
        shelter: typeof req.query.shelter === 'string' ? req.query.shelter : ''
    };

    try {
        const [filterOptions, shelters] = await Promise.all([
            catalog.dogFilterOptions(),
            catalog.listSheltersForDisplay()
        ]);
        const selectedAge = filters.age === '' ? undefined : Number(filters.age);
        const selectedShelterEntry = filters.shelter === ''
            ? null
            : shelters.find((entry) => entry.filterValue === filters.shelter);
        const selectedMysqlShelter = selectedShelterEntry?.source === 'mysql'
            || selectedShelterEntry?.source === 'mysql-fallback';
        const selectedShelter = selectedMysqlShelter
            ? undefined
            : selectedShelterEntry
                ? catalog.objectId(filters.shelter)
                : undefined;
        const mysqlShelterId = selectedMysqlShelter
            ? selectedShelterEntry.shelter.id_abrigo
            : undefined;
        const invalidFilter = filters.search.length > 100
            || (filters.age !== '' && (!Number.isInteger(selectedAge) || !filterOptions.ages.includes(selectedAge)))
            || (filters.size !== '' && !filterOptions.sizes.includes(filters.size))
            || (filters.sex !== '' && !filterOptions.sexes.includes(filters.sex))
            || (filters.situation !== '' && !filterOptions.situations.includes(filters.situation))
            || (filters.shelter !== '' && !selectedShelterEntry);

        if (invalidFilter) {
            return res.status(400).render('dogs', {
                dogs: [],
                shelters,
                ...filterOptions,
                filters,
                error: 'Um ou mais filtros não correspondem aos valores cadastrados.'
            });
        }

        const dogs = await catalog.listDogsForDisplay({
            name: filters.search,
            age: selectedAge,
            size: filters.size,
            sex: filters.sex,
            situation: filters.situation,
            shelterId: selectedShelter,
            mysqlShelterId
        });

        return res.render('dogs', {
            dogs,
            shelters,
            ...filterOptions,
            filters,
            error: null
        });
    } catch (error) {
        return dataError(res, error, 'consultar cachorros');
    }
};

exports.dogDetails = async (req, res) => {
    try {
        const versions = await catalog.findDog(req.params.id);
        if (versions.mysqlError || versions.mongoError) {
            throw new Error('Não foi possível verificar o vínculo do cachorro entre os bancos.');
        }
        if (
            !versions.mysql
            || !versions.mongo
            || !await catalog.isDogShelterLinked(versions.mysql, versions.mongo)
        ) {
            return res.status(404).render('notFound');
        }

        const dog = {
            ...versions.mongo,
            ...versions.mysql,
            _id: versions.mongo._id,
            id_abrigo: versions.mongo.id_abrigo,
            fotos: versions.mysql.fotos?.length
                ? versions.mysql.fotos
                : versions.mongo.fotos || []
        };
        const shelter = await catalog.findMysqlShelter(versions.mysql.idAbrigo);
        const shelterWhatsApp = shelter ? whatsappPhone(shelter.telefone) : null;
        let adoptionEligibility = null;
        if (req.session.adopterMongoId) {
            try {
                adoptionEligibility = dog._id
                    ? await adoptionRepository.requestEligibility(req.session.adopterMongoId, dog._id.toString())
                    : {
                        allowed: false,
                        reason: 'Este registro histórico não possui vínculo entre os bancos e não pode receber solicitações.'
                    };
            } catch (error) {
                console.error('Não foi possível validar se o cachorro aceita adoções:', error.message);
                adoptionEligibility = {
                    allowed: false,
                    reason: 'Não foi possível validar a disponibilidade da adoção agora. Tente novamente mais tarde.'
                };
            }
        }

        return res.render('dogDetails', {
            dog,
            shelter,
            shelterWhatsApp,
            adoptionEligibility,
            flash: consumeFlash(req)
        });
    } catch (error) {
        return dataError(res, error, 'consultar detalhes do cachorro');
    }
};

exports.mysqlDogDetails = async (req, res) => {
    try {
        const versions = await catalog.findLinkedDogByMysqlId(req.params.id);
        if (
            !versions
            || !await catalog.isDogShelterLinked(versions.mysql, versions.mongo)
        ) {
            return res.status(404).render('notFound');
        }
        return res.redirect(`/dogs/${versions.mongo._id}`);
    } catch (error) {
        return dataError(res, error, 'consultar detalhes do cachorro no MySQL');
    }
};

exports.listShelters = async (req, res) => {
    try {
        const shelters = (await catalog.listSheltersForDisplay()).map((entry) => ({
            ...entry,
            whatsappPhone: whatsappPhone(entry.shelter.telefone)
        }));
        return res.render('shelters', { shelters });
    } catch (error) {
        return dataError(res, error, 'consultar abrigos');
    }
};

exports.shelterDetails = async (req, res) => {
    try {
        const shelter = await catalog.findShelter(req.params.id);
        if (!shelter) {
            return res.status(404).render('notFound');
        }

        const dogs = await catalog.listDogsForDisplay({ shelterId: shelter._id });
        const shelterWhatsApp = whatsappPhone(shelter.telefone);
        return res.render('shelterDetails', {
            shelter,
            shelterWhatsApp,
            dogs
        });
    } catch (error) {
        return dataError(res, error, 'consultar detalhes do abrigo');
    }
};

exports.about = (req, res) => {
    res.render('about');
};
