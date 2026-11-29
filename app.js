
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';

import healthRoutes from './routes/health.routes.js';
import errorMiddleware from './middleware/error.middleware.js';
import userRoutes from './routes/user.routes.js';
import authRouter from './routes/auth.routes.js';

const app = express();

app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
}

// Routes
app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1', userRoutes);

// 404 Handler
app.use((req, res) => {
    res.status(404).json({
        error: {
            code: 'NOT_FOUND',
            message: 'Route not found'
        }
    });
});

// Error Handler
app.use(errorMiddleware);

export default app;
