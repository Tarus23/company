import { fetchUser } from '../middleware/auth.middleware';
import { leadsModel } from '../leads/leads.model';
import express from 'express';
import { documentService } from './documents.service';
//import { logger } from '../../logger';
import { document_type, verification_status } from '@prisma/client';
import { fileUpload, s3Client } from '../middleware/fileupload.middleware';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { documentsModel } from './documents.model';
// import { getSignedURLForS3 } from '../../utils';
import { auditLogModel } from '../audit-logs/audit-logs.model';
import { sendCustomEmail, uploadToS3 } from '../email/send-email';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { v4 as uuid } from 'uuid';

export const documentsRouter = express.Router();

// Custom middleware using uploadToS3 function
const uploadMiddleware = (req: any, res: any, next: any) => {
  try {
    // Configure multer to use disk storage temporarily
    const storage = multer.diskStorage({
      destination: (req, file, cb) => {
        const uploadDir = '/tmp/uploads';
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
      },
      filename: (req, file, cb) => {
        const uniqueName = `${uuid()}_${file.originalname}`;
        cb(null, uniqueName);
      },
    });

    const upload = multer({
      storage: storage,
      limits: {
        fileSize: 1024 * 1024 * 20, // 20 MB limit
      },
      fileFilter: (req, file, cb) => {
        // Accept common document types
        const allowedTypes = [
          'application/pdf',
          'image/jpeg',
          'image/jpg',
          'image/png',
          'application/xml',
          'text/xml',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
        ];

        if (allowedTypes.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new Error('Invalid file type. Only PDF, images, XML, and Excel files are allowed.'));
        }
      },
    }).single('document');

    upload(req, res, async (err) => {
      if (err) {
        console.error('Multer upload error:', err);
        return res.status(400).send({
          message: err.message || 'File upload failed',
          error: err.toString(),
        });
      }

      if (!req.file) {
        return res.status(400).send({ message: 'No file uploaded' });
      }

      try {
        // Get document type from request body to determine S3 directory
        const documentType = req.body.documentType;
        let dir: string | undefined;

        // Map document types to S3 directories
        switch (documentType) {
          case 'Aadhar_XML':
            dir = 'customer_aadharXml_docs';
            break;
          case 'Bank_Statement':
            dir = 'bankstatement';
            break;
          case 'Terms_And_Conditions':
            dir = 'termsAndConditions';
            break;
          case 'Credit_Inquiry':
            dir = 'CreditInquiry';
            break;
          default:
            dir = 'customer_docs';
        }

        // Upload to S3 using uploadToS3 function
        const signedUrl = await uploadToS3(req.file.path, dir);

        // Extract S3 key from the uploaded file path
        const fileName = path.basename(req.file.path);
        const s3Key = `${dir}/${fileName}`;

        // Clean up temporary file
        fs.unlinkSync(req.file.path);

        // Attach both signed URL and S3 key to request for next middleware
        req.file.signedUrl = signedUrl;
        req.file.location = signedUrl;
        req.file.key = s3Key; // Store the S3 key for database

        next();
      } catch (uploadError) {
        console.error('S3 upload error:', uploadError);

        // Clean up temporary file on error
        if (req.file && req.file.path && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }

        return res.status(500).send({
          message: 'Failed to upload file to S3',
          error: uploadError instanceof Error ? uploadError.message : 'Unknown error',
        });
      }
    });
  } catch (error) {
    console.error('Upload middleware error:', error);
    return res.status(500).send({ message: 'Upload middleware failed' });
  }
};

type addDocumentType = {
  documentType: document_type;
  password?: string; // Optional password
  status: verification_status;
  document: File;
};

type getDocumentType = {
  id: string;
  documentType: document_type;
  documentUrl: string;
  status: verification_status;
  verifiedBy: string;
  verifiedDate: Date;
  uploadedBy: string;
  uploadDate: Date;
  isArchived: boolean;
  isSend: boolean;
};

//create document
documentsRouter.post<
  { leadId: string },
  | { message: string }
  | {
      success: boolean;
      errors: { title: string; detail: string; error: string };
    },
  addDocumentType
>('/upload/:leadId', fetchUser, uploadMiddleware, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;

    const userId = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const leadDetails = await leadsModel.getLeadById({ leadId, clientId });

    await documentsModel.addDocument({
      customerId: leadDetails?.customer_id || '',
      userId,
      documentUrl: req.file?.key || req.file?.signedUrl || req.file?.location, // Use S3 key if available, fallback to signed URL
      documentType: req.body.documentType,
      password: null, // No password required
      status: req.body.status,
      clientId,
    });
    res.status(200).send({ message: 'Succesfully uploaded!' });
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occured!' });
  }
});

//get documents by leadId
documentsRouter.get<
  { leadId: string },
  getDocumentType[] | { message: string }
>('/get/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const response = await documentService.getDocument({ leadId, clientId });
    res.status(200).send(response);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occured' });
  }
});
//update document by document Id
documentsRouter.put(
  '/update/:documentId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { documentId } = req.params;
      const { status } = req.body;

      const userId = req.user.user;

      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      await documentsModel.updateDocument({
        documentId,
        status,
        userId,
        clientId,
      });

      res.status(200).send({ message: 'Document updated successfully!' });
    } catch (error) {
      //    logger.error(error);
      res.status(500).send({ message: 'Some error occured' });
    }
  },
);

//delete document by document Id
documentsRouter.post<{ documentId: string }, { message: string }>(
  '/delete/:documentId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const { documentId } = req.params;
      // const documentDetails = await documentsModel.getDocument({
      //   documentId,
      //   clientId,
      // });

      await documentsModel.deleteDocument({
        documentId,
        clientId,
      });

      return res.status(200).send({ message: 'File Deleted Sccessfully!' });
    } catch (error) {
      //    logger.error(error);
      res.status(500).send({ message: 'Some error occured' });
    }
  },
);

documentsRouter.get(
  '/download/:documentId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { documentId } = req.params;

      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

      const userId = req.user.user;
      const documentDetails = await documentsModel.getDocument({
        documentId,
        clientId,
      });

      const documentUrl = documentDetails?.document_url || '';

      // Check if stored value is a full URL or just an S3 key
      let freshUrl: string;
      if (documentUrl.startsWith('http://') || documentUrl.startsWith('https://')) {
        // Old format: full URL stored, use getFreshSignedUrl
        freshUrl = await sendCustomEmail.getFreshSignedUrl(documentUrl);
      } else {
        // New format: S3 key stored, use getSignedUrlForKey
        freshUrl = await sendCustomEmail.getSignedUrlForKey(documentUrl);
      }

      // const signedUrl = await getSignedURLForS3(
      //   documentDetails?.document_url || '',
      // );

      await auditLogModel.createLog({
        activity: `Downloaded document ${documentDetails?.document_url}`,
        userId: userId,
        eventType: 'Download',
        clientId,
      });

      // Return just the URL - no password needed
      res.status(200).send({
        url: freshUrl,
        documentType: documentDetails?.document_type,
      });
    } catch (error) {
      //    logger.error(error);
      res.status(500).send('Some error occured');
    }
  },
);
