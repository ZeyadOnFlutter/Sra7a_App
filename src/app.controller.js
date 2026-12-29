import connectDB from './DB/connection.js';
import { authRouter, messageRouter, userRouter } from './Modules/index.js';
import { sendEmail } from './Utils/Email/nodemailer.email.js';
import { BadRequestException, globalErrorHandler } from './Utils/Response/error.response.js';
import successResponse from './Utils/Response/success.response.js';
import cors from 'cors';
import path from 'node:path';
const bootstrap = async (app, express) => {
  app.use(express.json(), cors());

  await connectDB();

  app.get('/', (req, res) => {
    successResponse({ res, statusCode: 200, message: 'Hello From Sra7a Application' });
  });
  // await sendEmail({ to: 'ahmadabed.7651@gmail.com', text: 'Hello From Sra7a App' });
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/message', messageRouter);
  app.use('/api/v1/user', userRouter);
  app.use('/Uploads', express.static(path.resolve('./src/Uploads')));
  app.all('/*dummy', (req, res) => {
    throw BadRequestException({ message: 'Not Found Handler!' });
  });

  app.use(globalErrorHandler);
};

export default bootstrap;
