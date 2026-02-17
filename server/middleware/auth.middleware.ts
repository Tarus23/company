import jwt from 'jsonwebtoken';
import { getClientIp } from '../../utils';
import { PrismaClient } from '@prisma/client';

let prisma = new PrismaClient();

const secretKey = process.env.SECRET_KEY || '';

const fetchUser = (req: any, res: any, next: any) => {
  try {
    const authHeader = req.header('auth-token');
    const clientId = req.header('client-Id');
    if (!authHeader) {
      return res.status(401).send({ message: 'Invalid Token' });
    }

    const decoded = jwt.verify(authHeader, secretKey);
    req.user = decoded;
    req.clientId ? req.clientId : (process.env.CLIENT_ID = clientId);
    next();
  } catch (error) {
    res.status(401).send({ message: 'Invalid token!' });
  }
};
const isAuthenticatedUserByIp = async (req: any, res: any, next: any) => {
  try {
    const clientIp = await getClientIp(req);
    // console.log('Normalized clientIp:', clientIp);

    const ipRecord = await prisma.user_ip_whitelist.findFirst({
      where: {
        ip: clientIp,
        status: 'ACTIVE',
      },
    });

    if (ipRecord) {
      return next();
    }

    return res.status(401).send({
      message: 'Unauthorized IP Address',
      clientIp,
    });
  } catch (error) {
    console.error('IP auth error:', error);
    return res.status(401).send({
      message: 'Problem while authorizing user',
    });
  }
};

export { fetchUser, isAuthenticatedUserByIp };
