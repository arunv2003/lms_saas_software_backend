import { Types } from 'mongoose';
import { Certificate } from './Certificate.model.js';
import { AppError } from '../../utils/apiResponse.js';

export class CertificateService {
  async getStudentCertificates(studentId: string, instituteId: string) {
    return await Certificate.find({
      studentId: new Types.ObjectId(studentId),
      instituteId: new Types.ObjectId(instituteId),
    }).populate('courseId', 'title thumbnail');
  }

  async verifyCertificate(certificateNumber: string) {
    const cert = await Certificate.findOne({ certificateNumber })
      .populate('studentId', 'firstName lastName email')
      .populate('courseId', 'title')
      .populate('instituteId', 'name subdomain');

    if (!cert) throw new AppError('Certificate not found or invalid.', 404);
    return cert;
  }

  async issueCertificate(data: { studentId: string; courseId: string; instituteId: string; certificateUrl: string }) {
    const certNumber = `CERT-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    return await Certificate.create({
      instituteId: new Types.ObjectId(data.instituteId),
      studentId: new Types.ObjectId(data.studentId),
      courseId: new Types.ObjectId(data.courseId),
      certificateNumber: certNumber,
      pdfUrl: data.certificateUrl || '',
      verificationUrl: `/verify-certificate/${certNumber}`,
      issueDate: new Date(),
    });
  }
}

export const certificateService = new CertificateService();
