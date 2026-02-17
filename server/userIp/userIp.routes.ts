import { userModel } from '../user/user.model';
import { fetchUser } from '../middleware/auth.middleware';
import { ipWhitelistModel } from '../userIp/userIp.model'; // assumes functions are here
import express from 'express';

export const ipWhitelistRouter = express.Router();

// 1. LIST Active IPs with limit and offset
ipWhitelistRouter.get<{}, any>(
  '/list',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { limit = 10, offset = 0 } = req.query;

      const ipList = await ipWhitelistModel.listActiveIPsPaginated({
        limit: Number(limit),
        offset: Number(offset),
      });

      return res.status(200).send(ipList);
    } catch (error) {
      console.error(error);
      return res.status(500).send({ message: 'Failed to fetch IPs' });
    }
  },
);

// 2. ADD IP
ipWhitelistRouter.post<{}, any>(
  '/add',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { ip, status } = req.body;
      const userId = req.user.user;
      const clientId =
        (process.env.CLIENT_ID as string) ||
        '7de19504-f422-42dc-bd51-5ed5dfb170c1';

      const userDetails = await userModel.getUser({ userId, clientId });
      if (userDetails?.role != 'Admin') {
        return res.status(400).send({ message: 'Not Allowed ' });
      }

      if (!ip) {
        return res.status(400).send({ message: 'IP is required' });
      }
      const existingIp = await ipWhitelistModel.listActiveIPs({ ip });
      if (existingIp) {
        return res.status(400).send({ message: 'Ip already present' });
      }

      const addedIP = await ipWhitelistModel.addIP({ ip, status });

      return res.status(201).send(addedIP);
    } catch (error) {
      console.error(error);
      return res.status(500).send({ message: 'Failed to add IP' });
    }
  },
);

// 3. DELETE IP
ipWhitelistRouter.delete<{}, any>(
  '/delete',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { ip } = req.body;
      const userId = req.user.user;
      const clientId =
        (process.env.CLIENT_ID as string) ||
        '7de19504-f422-42dc-bd51-5ed5dfb170c1';

      const userDetails = await userModel.getUser({ userId, clientId });
      if (userDetails?.role != 'Admin') {
        return res.status(400).send({ message: 'Not Allowed ' });
      }

      if (!ip) {
        return res.status(400).send({ message: 'IP is required for deletion' });
      }

      const deleted = await ipWhitelistModel.deleteIP({ ip });

      return res.status(200).send(deleted);
    } catch (error) {
      console.error(error);
      return res.status(500).send({ message: 'Failed to delete IP' });
    }
  },
);
