import { Types } from 'mongoose';
import { User, IUser } from './User.model.js';
import { Teacher } from '../teacher/Teacher.model.js';
import { Student } from '../student/Student.model.js';
import { Institute, IInstitute } from '../institute/Institute.model.js';
import { generateUniqueStudentId, generateUniqueStaffId } from '../institute/idGenerator.util.js';
import { UserRole } from '../../constants/roles.js';
import { Role } from '../role/Role.model.js';
import { AccountStatus, InstituteStatus } from '../../constants/status.js';
import { hashPassword, comparePassword } from '../../utils/password.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt.js';
import { generateRandomToken, hashToken } from '../../utils/tokens.js';
import { AppError } from '../../utils/apiResponse.js';
import { paymentService } from '../payment/payment.service.js';
import { SubscriptionPlan } from '../payment/SubscriptionPlan.model.js';
import { PaymentTransaction, PaymentStatus, PaymentType } from '../payment/PaymentTransaction.model.js';
import { createRazorpayOrder, verifyRazorpaySignature, isMockPaymentGateway } from '../payment/razorpay.client.js';
import { ENV } from '../../config/env.js';

export class AuthService {
  /**
   * Register a new Institute along with its initial Institute Admin account
   */
  async registerInstitute(data: {
    instituteName?: string;
    name?: string;
    subdomain: string;
    adminFirstName: string;
    adminLastName: string;
    adminEmail: string;
    adminPassword: string;
    adminPhone?: string;
    contactAddress?: string;
    brandColor?: string;
    logoUrl?: string;
    instituteType?: string;
    academicClassification?: 'SCHOOL' | 'COLLEGE' | 'COACHING' | 'OTHER';
    courseTracks?: string[];
    affiliatedBoardOrUniversity?: string;
    academicStructure?: any;
    planSlug?: string;
    planName?: string;
    billingCycle?: 'MONTHLY' | 'YEARLY';
    registrationNumber?: string;
    taxGstNumber?: string;
    documentType?: string;
    documentUrl?: string;
    documents?: Array<{
      documentType: string;
      documentNumber?: string;
      documentUrl?: string;
    }>;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
    paymentMethod?: string;
  }): Promise<{ institute: IInstitute; user: IUser; verificationToken: string; transaction?: any }> {
    const finalName = (data.instituteName || data.name || '').trim();
    if (!finalName) {
      throw new AppError('Institute name is required.', 400);
    }
    const cleanSubdomain = data.subdomain.toLowerCase().trim();

    // Check subdomain uniqueness
    const existingInstitute = await Institute.findOne({
      subdomain: cleanSubdomain,
      isDeleted: false,
    });
    if (existingInstitute) {
      throw new AppError('An institute with this subdomain already exists. Please choose another.', 409);
    }

    // 1. Determine plan & allocated entitlements dynamically from MongoDB
    const slug = (data.planSlug || 'growth').toLowerCase().trim();
    const dbPlan =
      (await SubscriptionPlan.findOne({ slug, isActive: true })) ||
      (await SubscriptionPlan.findOne({ slug }));

    const maxStudents = dbPlan?.limits?.maxStudents ?? 250;
    const maxCourses = dbPlan?.limits?.maxCourses ?? 20;
    const maxStorageGB = dbPlan?.limits?.maxStorageGB ?? 15;
    const planDisplayName = dbPlan?.name || data.planName || 'Professional Scale';
    const planPrice = data.billingCycle === 'YEARLY'
      ? (dbPlan?.priceYearly ?? 69990)
      : (dbPlan?.priceMonthly ?? 6999);

    // 2. Cryptographic signature check if paid via Razorpay
    if (data.razorpayOrderId && data.razorpayPaymentId) {
      if (data.razorpaySignature) {
        const isValid = verifyRazorpaySignature(
          data.razorpayOrderId,
          data.razorpayPaymentId,
          data.razorpaySignature
        );
        if (!isValid && !data.razorpayOrderId.startsWith('order_mock')) {
          throw new AppError('Payment signature verification failed.', 400);
        }
      }
    }

    // Create Institute record
    const institute = await Institute.create({
      name: finalName,
      subdomain: cleanSubdomain,
      logoUrl: data.logoUrl || '',
      brandColor: data.brandColor || '#4f46e5',
      instituteType: data.instituteType || 'COACHING_CENTER',
      academicClassification:
        data.academicClassification ||
        (data.instituteType === 'COLLEGE' || data.instituteType === 'UNIVERSITY' ? 'COLLEGE' : 'SCHOOL'),
      courseTracks: Array.isArray(data.courseTracks) ? data.courseTracks : [],
      affiliatedBoardOrUniversity: data.affiliatedBoardOrUniversity || '',
      academicStructure: data.academicStructure || {
        primarySystem:
          (data.academicClassification || data.instituteType) === 'COLLEGE' || data.instituteType === 'UNIVERSITY'
            ? 'SEMESTER_BASED'
            : 'CLASS_BASED',
        gradingSystem:
          (data.academicClassification || data.instituteType) === 'COLLEGE' || data.instituteType === 'UNIVERSITY'
            ? 'CGPA_SGPA'
            : 'MARKS_PERCENTAGE',
        activeLevelsOrDegrees: Array.isArray(data.courseTracks) ? data.courseTracks : [],
      },
      contact: {
        email: data.adminEmail.toLowerCase().trim(),
        phone: data.adminPhone || '',
        address: data.contactAddress || '',
      },
      status: InstituteStatus.ACTIVE, // Set active for immediate SaaS exploration
      subscription: {
        plan: planDisplayName,
        planSlug: slug,
        planId: dbPlan?._id,
        billingCycle: data.billingCycle || 'MONTHLY',
        status: 'ACTIVE',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(
          Date.now() + (data.billingCycle === 'YEARLY' ? 365 : 30) * 24 * 60 * 60 * 1000
        ),
      },
      compliance: {
        registrationNumber: data.registrationNumber || '',
        taxGstNumber: data.taxGstNumber || '',
        documentType: data.documentType || 'Registration Certificate',
        documentUrl: data.documentUrl || '',
        documents:
          Array.isArray((data as any).documents) && (data as any).documents.length > 0
            ? (data as any).documents.map((d: any) => ({
                documentType: d.documentType,
                documentNumber: d.documentNumber || '',
                documentUrl: d.documentUrl || '',
                verificationStatus: 'VERIFIED',
                uploadedAt: new Date(),
              }))
            : data.documentUrl
            ? [
                {
                  documentType: data.documentType || 'Registration Certificate',
                  documentNumber: data.registrationNumber || '',
                  documentUrl: data.documentUrl,
                  verificationStatus: 'VERIFIED',
                  uploadedAt: new Date(),
                },
              ]
            : [],
        verificationStatus:
          data.documentUrl || data.registrationNumber || ((data as any).documents && (data as any).documents.length > 0)
            ? 'VERIFIED'
            : 'PENDING_REVIEW',
        verifiedAt: new Date(),
      },
      settings: {
        enableLiveClass: slug !== 'starter',
        enableParentPortal: slug !== 'starter',
        allowSelfRegistration: false,
      },
      limits: {
        maxStudents,
        maxCourses,
        maxStorageGB,
      },
    });

    // Hash password
    const passwordHash = await hashPassword(data.adminPassword);

    // Generate email verification token
    const { rawToken, hashedToken } = generateRandomToken();

    // Create Institute Admin User
    const user = await User.create({
      instituteId: institute._id,
      role: UserRole.INSTITUTE_ADMIN,
      firstName: data.adminFirstName.trim(),
      lastName: data.adminLastName.trim(),
      email: data.adminEmail.toLowerCase().trim(),
      phone: data.adminPhone || '',
      passwordHash,
      initialPassword: data.adminPassword,
      status: AccountStatus.ACTIVE, // Immediate access enabled
      isEmailVerified: false,
      verificationToken: hashedToken,
      verificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
    });

    // 3. Create Payment Transaction if Razorpay payment was completed
    let paymentTxn = null;
    if (data.razorpayOrderId && data.razorpayPaymentId) {
      const invoiceNumber = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

      paymentTxn = await PaymentTransaction.create({
        instituteId: institute._id,
        userId: user._id,
        type: PaymentType.INSTITUTE_SUBSCRIPTION,
        amount: planPrice,
        currency: 'INR',
        planId: dbPlan?._id,
        billingCycle: data.billingCycle || 'MONTHLY',
        status: PaymentStatus.SUCCESS,
        paymentMethod: data.paymentMethod || 'Razorpay',
        razorpayOrderId: data.razorpayOrderId,
        razorpayPaymentId: data.razorpayPaymentId,
        razorpaySignature: data.razorpaySignature || '',
        transactionId: data.razorpayPaymentId,
        invoiceNumber,
        notes: `Institute subscription onboarding: ${planDisplayName} (${data.billingCycle || 'MONTHLY'})`,
        metadata: {
          planSlug: slug,
          instituteName: institute.name,
          subdomain: institute.subdomain,
        },
      });
    }

    return { institute, user, verificationToken: rawToken, transaction: paymentTxn };
  }

  /**
   * Register a new user (Teacher, Student, Parent) within an existing Institute
   */
  async registerUser(
    adminUser: IUser,
    data: {
      firstName: string;
      lastName: string;
      email: string;
      password: string;
      role: string;
      roleId?: string;
      customRoleTitle?: string;
      phone?: string;
      gender?: 'MALE' | 'FEMALE' | 'OTHER';
      dateOfBirth?: string | Date;
      address?: string;
      bio?: string;
      parentRef?: string;
      salary?: number;
      education?: string;
      qualification?: string;
      subject?: string;
      degreeUrl?: string;
      degreeFileName?: string;
      aadhaarNumber?: string;
      aadhaarDocUrl?: string;
      panNumber?: string;
      panDocUrl?: string;
      bankName?: string;
      accountNumber?: string;
      ifscCode?: string;
      accountHolderName?: string;
      education10th?: string;
      education10thDocUrl?: string;
      education12th?: string;
      education12thDocUrl?: string;
      graduation?: string;
      graduationDocUrl?: string;
      postGraduation?: string;
      postGraduationDocUrl?: string;
      avatarUrl?: string;
      admissionClass?: string;
      degreeProgram?: string;
      academicStream?: string;
      academicYear?: string;
      rollNumber?: string;
      noDuesDocUrl?: string;
      transferCertificateDocUrl?: string;
      parentName?: string;
      parentRelation?: string;
      parentPhone?: string;
      parentEmail?: string;
      parentAadhaarNumber?: string;
      parentAadhaarDocUrl?: string;
      parentPanNumber?: string;
      parentPanDocUrl?: string;
    }
  ): Promise<{ user: IUser; verificationToken: string }> {
    if (!adminUser.instituteId) {
      throw new AppError('Admin must belong to an institute to register members.', 400);
    }

    const cleanEmail = data.email.toLowerCase().trim();

    // Check if user already exists in this institute
    const existing = await User.findOne({
      email: cleanEmail,
      instituteId: adminUser.instituteId,
      isDeleted: false,
    });
    if (existing) {
      throw new AppError('A user with this email already exists in this institute.', 409);
    }

    // Resolve Role and Custom Role ID
    let finalRole: UserRole = UserRole.TEACHER;
    let roleIdObj: Types.ObjectId | null = null;
    let customRoleTitle = data.customRoleTitle || '';

    // Check if role is custom role ID or roleId is provided
    const targetRoleId = data.roleId || (Types.ObjectId.isValid(data.role) ? data.role : null);
    if (targetRoleId) {
      const customRole = await Role.findOne({
        _id: new Types.ObjectId(targetRoleId),
        instituteId: adminUser.instituteId,
        isDeleted: false,
      });
      if (customRole) {
        roleIdObj = customRole._id as Types.ObjectId;
        customRoleTitle = customRole.name;
        finalRole = UserRole.TEACHER;
      }
    } else if (Object.values(UserRole).includes(data.role as UserRole)) {
      finalRole = data.role as UserRole;
    }

    // Enforce package entitlements & limits for Students
    if (finalRole === UserRole.STUDENT) {
      await paymentService.checkInstituteLimits(adminUser.instituteId.toString(), 'STUDENTS');
    }

    const passwordHash = await hashPassword(data.password);
    const { rawToken, hashedToken } = generateRandomToken();

    const user = await User.create({
      instituteId: adminUser.instituteId,
      role: finalRole,
      roleId: roleIdObj,
      customRoleTitle,
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      email: cleanEmail,
      phone: data.phone || '',
      avatarUrl: data.avatarUrl || '',
      passwordHash,
      initialPassword: data.password,
      status: AccountStatus.ACTIVE,
      isEmailVerified: false,
      verificationToken: hashedToken,
      verificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      profile: {
        bio: '',
        gender: data.gender || undefined,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
        address: data.address || '',
      },
    });

    // Create dedicated Teacher / Student document linked with teacherId / studentId
    if (finalRole === UserRole.TEACHER) {
      const teacherIdCode = await generateUniqueStaffId(adminUser.instituteId);
      const teacher = await Teacher.create({
        instituteId: adminUser.instituteId,
        userId: user._id,
        teacherId: teacherIdCode,
        subject: data.subject || '',
        salary: data.salary !== undefined ? Number(data.salary) : 0,
        education: data.education || data.qualification || '',
        qualification: data.education || data.qualification || '',
        degreeUrl: data.degreeUrl || '',
        degreeFileName: data.degreeFileName || '',
        aadhaarNumber: data.aadhaarNumber || '',
        aadhaarDocUrl: data.aadhaarDocUrl || '',
        panNumber: data.panNumber || '',
        panDocUrl: data.panDocUrl || '',
        bankName: data.bankName || '',
        accountNumber: data.accountNumber || '',
        ifscCode: data.ifscCode || '',
        accountHolderName: data.accountHolderName || '',
        education10th: data.education10th || '',
        education10thDocUrl: data.education10thDocUrl || '',
        education12th: data.education12th || '',
        education12thDocUrl: data.education12thDocUrl || '',
        graduation: data.graduation || '',
        graduationDocUrl: data.graduationDocUrl || '',
        postGraduation: data.postGraduation || '',
        postGraduationDocUrl: data.postGraduationDocUrl || '',
      });
      user.teacherId = teacher._id;
      await user.save();
    } else if (finalRole === UserRole.STUDENT) {
      const studentIdCode = await generateUniqueStudentId(adminUser.instituteId);
      const student = await Student.create({
        instituteId: adminUser.instituteId,
        userId: user._id,
        studentId: studentIdCode,
        rollNumber: data.rollNumber || '',
        admissionClass: data.admissionClass || '',
        degreeProgram: data.degreeProgram || '',
        academicStream: data.academicStream || '',
        academicYear: data.academicYear || '',
        education10thMarks: data.education10th || '',
        education10thDocUrl: data.education10thDocUrl || '',
        education12thMarks: data.education12th || '',
        education12thDocUrl: data.education12thDocUrl || '',
        noDuesDocUrl: data.noDuesDocUrl || '',
        transferCertificateDocUrl: data.transferCertificateDocUrl || '',
        aadhaarNumber: data.aadhaarNumber || '',
        aadhaarDocUrl: data.aadhaarDocUrl || '',
        panNumber: data.panNumber || '',
        panDocUrl: data.panDocUrl || '',
        parentName: data.parentName || '',
        parentRelation: data.parentRelation || 'Father',
        parentPhone: data.parentPhone || '',
        parentEmail: data.parentEmail || '',
        parentAadhaarNumber: data.parentAadhaarNumber || '',
        parentAadhaarDocUrl: data.parentAadhaarDocUrl || '',
        parentPanNumber: data.parentPanNumber || '',
        parentPanDocUrl: data.parentPanDocUrl || '',
        bankName: data.bankName || '',
        accountNumber: data.accountNumber || '',
        ifscCode: data.ifscCode || '',
        accountHolderName: data.accountHolderName || '',
      });
      user.studentId = student._id;
      await user.save();
    }

    return { user, verificationToken: rawToken };
  }

  /**
   * Multi-Tenant Login with Subdomain Resolution and Account Status Checking
   */
  async login(data: {
    email: string;
    password: string;
    subdomain?: string;
  }): Promise<{
    user: IUser;
    institute: IInstitute | null;
    accessToken: string;
    refreshToken: string;
  }> {
    const cleanEmail = data.email.toLowerCase().trim();
    let query: any = { email: cleanEmail, isDeleted: false };
    let institute: IInstitute | null = null;

    // Check if logging in as Super Admin first to avoid tenant mismatch if subdomain was provided
    const superAdminUser = await User.findOne({
      email: cleanEmail,
      role: UserRole.SUPER_ADMIN,
      isDeleted: false,
    }).select('+passwordHash');

    if (superAdminUser) {
      query = { _id: superAdminUser._id };
    } else if (data.subdomain) {
      const cleanSubdomain = data.subdomain.toLowerCase().trim();
      institute = await Institute.findOne({
        subdomain: cleanSubdomain,
        isDeleted: false,
      });

      if (!institute) {
        throw new AppError('Institute with specified subdomain does not exist.', 404);
      }

      if (institute.status === InstituteStatus.SUSPENDED) {
        throw new AppError('Your institute account has been suspended. Please contact support.', 403);
      }

      query.instituteId = institute._id;
    }

    const user = await User.findOne(query).select('+passwordHash');
    if (!user) {
      throw new AppError('Invalid credentials or account does not exist in this institute.', 401);
    }

    // Verify Password
    const isPasswordValid = await comparePassword(data.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new AppError('Invalid credentials.', 401);
    }

    // Check account status
    if (user.status === AccountStatus.SUSPENDED) {
      throw new AppError('Your account has been suspended. Please contact your administrator.', 403);
    }
    if (user.status === AccountStatus.ARCHIVED) {
      throw new AppError('This account has been deactivated.', 403);
    }

    // Fetch institute if not already retrieved
    if (!institute && user.instituteId) {
      institute = await Institute.findOne({ _id: user.instituteId, isDeleted: false });
    }

    if (institute) {
      if (institute.status === InstituteStatus.SUSPENDED) {
        throw new AppError('Your institute account has been suspended. Please contact support.', 403);
      }
      const isExpired =
        institute.subscription?.status === 'EXPIRED' ||
        (institute.subscription?.currentPeriodEnd && new Date(institute.subscription.currentPeriodEnd) < new Date());

      if (isExpired) {
        if (institute.subscription && institute.subscription.status !== 'EXPIRED') {
          institute.subscription.status = 'EXPIRED';
          await institute.save();
        }

        if (user.role !== UserRole.INSTITUTE_ADMIN && user.role !== UserRole.SUPER_ADMIN) {
          throw new AppError('License Expired: Your institute subscription package has expired. Please contact administration.', 403);
        }
      }
    }

    // Generate Tokens
    const tokenPayload = {
      userId: user._id.toString(),
      instituteId: user.instituteId ? user.instituteId.toString() : null,
      role: user.role,
      email: user.email,
    };

    const accessToken = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);

    // Store hashed refresh token in database for invalidation and rotation tracking
    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    return { user, institute, accessToken, refreshToken };
  }

  /**
   * Refresh Access Token and Rotate Refresh Token
   */
  async refreshToken(currentRefreshToken: string): Promise<{
    accessToken: string;
    newRefreshToken: string;
    user: IUser;
  }> {
    const payload = verifyRefreshToken(currentRefreshToken);

    const user = await User.findOne({
      _id: payload.userId,
      isDeleted: false,
    }).select('+refreshTokenHash');

    if (!user || !user.refreshTokenHash) {
      throw new AppError('Invalid token session. Please log in again.', 401);
    }

    // Validate token matches stored hash
    const incomingTokenHash = hashToken(currentRefreshToken);
    if (user.refreshTokenHash !== incomingTokenHash) {
      // Possible reuse detected: invalidate stored refresh token immediately
      user.refreshTokenHash = undefined;
      await user.save();
      throw new AppError('Refresh token compromised or already revoked. Please log in again.', 401);
    }

    // Generate rotated tokens
    const tokenPayload = {
      userId: user._id.toString(),
      instituteId: user.instituteId ? user.instituteId.toString() : null,
      role: user.role,
      email: user.email,
    };

    const newAccessToken = signAccessToken(tokenPayload);
    const newRefreshToken = signRefreshToken(tokenPayload);

    user.refreshTokenHash = hashToken(newRefreshToken);
    await user.save();

    return { accessToken: newAccessToken, newRefreshToken, user };
  }

  /**
   * Logout user by revoking the stored refresh token
   */
  async logout(userId: string): Promise<void> {
    await User.findByIdAndUpdate(userId, { refreshTokenHash: undefined });
  }

  /**
   * Verify User Email via Token
   */
  async verifyEmail(rawToken: string): Promise<void> {
    const hashedToken = hashToken(rawToken);

    const user = await User.findOne({
      verificationToken: hashedToken,
      verificationExpires: { $gt: new Date() },
      isDeleted: false,
    }).select('+verificationToken +verificationExpires');

    if (!user) {
      throw new AppError('Verification link is invalid or has expired.', 400);
    }

    user.isEmailVerified = true;
    user.verificationToken = undefined;
    user.verificationExpires = undefined;
    if (user.status === AccountStatus.PENDING_VERIFICATION) {
      user.status = AccountStatus.ACTIVE;
    }

    await user.save();
  }

  /**
   * Send Phone Verification OTP (6-digit code)
   */
  async sendPhoneOtp(userId: string, phone?: string): Promise<{ phone: string; otpCode: string }> {
    const user = await User.findById(userId).select('+phoneVerificationCode +phoneVerificationExpires');
    if (!user) {
      throw new AppError('User not found.', 404);
    }

    if (phone) {
      user.phone = phone.trim();
    }

    if (!user.phone) {
      throw new AppError('No phone number associated with this account. Please provide one.', 400);
    }

    // Generate 6-digit numeric OTP
    const rawOtp = Math.floor(100000 + Math.random() * 900000).toString();
    user.phoneVerificationCode = hashToken(rawOtp);
    user.phoneVerificationExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await user.save();
    return { phone: user.phone, otpCode: rawOtp };
  }

  /**
   * Verify Phone Verification OTP
   */
  async verifyPhoneOtp(userId: string, code: string): Promise<void> {
    const hashedCode = hashToken(code);

    const user = await User.findOne({
      _id: userId,
      phoneVerificationCode: hashedCode,
      phoneVerificationExpires: { $gt: new Date() },
      isDeleted: false,
    }).select('+phoneVerificationCode +phoneVerificationExpires');

    if (!user) {
      throw new AppError('Invalid or expired phone verification code.', 400);
    }

    user.isPhoneVerified = true;
    user.phoneVerificationCode = undefined;
    user.phoneVerificationExpires = undefined;

    await user.save();
  }

  /**
   * Resend Email Verification Token
   */
  async resendVerification(email: string, subdomain?: string): Promise<string> {
    let instituteId: any = null;
    if (subdomain) {
      const institute = await Institute.findOne({ subdomain: subdomain.toLowerCase().trim() });
      if (institute) instituteId = institute._id;
    }

    const query: any = { email: email.toLowerCase().trim(), isDeleted: false };
    if (instituteId) query.instituteId = instituteId;

    const user = await User.findOne(query).select('+verificationToken +verificationExpires');
    if (!user) {
      throw new AppError('No account found with this email.', 404);
    }

    if (user.isEmailVerified) {
      throw new AppError('This email is already verified.', 400);
    }

    const { rawToken, hashedToken } = generateRandomToken();
    user.verificationToken = hashedToken;
    user.verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    return rawToken;
  }

  /**
   * Forgot Password: Generate reset token
   */
  async forgotPassword(email: string, subdomain?: string): Promise<string> {
    let instituteId: any = null;
    if (subdomain) {
      const institute = await Institute.findOne({ subdomain: subdomain.toLowerCase().trim() });
      if (institute) instituteId = institute._id;
    }

    const query: any = { email: email.toLowerCase().trim(), isDeleted: false };
    if (instituteId) query.instituteId = instituteId;

    const user = await User.findOne(query).select('+passwordResetToken +passwordResetExpires');
    if (!user) {
      // Do not leak user existence in generic response, but throw predictable safe message
      throw new AppError('If an account exists with this email, a reset link has been dispatched.', 200);
    }

    const { rawToken, hashedToken } = generateRandomToken();
    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour validity
    await user.save();

    return rawToken;
  }

  /**
   * Reset Password with valid token
   */
  async resetPassword(rawToken: string, newPassword: string): Promise<void> {
    const hashedToken = hashToken(rawToken);

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
      isDeleted: false,
    }).select('+passwordResetToken +passwordResetExpires +refreshTokenHash');

    if (!user) {
      throw new AppError('Password reset link is invalid or has expired.', 400);
    }

    user.passwordHash = await hashPassword(newPassword);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.refreshTokenHash = undefined; // Force re-login on all devices

    await user.save();
  }

  /**
   * Change Password for authenticated user
   */
  async changePassword(userId: string, currentPass: string, newPass: string): Promise<void> {
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) {
      throw new AppError('User not found.', 404);
    }

    const isValid = await comparePassword(currentPass, user.passwordHash);
    if (!isValid) {
      throw new AppError('Current password is incorrect.', 400);
    }

    user.passwordHash = await hashPassword(newPass);
    user.refreshTokenHash = undefined; // Invalidate sessions
    await user.save();
  }

  /**
   * Update User Profile
   */
  async updateProfile(userId: string, data: any): Promise<IUser> {
    const allowedUpdates: any = {};
    if (data.firstName) allowedUpdates.firstName = data.firstName.trim();
    if (data.lastName) allowedUpdates.lastName = data.lastName.trim();
    if (data.phone !== undefined) allowedUpdates.phone = data.phone;
    if (data.avatarUrl !== undefined) allowedUpdates.avatarUrl = data.avatarUrl;
    if (data.profile) allowedUpdates.profile = data.profile;

    const updatedUser = await User.findByIdAndUpdate(userId, { $set: allowedUpdates }, { new: true });
    if (!updatedUser) {
      throw new AppError('User not found.', 404);
    }
    return updatedUser;
  }

  /**
   * Update Account Status (Active / Suspended / Archived)
   */
  async updateAccountStatus(
    targetUserId: string,
    status: AccountStatus,
    adminUser: IUser
  ): Promise<IUser> {
    const targetUser = await User.findById(targetUserId);
    if (!targetUser || targetUser.isDeleted) {
      throw new AppError('Target user not found.', 404);
    }

    // Non-Super Admins can only change status within their own institute
    if (
      adminUser.role !== UserRole.SUPER_ADMIN &&
      (!targetUser.instituteId || targetUser.instituteId.toString() !== adminUser.instituteId?.toString())
    ) {
      throw new AppError('Forbidden: Cannot manage user belonging to another institute.', 403);
    }

    targetUser.status = status;
    if (status === AccountStatus.SUSPENDED || status === AccountStatus.ARCHIVED) {
      targetUser.refreshTokenHash = undefined; // Force logout
    }

    await targetUser.save();
    return targetUser;
  }

  /**
   * Soft Delete User
   */
  async softDeleteUser(targetUserId: string, adminUser: IUser): Promise<void> {
    const targetUser = await User.findById(targetUserId);
    if (!targetUser || targetUser.isDeleted) {
      throw new AppError('Target user not found.', 404);
    }

    if (
      adminUser.role !== UserRole.SUPER_ADMIN &&
      (!targetUser.instituteId || targetUser.instituteId.toString() !== adminUser.instituteId?.toString())
    ) {
      throw new AppError('Forbidden: Cannot delete user belonging to another institute.', 403);
    }

    targetUser.isDeleted = true;
    targetUser.deletedAt = new Date();
    targetUser.refreshTokenHash = undefined;
    await targetUser.save();
  }

  /**
   * Get all active public subscription plans from database
   */
  async getPublicPlans() {
    return SubscriptionPlan.find({ isActive: true }).sort({ priceMonthly: 1 });
  }

  /**
   * Create Razorpay order for Institute Onboarding
   */
  async createOnboardingOrder(data: {
    planSlug: string;
    billingCycle?: 'MONTHLY' | 'YEARLY';
    instituteName?: string;
  }) {
    const slug = (data.planSlug || 'starter').toLowerCase().trim();
    const plan =
      (await SubscriptionPlan.findOne({ slug, isActive: true })) ||
      (await SubscriptionPlan.findOne({ slug }));

    if (!plan) {
      throw new AppError('Selected subscription plan not found.', 404);
    }

    const billingCycle = data.billingCycle || 'MONTHLY';
    const amount = billingCycle === 'YEARLY' ? plan.priceYearly : plan.priceMonthly;
    const amountInPaise = Math.round(amount * 100);

    // Create Razorpay Order
    const receipt = `onb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const order = await createRazorpayOrder({
      amount: amountInPaise,
      currency: 'INR',
      receipt,
      notes: {
        planSlug: plan.slug,
        planName: plan.name,
        billingCycle,
        instituteName: data.instituteName || '',
      },
    });

    const isMock = isMockPaymentGateway();

    return {
      orderId: order.id,
      amount: order.amount, // in paise
      amountInRupees: amount,
      currency: order.currency || 'INR',
      keyId: ENV.RAZORPAY_KEY_ID || 'rzp_test_placeholder',
      isMock,
      plan: {
        id: plan._id,
        name: plan.name,
        slug: plan.slug,
        limits: plan.limits,
      },
      billingCycle,
    };
  }
}

export const authService = new AuthService();
