require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./DB/connection');

const PORT = Number(process.env.PORT) || 5000;
async function start() {
  if (process.env.MONGO_URI) await connectDB(process.env.MONGO_URI);
  app.listen(PORT, () => console.log(`Koda Store API listening on port ${PORT}`));
}
start().catch((error) => {
  console.error('Failed to start server:', error.message);
  mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
