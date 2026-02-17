// dbUtils.ts
import knex, { Knex } from 'knex';
import retry from 'retry';
import dotenv from 'dotenv';
import { logger } from './logger';
import moment from 'moment-timezone';

dotenv.config();

let dbConnection: Knex;

export async function createKnexConnection(): Promise<Knex> {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error('DATABASE_URL is not defined in environment');
  }

  const operation = retry.operation({
    retries: 5,
    factor: 2,
    minTimeout: 5000,
    maxTimeout: 10000,
  });

  return new Promise((resolve, reject) => {
    operation.attempt(async (currentAttempt) => {
      logger.info(
        `Attempting PostgreSQL connection, attempt ${currentAttempt}`,
      );

      const db: Knex = knex({
        client: 'pg',
        connection: {
          connectionString: dbUrl,
          ssl:
            process.env.ENVIRONMENT === 'production'
              ? { rejectUnauthorized: false }
              : false,
        },
        pool: { min: 5, max: 20 },
        migrations: {
          tableName: 'knex_migrations',
          directory: 'migrations',
        },
        acquireConnectionTimeout: 30000,
      });

      try {
        await db.raw('SELECT 1');
        logger.info('PostgreSQL connection successful');
        dbConnection = db;

        // Log all queries
        dbConnection.on('query', (query) => {
          const fullQuery = injectBindings(query.sql, query.bindings);
          logger.info('Running Query: ' + fullQuery);
        });

        resolve(db);
      } catch (err: any) {
        logger.error(
          `Connection attempt ${currentAttempt} failed: ${err.message}`,
        );
        if (operation.retry(err)) {
          logger.warn('Retrying database connection...');
        } else {
          reject(err);
        }
      }
    });
  });
}

export function getKnexInstance(): Knex {
  if (!dbConnection) {
    throw new Error('Database not connected');
  }
  return dbConnection;
}

export function injectBindings(sql: string, bindings: any[] = []) {
  let index = 0;
  return sql.replace(/\?/g, () => {
    const binding = bindings[index++];
    if (binding === undefined || binding === null) return 'NULL';
    if (typeof binding === 'string') return `'${binding.replace(/'/g, "''")}'`;
    return binding;
  });
}

export const calculateTotalPages = (totalData: number, limitPerPage: number) => {
  if (totalData === 0) return 0
  return Math.ceil(totalData / limitPerPage)
}

export const handleFilterDate = (startDate?: string, endDate?: string) => {
  
  const timezone = 'Asia/Kolkata';
  if (startDate && !endDate) {
    endDate = startDate;
  }
  if (!startDate || !endDate) {
    startDate = moment.tz(timezone).startOf('day').format('DD-MM-YYYY');
    endDate = moment.tz(timezone).endOf('day').format('DD-MM-YYYY');
  }
  // Validate format "DD-MM-YYYY"
  if (
    !moment(startDate, 'DD-MM-YYYY', true).isValid() ||
    !moment(endDate, 'DD-MM-YYYY', true).isValid()
  ) {
    throw new Error('Invalid date format. Use DD-MM-YYYY');
  }
  const newStartDate =moment.tz(startDate, 'DD-MM-YYYY', timezone).startOf('day').toDate()
  const newEndDate = moment.tz(endDate, 'DD-MM-YYYY', timezone).endOf('day').toDate()
  return { newStartDate, newEndDate };
}