const mongoose = require('mongoose');
const env = require('./env');

/**
 * Connect Mongoose to MongoDB using configured MONGO_URI.
 */
async function connectDB(uri = env.mongoUri) {
  await mongoose.connect(uri);
  return mongoose.connection;
}

module.exports = { connectDB };
