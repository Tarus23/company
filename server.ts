import express, { Express } from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import { crmRouter } from './crm-routes';
import dotenv from 'dotenv';
import findConfig from 'find-config';
import * as Sentry from '@sentry/node';
import cron from 'node-cron';

import { sendDailyWelcomeMailJob } from './jobs/welcome-mail';
import { checkDatabaseConnection } from './dbUtil';
import { createKnexConnection, getKnexInstance } from './knexUtils';
import http from 'http';
import { Server, Socket } from 'socket.io';
import { isAuthenticatedUserByIp } from "./server/middleware/auth.middleware";

const envPath = findConfig('.env');
//dotenv.config({ path: envPath ? envPath.toString() : undefined });
dotenv.config();
//dotenv.config({ path: envPath?.toString() });
if (process.env.ENVIRONMENT === 'production') {
  console.error = function () {};
}

const app: Express = express();

const port = process.env.PORT || 3000;
app.use(Sentry.Handlers.requestHandler() as express.RequestHandler);
app.use(Sentry.Handlers.tracingHandler());
//app.use(bodyParser.json());

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: [
      'http://localhost:3000',
      'http://localhost:3001',
      "https://crmstaging.paytrust.co.in/login",
      "https://crmstaging.paytrust.co.in/login/",
      "https://crmstaging.paytrust.co.in"
    ],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    credentials: true,
  },
  transports: ['websocket'],
});

app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ limit: '20mb', extended: true }));

app.use(cors());

// const emailSchedule = cron.schedule(
//   '00 08 * * *',
//   () => {
//     console.log('running welcome mail job daily');
//     sendDailyWelcomeMailJob();
//   },
//   {
//     timezone: 'Asia/Kolkata',
//   },
// );
//emailSchedule.stop();
app.use(Sentry.Handlers.errorHandler() as express.ErrorRequestHandler);

app.get('/health', (req: any, res: any) => {
  res.status(200).send('Api health is Fine  :)');
});
app.set('trust proxy', true);


io.on('connection', (socket: Socket) => {
  socket.on('error', (err) => {
    console.error('Socket error:', err);
  });

  socket.on('disconnect', (reason) => {
    console.log('Client disconnected :', socket.id, 'Reason:', reason);
  });
});

httpServer.listen(port, () => {
  checkDatabaseConnection();
  createKnexConnection();
  console.log(`Server is live on ${port}`);
});

app.use('/crm-api',isAuthenticatedUserByIp, crmRouter);

export { io };
export const emitEvent = (event: string, data: any) => {
  io.emit(event, data);
  console.log(`Socket Event "${event}" Triggred`);
};
