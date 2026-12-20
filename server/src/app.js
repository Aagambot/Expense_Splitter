const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const authRoutes = require('./routes/authRoutes');
const groupRoutes = require('./routes/groupRoutes');
const { groupExpenseRouter, expenseRouter } = require('./routes/expenseRoutes');
const settlementRoutes = require('./routes/settlementRoutes');
const errorHandler = require('./middleware/errorHandler');
const AppError = require('./utils/AppError');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.clientOrigin,
  })
);
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/groups/:id/expenses', groupExpenseRouter);
app.use('/api/groups/:id', settlementRoutes);
app.use('/api/expenses', expenseRouter);

app.use((_req, _res, next) => {
  next(new AppError(404, 'Route not found'));
});

app.use(errorHandler);

module.exports = app;
