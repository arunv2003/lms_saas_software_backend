import { Request, Response, NextFunction } from 'express';
import { certificateService } from './certificate.service.js';
import { sendResponse } from '../../utils/apiResponse.js';
import { issueCertificateSchema } from './certificate.validation.js';

export class CertificateController {
  async getStudentCertificates(req: Request, res: Response, next: NextFunction) {
    try {
      const certs = await certificateService.getStudentCertificates(
        (req as any).user.id,
        (req as any).tenantId
      );
      sendResponse(res, 200, 'Certificates fetched successfully.', certs);
    } catch (err) {
      next(err);
    }
  }

  async verifyCertificate(req: Request, res: Response, next: NextFunction) {
    try {
      const cert = await certificateService.verifyCertificate(req.params.certificateNumber as string);
      sendResponse(res, 200, 'Certificate verified successfully.', cert);
    } catch (err) {
      next(err);
    }
  }

  async issueCertificate(req: Request, res: Response, next: NextFunction) {
    try {
      const validatedBody = await issueCertificateSchema.parseAsync(req.body);
      const cert = await certificateService.issueCertificate({
        ...validatedBody,
        instituteId: (req as any).tenantId,
      });
      sendResponse(res, 201, 'Certificate issued successfully.', cert);
    } catch (err) {
      next(err);
    }
  }
}

export const certificateController = new CertificateController();
