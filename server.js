const express = require('express');
const session = require('express-session');
const crypto = require('crypto');
const app = express();
const routes = require('./routes');
const path = require('path');
const connectMongoDatabase = require('./src/config/mongo');
const connectMySqlDatabase = require('./src/config/mySql');
const csrfProtection = require('./src/middlewares/csrfProtection');

app.set('views', path.resolve(__dirname, 'src', 'views'));
app.set('view engine', 'ejs');

app.use(express.static(path.resolve(__dirname, 'public')));
app.use('/vendor/bootstrap', express.static(path.resolve(__dirname, 'node_modules', 'bootstrap', 'dist')));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(session({
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: app.get('env') === 'production'
    }
}));
app.use((req, res, next) => {
    res.locals.isShelterAuthenticated = Boolean(req.session.shelterMongoId);
    res.locals.isAdopterAuthenticated = Boolean(req.session.adopterMongoId);
    res.locals.isAuthenticated = Boolean(res.locals.isAdopterAuthenticated || res.locals.isShelterAuthenticated);
    next();
});
app.use(csrfProtection);

app.use(routes);

async function startServer() {
    const [mongoResult, mysqlResult] = await Promise.allSettled([
        connectMongoDatabase(),
        connectMySqlDatabase()
    ]);
    const connectionErrors = [];
    if (mongoResult.status === 'rejected') {
        connectionErrors.push(`MongoDB: ${mongoResult.reason.message}`);
    }
    if (mysqlResult.status === 'rejected') {
        connectionErrors.push(`MySQL: ${mysqlResult.reason.message}`);
    }
    if (connectionErrors.length === 2) {
        throw new Error(`Nenhum banco está disponível. ${connectionErrors.join('; ')}`);
    }
    if (connectionErrors.length) {
        console.error(`Servidor iniciando em modo degradado; as consultas usarão o banco disponível. ${connectionErrors.join('; ')}`);
    }

    app.listen(3000, () => {
        console.log('Servidor iniciado com sucesso!');
        console.log('URL: http://localhost:3000');
    });
}

startServer().catch((err) => {
    console.error('Erro ao iniciar o servidor:', err);
    process.exit(1);
});