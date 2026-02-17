import multer from 'multer';
import multerS3 from 'multer-s3';
import fs from 'fs';
import path from 'path';
import S3_CONFIG from './s3.config';
//import { logger } from '../../logger';
import { v4 as uuid } from 'uuid';
import {
  S3Client,
  ListBucketsCommand,
  PutObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { String } from 'aws-sdk/clients/cloudhsm';

// const S3_BUCKET_ENDPOINT = process.env.S3_BUCKET_ENDPOINT;
// const S3_BUCKET_ACCESS_KEY = process.env.S3_BUCKET_ACCESS_KEY;
// const S3_BUCKET_SECRET_KEY = process.env.S3_BUCKET_SECRET_KEY;
// const S3_BUCKET_REGION = process.env.S3_BUCKET_REGION;
// const S3_BUCKET_NAME = process.env.S3_BUCKET_NAME;

const s3Client = new S3Client({
  region: process.env.S3_BUCKET_REGION as string,
  credentials: {
    accessKeyId: process.env.S3_BUCKET_ACCESS_KEY as string,
    secretAccessKey: process.env.S3_BUCKET_SECRET_KEY as string,
  },
  endpoint: process.env.S3_BUCKET_ENDPOINT as string,
  forcePathStyle: true,
  //bucketEndpoint: false,
});

const checkS3Connection = async (): Promise<boolean> => {
  try {
    const command = new ListBucketsCommand({});
    await s3Client.send(command);
    return true;
  } catch (error) {
    console.error('S3 Connection Error:', error);
    return false;
  }
};

const uploadToS3 = async (filePath: string): Promise<string> => {
  const fileName = path.basename(filePath);
  const fileContent = fs.readFileSync(filePath);

  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: `aadharPhotos/${fileName}`,
    Body: fileContent,
    ContentType: 'image/jpeg', // Adjust as needed
    //ACL: 'public-read',
  });

  try {
    await s3Client.send(command);
    const fileUrl = `https://${process.env.S3_BUCKET_NAME}.s3.ap-south-1.amazonaws.com/aadharPhotos/${fileName}`;
    // console.log('S3 uploaded URL', fileUrl);
    return fileUrl;
  } catch (err) {
    console.error('Error uploading file to S3:', err);
    throw new Error('Internal Server Error');
  }
};

const fileUpload = (req: any, res: any, next: any) => {
  try {
    const uploadFile = multer({
      storage: multerS3({
        s3: s3Client,
        bucket: process.env.S3_BUCKET_NAME as string,
        // acl: 'public-read',
        metadata: (req, file, cb) => {
          cb(null, { fieldname: file.fieldname });
        },
        key: (req, file, cb) => {
          const fileName =
            'customer_docs/' +
            uuid() +
            '_' +
            file.fieldname +
            '_' +
            file.originalname;
          cb(null, fileName);
        },
      }),
      limits: {
        fileSize: 1024 * 1024 * 20, // we are allowing only 15 MB files
      },
    }).single('document');
    uploadFile(req, res, async (err) => {
      // console.log(req?.file?.location || '');
      if (err) {
        //logger.error(err);
        return res.status(500).send({ message: 'File upload failed' });
      }

      // Generate signed URL for the uploaded file
      if (req.file && req.file.key) {
        try {
          const getCommand = new GetObjectCommand({
            Bucket: process.env.S3_BUCKET_NAME as string,
            Key: req.file.key,
          });

          const signedUrl = await getSignedUrl(s3Client, getCommand, {
            expiresIn: 7 * 24 * 60 * 60, // 30 days
          });

          // Store the signed URL in the request object for use in the next middleware/route
          req.file.signedUrl = signedUrl;
        } catch (signedUrlError) {}
      } else {
        // console.log('=== DEBUG: No req.file or req.file.key found ===');
        // console.log('req.file exists:', !!req.file);
        // console.log('req.file.key exists:', !!(req.file && req.file.key));
      }

      next(); //  move to next function when the file upload is complete
    });
  } catch (error) {
    //    logger.error(error);
  }
};

const collectionFileUpload = (req: any, res: any, next: any) => {
  try {
    const uploadFile = multer({
      storage: multerS3({
        s3: s3Client,
        bucket: process.env.SPACES_BUCKET || '',
        acl: 'public-read',
        metadata: (req, file, cb) => {
          cb(null, { fieldname: file.fieldname });
        },
        key: (req, file, cb) => {
          const fileName =
            'collection-documents/' +
            uuid() +
            '_' +
            file.fieldname +
            '_' +
            file.originalname;
          cb(null, fileName);
        },
      }),
      limits: {
        fileSize: 1024 * 1024 * 20, // we are allowing only 15 MB files
      },
    }).single('document');

    uploadFile(req, res, async (err) => {
      if (err) {
        //logger.error(err);
        return res.status(500).send({ message: 'File upload failed' });
      }

      // Generate signed URL for the uploaded file
      if (req.file && req.file.key) {
        try {
          const getCommand = new GetObjectCommand({
            Bucket: process.env.SPACES_BUCKET || '',
            Key: req.file.key,
          });

          const signedUrl = await getSignedUrl(s3Client, getCommand, {
            expiresIn: 7 * 24 * 60 * 60, // 30 days
          });

          // Store the signed URL in the request object for use in the next middleware/route
          req.file.signedUrl = signedUrl;
        } catch (signedUrlError) {
          console.error('Error generating signed URL:', signedUrlError);
          // Continue without signed URL if there's an error
        }
      }

      next(); //  move to next function when the file upload is complete
    });
  } catch (error) {
    //    logger.error(error);
  }
};

export {
  fileUpload,
  collectionFileUpload,
  s3Client,
  checkS3Connection,
  uploadToS3,
};
