import express from 'express';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import errorMiddleware from './middleware/error.middleware.js';
import authRouter from './routes/auth.routes.js';
import userRouter from './routes/user.routes.js';
import cartRouter from './routes/cart.routes.js';
import productRouter from './routes/product.routes.js';
import reviewRouter from './routes/review.routes.js';
import categoryRouter from './routes/category.routes.js';
import adminProductRouter from './routes/adminProduct.routes.js';
import orderRouter from './routes/order.routes.js';
import { stripeWebhook } from './controllers/order.controller.js';
import customerOrderRouter from './routes/customerOrder.routes.js';
import adminManagementRouter from './routes/adminManagement.routes.js';
import wishlistRouter from './routes/wishlist.routes.js';

const app = express();
app.disable('x-powered-by');
app.use(cors());

// Stripe webhook requires raw request body for signature verification before express.json()
app.post(
  '/api/v1/orders/webhook/stripe',
  express.raw({ type: 'application/json' }),
  stripeWebhook,
);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.get('/api/v1/health', (req, res) => {
  res.status(200).json({ data: { status: 'ok' } });
});

app.get('/api-docs', (_req, res) => {
  res.sendFile(fileURLToPath(new URL('./docs/swagger.html', import.meta.url)));
});
app.get('/api-docs/openapi.json', (_req, res) => {
  res.sendFile(fileURLToPath(new URL('./docs/openapi.json', import.meta.url)));
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/cart', cartRouter);
app.use('/api/v1/products', productRouter);
app.use('/api/v1/products', reviewRouter);
app.use('/api/v1/categories', categoryRouter);
app.use('/api/v1/admin/products', adminProductRouter);
app.use('/api/v1/orders', orderRouter);
app.use('/api/v1/orders', customerOrderRouter);
app.use('/api/v1/admin', adminManagementRouter);
app.use('/api/v1/wishlists', wishlistRouter);

app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } }));
app.use(errorMiddleware);

export default app;