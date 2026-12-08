import { z } from 'zod';
import { UserRole } from '../../constants/roles.js';
import { AccountStatus } from '../../constants/status.js';

export const registerInstituteSchema = z.object({
  body: z.object({
    instituteName: z.string().min(2).max(120).optional(),
    name: z.string().min(2).max(120).optional(),
    subdomain: z
      .string()
      .min(3, 'Subdomain must be at least 3 characters')
      .max(50)
      .regex(/^[a-z0-9-]+$/, 'Subdomain can only contain lowercase alphanumeric characters and hyphens'),
    adminFirstName: z.string().min(1, 'First name is required').max(60),
    adminLastName: z.string().min(1, 'Last name is required').max(60),
    adminEmail: z.string().email('Please provide a valid admin email'),
    adminPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    adminPhone: z.string().optional(),
    contactAddress: z.string().optional(),
    brandColor: z.string().optional(),
    logoUrl: z.string().optional(),
    instituteType: z.string().optional(),
    academicClassification: z.enum(['SCHOOL', 'COLLEGE', 'COACHING', 'OTHER']).optional(),
    courseTracks: z.array(z.string()).optional(),
    affiliatedBoardOrUniversity: z.string().optional(),
    academicStructure: z
      .object({
        primarySystem: z.enum(['CLASS_BASED', 'SEMESTER_BASED']).optional(),
        gradingSystem: z.enum(['MARKS_PERCENTAGE', 'CGPA_SGPA', 'CCE_GRADES']).optional(),
        activeLevelsOrDegrees: z.array(z.string()).optional(),
      })
      .optional(),
    planSlug: z.string().optional(),
    planName: z.string().optional(),
    billingCycle: z.enum(['MONTHLY', 'YEARLY']).optional(),
    registrationNumber: z.string().optional(),
    taxGstNumber: z.string().optional(),
    documentType: z.string().optional(),
    documentUrl: z.string().optional(),
    documents: z
      .array(
        z.object({
          documentType: z.string(),
          documentNumber: z.string().optional(),
          documentUrl: z.string().optional(),
        })
      )
      .optional(),
    razorpayOrderId: z.string().optional(),
    razorpayPaymentId: z.string().optional(),
    razorpaySignature: z.string().optional(),
    paymentMethod: z.string().optional(),
  }),
});

export const createOnboardingOrderSchema = z.object({
  body: z.object({
    planSlug: z.string().min(1, 'Plan slug is required'),
    billingCycle: z.enum(['MONTHLY', 'YEARLY']),
    instituteName: z.string().optional(),
  }),
});


export const registerUserSchema = z.object({
  body: z.object({
    firstName: z.string().min(1, 'First name is required').max(60),
    lastName: z.string().min(1, 'Last name is required').max(60),
    email: z.string().email('Invalid email address'),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters'),
    phone: z.string().optional(),
    role: z.string().min(1, 'Role is required'),
    roleId: z.string().optional(),
    customRoleTitle: z.string().optional(),
    parentRef: z.string().optional(),
    salary: z.coerce.number().optional(),
    education: z.string().optional(),
    qualification: z.string().optional(),
    subject: z.string().optional(),
    degreeUrl: z.string().optional(),
    degreeFileName: z.string().optional(),

    // Aadhaar & PAN Documents
    aadhaarNumber: z.string().optional(),
    aadhaarDocUrl: z.string().optional(),
    panNumber: z.string().optional(),
    panDocUrl: z.string().optional(),

    // Bank Details
    bankName: z.string().optional(),
    accountNumber: z.string().optional(),
    ifscCode: z.string().optional(),
    accountHolderName: z.string().optional(),

    // Education Qualifications & Degrees
    education10th: z.string().optional(),
    education10thDocUrl: z.string().optional(),
    education12th: z.string().optional(),
    education12thDocUrl: z.string().optional(),
    graduation: z.string().optional(),
    graduationDocUrl: z.string().optional(),
    postGraduation: z.string().optional(),
    postGraduationDocUrl: z.string().optional(),

    // Academic & Admission Classification
    avatarUrl: z.string().optional(),
    admissionClass: z.string().optional(),
    degreeProgram: z.string().optional(),
    academicStream: z.string().optional(),
    academicYear: z.string().optional(),
    rollNumber: z.string().optional(),
    noDuesDocUrl: z.string().optional(),
    transferCertificateDocUrl: z.string().optional(),

    // Integrated Parent / Guardian Details
    parentName: z.string().optional(),
    parentRelation: z.string().optional(),
    parentPhone: z.string().optional(),
    parentEmail: z.string().optional(),
    parentAadhaarNumber: z.string().optional(),
    parentAadhaarDocUrl: z.string().optional(),
    parentPanNumber: z.string().optional(),
    parentPanDocUrl: z.string().optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Please provide a valid email'),
    password: z.string().min(1, 'Password is required'),
    subdomain: z.string().optional(), // Optional for Super Admin, recommended for tenant users
  }),
});

export const verifyEmailSchema = z.object({
  body: z.object({
    token: z.string().min(1, 'Verification token is required'),
  }),
});

export const sendPhoneOtpSchema = z.object({
  body: z.object({
    phone: z.string().min(7, 'Please provide a valid phone number').max(20).optional(),
  }),
});

export const verifyPhoneOtpSchema = z.object({
  body: z.object({
    code: z.string().length(6, 'Verification code must be exactly 6 digits'),
  }),
});

export const resendVerificationSchema = z.object({
  body: z.object({
    email: z.string().email('Please provide a valid email'),
    subdomain: z.string().optional(),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().email('Please provide a valid email'),
    subdomain: z.string().optional(),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(1, 'Reset token is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
  }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    firstName: z.string().min(1).max(60).optional(),
    lastName: z.string().min(1).max(60).optional(),
    phone: z.string().optional(),
    avatarUrl: z.string().url().optional().or(z.literal('')),
    profile: z
      .object({
        bio: z.string().max(500).optional(),
        gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
        dateOfBirth: z.string().datetime().optional(),
        address: z.string().max(200).optional(),
        qualification: z.string().max(200).optional(),
        education: z.string().max(200).optional(),
        subject: z.string().max(200).optional(),
        salary: z.coerce.number().optional(),
        degreeUrl: z.string().optional(),
        degreeFileName: z.string().optional(),
        aadhaarNumber: z.string().optional(),
        aadhaarDocUrl: z.string().optional(),
        panNumber: z.string().optional(),
        panDocUrl: z.string().optional(),
        bankName: z.string().optional(),
        accountNumber: z.string().optional(),
        ifscCode: z.string().optional(),
        accountHolderName: z.string().optional(),
        education10th: z.string().optional(),
        education10thDocUrl: z.string().optional(),
        education12th: z.string().optional(),
        education12thDocUrl: z.string().optional(),
        graduation: z.string().optional(),
        graduationDocUrl: z.string().optional(),
        postGraduation: z.string().optional(),
        postGraduationDocUrl: z.string().optional(),
      })
      .optional(),
  }),
});

export const updateAccountStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  }),
  body: z.object({
    status: z.enum([AccountStatus.ACTIVE, AccountStatus.SUSPENDED, AccountStatus.ARCHIVED]),
  }),
});
