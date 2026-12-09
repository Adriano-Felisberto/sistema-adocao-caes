const express = require('express');
const router = express.Router();

const loginController = require('./src/controllers/loginControllers');
const registerController = require('./src/controllers/registerController');
const accountController = require('./src/controllers/accountController');
const requireAuth = require('./src/middlewares/requireAuth');
const requireShelterAuth = require('./src/middlewares/requireShelterAuth');
const csrfProtection = require('./src/middlewares/csrfProtection');
const homePageController = require('./src/controllers/homePageControllers');
const catalogController = require('./src/controllers/catalogController');
const shelterRequestController = require('./src/controllers/shelterRequestController');
const shelterManagementController = require('./src/controllers/shelterManagementController');
const adoptionController = require('./src/controllers/adoptionController');

router.get('/', homePageController.paginaInicial);
router.get('/login', loginController.paginaInicial);
router.post('/login', loginController.autenticar);
router.post('/logout', loginController.sair);
router.get('/register', registerController.paginaInicial);
router.post('/register', registerController.cadastrar);
router.get('/account', requireAuth, accountController.dashboard);
router.post('/account/adoptions/:id/cancel', requireAuth, adoptionController.cancelForAdopter);
router.get('/shelter/dashboard', requireShelterAuth, shelterManagementController.dashboard);
router.post('/shelter/adoptions/:id/status', requireShelterAuth, adoptionController.reviewForShelter);
router.post('/shelter/profile', requireShelterAuth, shelterManagementController.updateShelter);
router.post(
    '/shelter/dogs',
    requireShelterAuth,
    shelterManagementController.uploadDogPhotos,
    csrfProtection.verify,
    shelterManagementController.addDog
);
router.post('/shelter/dogs/:id/update', requireShelterAuth, shelterManagementController.updateDog);
router.post('/shelter/dogs/:id/delete', requireShelterAuth, shelterManagementController.removeDog);

router.get('/homePage', homePageController.paginaInicial);
router.get('/dogs', catalogController.listDogs);
router.post('/dogs/:id/adoptions', requireAuth, adoptionController.request);
router.get('/dogs/mysql/:id', catalogController.mysqlDogDetails);
router.get('/dogs/:id', catalogController.dogDetails);
router.get('/shelters', catalogController.listShelters);
router.get('/shelters/:id', catalogController.shelterDetails);
router.get('/about', catalogController.about);
router.get('/shelter/register', shelterRequestController.form);
router.post('/shelter/register', shelterRequestController.submit);

router.use((req, res) => {
    res.status(404).render('notFound');
});

module.exports = router;