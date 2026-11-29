import mongoose from 'mongoose';

async function connectDB(uri) {
  if (!uri) throw new Error('MONGO_URI is required');
  await mongoose.connect(uri);
  console.log('MongoDB connected');
}
export default connectDB;
