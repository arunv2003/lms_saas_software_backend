import { Types } from 'mongoose';
import { Institute, IInstitute } from '../institute/Institute.model.js';
import { User, IUser } from '../auth/User.model.js';
import { SubscriptionPlan, ISubscriptionPlan } from '../payment/SubscriptionPlan.model.js';
import { AuditLog, IAuditLog } from './AuditLog.model.js';
import { SupportTicket, ISupportTicket, TicketStatus } from '../communication/SupportTicket.model.js';
import { Coupon, ICoupon } from '../payment/Coupon.model.js';
import { PlatformSettings, IPlatformSettings } from './PlatformSettings.model.js';
import { PaymentTransaction, PaymentStatus } from '../payment/PaymentTransaction.model.js';
import { Category, ICategory } from '../course/Category.model.js';
import { UserRole } from '../../constants/roles.js';
import { InstituteStatus, AccountStatus } from '../../constants/status.js';
import { AppError } from '../../utils/apiResponse.js';

export class SuperAdminService {
  /**
   * Platform-wide KPI and Metrics Aggregation
   */
  async getDashboardStats() {
    const [
      totalInstitutes,
      activeInstitutes,
      pendingInstitutes,
      suspendedInstitutes,
      totalUsers,
      totalStudents,
      totalTeachers,
      totalInstituteAdmins,
      openTickets,
      revenueStats,
    ] = await Promise.all([
      Institute.countDocuments({ isDeleted: false }),
      Institute.countDocuments({ status: InstituteStatus.ACTIVE, isDeleted: false }),
      Institute.countDocuments({ status: InstituteStatus.PENDING, isDeleted: false }),
      Institute.countDocuments({ status: InstituteStatus.SUSPENDED, isDeleted: false }),
      User.countDocuments({ isDeleted: false }),
      User.countDocuments({ role: UserRole.STUDENT, isDeleted: false }),
      User.countDocuments({ role: UserRole.TEACHER, isDeleted: false }),
      User.countDocuments({ role: UserRole.INSTITUTE_ADMIN, isDeleted: false }),
      SupportTicket.countDocuments({ status: { $in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS] } }),
      PaymentTransaction.aggregate([
        { $match: { status: PaymentStatus.SUCCESS } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$amount' },
            transactionCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    // 30-Day Growth Trends
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [instituteTrends, revenueTrends, recentInstitutes, recentLogs] = await Promise.all([
      Institute.aggregate([
        { $match: { createdAt: { $gte: thirtyDaysAgo }, isDeleted: false } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      PaymentTransaction.aggregate([
        { $match: { createdAt: { $gte: thirtyDaysAgo }, status: PaymentStatus.SUCCESS } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            revenue: { $sum: '$amount' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Institute.find({ isDeleted: false })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('name subdomain status subscription createdAt contact.email'),
      AuditLog.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('performedBy', 'firstName lastName email'),
    ]);

    const totalRevenue = revenueStats[0]?.totalRevenue || 0;
    // Estimated Monthly Recurring Revenue (active paid institutes approx)
    const mrr = activeInstitutes * 2499;

    return {
      overview: {
        institutes: {
          total: totalInstitutes,
          active: activeInstitutes,
          pending: pendingInstitutes,
          suspended: suspendedInstitutes,
        },
        users: {
          total: totalUsers,
          students: totalStudents,
          teachers: totalTeachers,
          instituteAdmins: totalInstituteAdmins,
        },
        financial: {
          totalRevenue,
          mrr,
          currency: 'INR',
        },
        support: {
          openTickets,
        },
      },
      charts: {
        instituteGrowth: instituteTrends,
        revenueTimeline: revenueTrends,
      },
      recent: {
        institutes: recentInstitutes,
        auditLogs: recentLogs,
      },
    };
  }

  /**
   * Paginated Institutes List with Search and Filtering
   */
  async getInstitutes(params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.max(1, Math.min(100, params.limit || 10));
    const skip = (page - 1) * limit;

    const query: any = { isDeleted: false };

    if (params.status && params.status !== 'ALL') {
      query.status = params.status;
    }

    if (params.search) {
      const searchRegex = new RegExp(params.search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { subdomain: searchRegex },
        { 'contact.email': searchRegex },
        { 'contact.phone': searchRegex },
        { 'contact.city': searchRegex },
        { registrationNumber: searchRegex },
      ];
    }

    const sortField = params.sortBy || 'createdAt';
    const sortOrder = params.sortOrder === 'asc' ? 1 : -1;

    const [institutes, total] = await Promise.all([
      Institute.find(query)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit),
      Institute.countDocuments(query),
    ]);

    // Enhance with member counts
    const enhanced = await Promise.all(
      institutes.map(async (inst) => {
        const [studentCount, teacherCount] = await Promise.all([
          User.countDocuments({ instituteId: inst._id, role: UserRole.STUDENT, isDeleted: false }),
          User.countDocuments({ instituteId: inst._id, role: UserRole.TEACHER, isDeleted: false }),
        ]);
        return {
          ...inst.toObject(),
          stats: {
            students: studentCount,
            teachers: teacherCount,
          },
        };
      })
    );

    return {
      institutes: enhanced,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get Single Institute Details
   */
  async getInstituteById(id: string) {
    const institute = await Institute.findOne({ _id: id, isDeleted: false });
    if (!institute) {
      throw new AppError('Institute not found.', 404);
    }

    const [adminUser, studentCount, teacherCount, payments] = await Promise.all([
      User.findOne({ instituteId: institute._id, role: UserRole.INSTITUTE_ADMIN, isDeleted: false }),
      User.countDocuments({ instituteId: institute._id, role: UserRole.STUDENT, isDeleted: false }),
      User.countDocuments({ instituteId: institute._id, role: UserRole.TEACHER, isDeleted: false }),
      PaymentTransaction.find({ instituteId: institute._id }).sort({ createdAt: -1 }).limit(10),
    ]);

    return {
      institute,
      adminUser,
      stats: {
        students: studentCount,
        teachers: teacherCount,
      },
      paymentHistory: payments,
    };
  }

  /**
   * Update Institute Status (Approve, Suspend, Activate, Extend Trial)
   */
  async updateInstituteStatus(
    id: string,
    status: InstituteStatus,
    adminUserId: string,
    options?: { notes?: string; extendTrialDays?: number }
  ) {
    const institute = await Institute.findById(id);
    if (!institute || institute.isDeleted) {
      throw new AppError('Institute not found.', 404);
    }

    const prevStatus = institute.status;
    institute.status = status;

    if (options?.extendTrialDays) {
      const currentEnd = institute.subscription.currentPeriodEnd || new Date();
      const newEnd = new Date(currentEnd.getTime() + options.extendTrialDays * 24 * 60 * 60 * 1000);
      institute.subscription.currentPeriodEnd = newEnd;
    }

    await institute.save();

    // Log administrative action
    await AuditLog.create({
      action: `INSTITUTE_STATUS_CHANGE_${status}`,
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: {
        entityType: 'Institute',
        entityId: institute._id,
      },
      details: {
        previousStatus: prevStatus,
        newStatus: status,
        notes: options?.notes || '',
        extendedDays: options?.extendTrialDays || 0,
      },
    });

    return institute;
  }

  async updateInstitute(
    id: string,
    data: {
      name?: string;
      subdomain?: string;
      brandColor?: string;
      logoUrl?: string;
      bannerUrl?: string;
      instituteType?: string;
      academicClassification?: 'SCHOOL' | 'COLLEGE' | 'COACHING' | 'OTHER';
      courseTracks?: string[];
      affiliatedBoardOrUniversity?: string;
      academicStructure?: any;
      status?: InstituteStatus;
      contact?: {
        email?: string;
        phone?: string;
        address?: string;
        city?: string;
        country?: string;
      };
      subscription?: any;
      limits?: any;
      compliance?: any;
    },
    adminUserId: string
  ) {
    const institute = await Institute.findById(id);
    if (!institute || institute.isDeleted) {
      throw new AppError('Institute not found.', 404);
    }

    if (data.name) institute.name = data.name.trim();
    if (data.subdomain) {
      const sub = data.subdomain.toLowerCase().trim();
      const existing = await Institute.findOne({ subdomain: sub, _id: { $ne: id }, isDeleted: false });
      if (existing) throw new AppError('Subdomain already in use.', 409);
      institute.subdomain = sub;
    }
    if (data.brandColor) institute.brandColor = data.brandColor;
    if (data.logoUrl !== undefined) institute.logoUrl = data.logoUrl;
    if (data.bannerUrl !== undefined) institute.bannerUrl = data.bannerUrl;
    if (data.instituteType) institute.instituteType = data.instituteType;
    if (data.academicClassification) (institute as any).academicClassification = data.academicClassification;
    if (Array.isArray(data.courseTracks)) (institute as any).courseTracks = data.courseTracks;
    if (data.affiliatedBoardOrUniversity !== undefined) (institute as any).affiliatedBoardOrUniversity = data.affiliatedBoardOrUniversity;
    if (data.academicStructure) (institute as any).academicStructure = data.academicStructure;
    if (data.status) institute.status = data.status;
    if (data.contact) {
      institute.contact = {
        ...institute.contact,
        ...data.contact,
      };
    }
    if (data.compliance) {
      institute.compliance = {
        ...institute.compliance,
        ...data.compliance,
        documents: data.compliance.documents || institute.compliance?.documents,
      };
    }
    if (data.subscription) {
      institute.subscription = {
        ...institute.subscription,
        ...data.subscription,
      };
    }
    if (data.limits) {
      institute.limits = {
        ...institute.limits,
        ...data.limits,
      };
    }

    await institute.save();

    await AuditLog.create({
      action: 'INSTITUTE_UPDATED',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: { entityType: 'Institute', entityId: institute._id },
      details: { name: institute.name, subdomain: institute.subdomain },
    });

    return institute;
  }

  async deleteInstitute(id: string, adminUserId: string) {
    const institute = await Institute.findById(id);
    if (!institute || institute.isDeleted) {
      throw new AppError('Institute not found.', 404);
    }

    institute.isDeleted = true;
    institute.status = InstituteStatus.SUSPENDED;
    await institute.save();

    await AuditLog.create({
      action: 'INSTITUTE_DELETED',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: { entityType: 'Institute', entityId: institute._id },
      details: { instituteName: institute.name },
    });

    return institute;
  }

  /**
   * Update Institute Entitlements, Limits, Expiration & KYC Compliance Documents
   */
  async updateInstituteEntitlements(
    id: string,
    data: {
      subscription?: any;
      limits?: any;
      settings?: any;
      compliance?: any;
    },
    adminUserId: string
  ) {
    const institute = await Institute.findById(id);
    if (!institute || institute.isDeleted) {
      throw new AppError('Institute not found.', 404);
    }

    if (data.subscription) {
      institute.subscription = {
        ...institute.subscription,
        ...data.subscription,
        currentPeriodEnd: data.subscription.currentPeriodEnd
          ? new Date(data.subscription.currentPeriodEnd)
          : institute.subscription.currentPeriodEnd,
      };
    }

    if (data.limits) {
      institute.limits = {
        ...institute.limits,
        ...data.limits,
      };
    }

    if (data.settings) {
      institute.settings = {
        ...institute.settings,
        ...data.settings,
      };
    }

    if (data.compliance) {
      institute.compliance = {
        ...institute.compliance,
        ...data.compliance,
        documents: data.compliance.documents || institute.compliance?.documents || [],
        verifiedAt:
          data.compliance.verificationStatus === 'VERIFIED'
            ? new Date()
            : institute.compliance?.verifiedAt,
      };
    }

    await institute.save();

    await AuditLog.create({
      action: 'INSTITUTE_ENTITLEMENTS_UPDATED',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: {
        entityType: 'Institute',
        entityId: institute._id,
      },
      details: {
        updatedFields: Object.keys(data),
      },
    });

    return institute;
  }

  /**
   * Subscription Plans CRUD
   */
  async getSubscriptionPlans() {
    return await SubscriptionPlan.find().sort({ priceMonthly: 1 });
  }

  async createSubscriptionPlan(data: any, adminUserId: string) {
    const existing = await SubscriptionPlan.findOne({ slug: data.slug.toLowerCase().trim() });
    if (existing) {
      throw new AppError('A subscription plan with this slug already exists.', 409);
    }

    const plan = await SubscriptionPlan.create(data);

    await AuditLog.create({
      action: 'PLAN_CREATED',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: { entityType: 'SubscriptionPlan', entityId: plan._id },
      details: { name: plan.name, priceMonthly: plan.priceMonthly },
    });

    return plan;
  }

  async updateSubscriptionPlan(id: string, data: any, adminUserId: string) {
    const plan = await SubscriptionPlan.findByIdAndUpdate(id, { $set: data }, { new: true });
    if (!plan) {
      throw new AppError('Subscription plan not found.', 404);
    }

    await AuditLog.create({
      action: 'PLAN_UPDATED',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: { entityType: 'SubscriptionPlan', entityId: plan._id },
      details: data,
    });

    return plan;
  }

  async deleteSubscriptionPlan(id: string, adminUserId: string) {
    const plan = await SubscriptionPlan.findByIdAndDelete(id);
    if (!plan) {
      throw new AppError('Subscription plan not found.', 404);
    }

    await AuditLog.create({
      action: 'PLAN_DELETED',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: { entityType: 'SubscriptionPlan', entityId: new Types.ObjectId(id) },
      details: { name: plan.name },
    });
  }

  /**
   * Platform-wide User and Role Oversight
   */
  async getPlatformUsers(params: {
    page?: number;
    limit?: number;
    search?: string;
    role?: string;
    status?: string;
    instituteId?: string;
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.max(1, Math.min(100, params.limit || 10));
    const skip = (page - 1) * limit;

    const query: any = {
      isDeleted: false,
      role: { $in: [UserRole.SUPER_ADMIN, UserRole.INSTITUTE_ADMIN] },
    };

    if (params.role && params.role !== 'ALL') {
      if (params.role === UserRole.SUPER_ADMIN || params.role === UserRole.INSTITUTE_ADMIN) {
        query.role = params.role;
      }
    }
    if (params.status && params.status !== 'ALL') {
      query.status = params.status;
    }
    if (params.instituteId) {
      query.instituteId = new Types.ObjectId(params.instituteId);
    }
    if (params.search) {
      const searchTerms = params.search.trim().split(/\s+/);
      const regex = new RegExp(params.search.trim(), 'i');

      const searchConditions: any[] = [
        { firstName: regex },
        { lastName: regex },
        { email: regex },
        { phone: regex },
      ];

      if (searchTerms.length > 1) {
        searchConditions.push({
          $and: [
            { firstName: new RegExp(searchTerms[0], 'i') },
            { lastName: new RegExp(searchTerms.slice(1).join(' '), 'i') },
          ],
        });
      }

      // Also allow searching by institute name
      const matchingInstitutes = await Institute.find({
        name: regex,
        isDeleted: false,
      }).select('_id');
      if (matchingInstitutes.length > 0) {
        searchConditions.push({
          instituteId: { $in: matchingInstitutes.map((i) => i._id) },
        });
      }

      query.$or = searchConditions;
    }

    const [users, total] = await Promise.all([
      User.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('instituteId', 'name subdomain'),
      User.countDocuments(query),
    ]);

    return {
      users,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateUserRoleOrStatus(
    userId: string,
    data: { firstName?: string; lastName?: string; email?: string; role?: UserRole; status?: AccountStatus },
    adminUserId: string
  ) {
    const user = await User.findById(userId);
    if (!user || user.isDeleted) {
      throw new AppError('User not found.', 404);
    }

    const previousData = { role: user.role, status: user.status };

    if (data.firstName) user.firstName = data.firstName.trim();
    if (data.lastName) user.lastName = data.lastName.trim();
    if (data.email) user.email = data.email.toLowerCase().trim();
    if (data.role) user.role = data.role;
    if (data.status) user.status = data.status;

    await user.save();

    await AuditLog.create({
      action: 'USER_MODIFIED_BY_SUPER_ADMIN',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: { entityType: 'User', entityId: user._id },
      details: { previous: previousData, updated: data },
    });

    return user;
  }

  async deleteUser(userId: string, adminUserId: string) {
    const user = await User.findById(userId);
    if (!user || user.isDeleted) {
      throw new AppError('User not found.', 404);
    }

    user.isDeleted = true;
    await user.save();

    await AuditLog.create({
      action: 'USER_DELETED_BY_SUPER_ADMIN',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: { entityType: 'User', entityId: user._id },
      details: { email: user.email, role: user.role },
    });

    return user;
  }

  /**
   * Audit Logs Browser
   */
  async getAuditLogs(params: { page?: number; limit?: number; action?: string; search?: string }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.max(1, Math.min(100, params.limit || 10));
    const skip = (page - 1) * limit;

    const query: any = {};
    if (params.action && params.action !== 'ALL') {
      if (params.action === 'SETTINGS') {
        query.action = { $regex: /SETTINGS|SECURITY/i };
      } else if (params.action === 'INSTITUTE') {
        query.action = { $regex: /INSTITUTE/i };
      } else if (params.action === 'PLAN') {
        query.action = { $regex: /PLAN/i };
      } else if (params.action === 'COUPON') {
        query.action = { $regex: /COUPON/i };
      } else {
        query.action = new RegExp(params.action.trim(), 'i');
      }
    }

    if (params.search) {
      const searchRegex = new RegExp(params.search.trim(), 'i');

      // Match users by name or email so operator search works
      const matchedUsers = await User.find({
        $or: [
          { email: searchRegex },
          { firstName: searchRegex },
          { lastName: searchRegex },
        ],
      }).select('_id');
      const userIds = matchedUsers.map((u) => u._id);

      query.$or = [
        { action: searchRegex },
        { ipAddress: searchRegex },
        { 'targetEntity.entityType': searchRegex },
        { 'targetEntity.entityId': searchRegex },
        { 'details.instituteName': searchRegex },
        { 'details.planName': searchRegex },
        { 'details.approvedBy': searchRegex },
        ...(userIds.length > 0 ? [{ performedBy: { $in: userIds } }] : []),
      ];
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('performedBy', 'firstName lastName email role'),
      AuditLog.countDocuments(query),
    ]);

    return {
      logs,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Coupons Management
   */
  async getCoupons(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    discountType?: string;
  }) {
    const query: any = {};

    if (params?.search) {
      const searchRegex = new RegExp(params.search.trim(), 'i');
      query.code = searchRegex;
    }

    if (params?.status && params.status !== 'ALL') {
      const now = new Date();
      if (params.status === 'ACTIVE') {
        query.isActive = true;
        query.validUntil = { $gte: now };
      } else if (params.status === 'INACTIVE') {
        query.isActive = false;
        query.validUntil = { $gte: now };
      } else if (params.status === 'EXPIRED') {
        query.validUntil = { $lt: now };
      }
    }

    if (params?.discountType && params.discountType !== 'ALL') {
      query.discountType = params.discountType;
    }

    const page = Math.max(1, params?.page || 1);
    const limit = Math.max(1, Math.min(100, params?.limit || 10));
    const skip = (page - 1) * limit;

    const [coupons, total] = await Promise.all([
      Coupon.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Coupon.countDocuments(query),
    ]);

    return {
      coupons,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async createCoupon(data: any, adminUserId: string) {
    const code = data.code.toUpperCase().trim();
    const existing = await Coupon.findOne({ code });
    if (existing) {
      throw new AppError('Coupon code already exists.', 409);
    }

    const coupon = await Coupon.create({ ...data, code });

    await AuditLog.create({
      action: 'COUPON_CREATED',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: { entityType: 'Coupon', entityId: coupon._id },
      details: { code: coupon.code, discountValue: coupon.discountValue },
    });

    return coupon;
  }

  async toggleCouponStatus(id: string) {
    const coupon = await Coupon.findById(id);
    if (!coupon) throw new AppError('Coupon not found.', 404);
    coupon.isActive = !coupon.isActive;
    await coupon.save();
    return coupon;
  }

  async updateCoupon(id: string, data: any, adminUserId: string) {
    const coupon = await Coupon.findById(id);
    if (!coupon) throw new AppError('Coupon not found.', 404);

    if (data.code) {
      const code = data.code.toUpperCase().trim();
      const existing = await Coupon.findOne({ code, _id: { $ne: id } });
      if (existing) throw new AppError('Coupon code already in use.', 409);
      coupon.code = code;
    }
    if (data.discountType) coupon.discountType = data.discountType;
    if (data.discountValue !== undefined) coupon.discountValue = Number(data.discountValue);
    if (data.maxDiscountAmount !== undefined) coupon.maxDiscountAmount = Number(data.maxDiscountAmount);
    if (data.minPurchaseAmount !== undefined) coupon.minPurchaseAmount = Number(data.minPurchaseAmount);
    if (data.usageLimit !== undefined) coupon.usageLimit = Number(data.usageLimit);
    if (data.validUntil) coupon.validUntil = new Date(data.validUntil);
    if (data.isActive !== undefined) coupon.isActive = Boolean(data.isActive);

    await coupon.save();

    await AuditLog.create({
      action: 'COUPON_UPDATED',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: { entityType: 'Coupon', entityId: coupon._id },
      details: { code: coupon.code },
    });

    return coupon;
  }

  async deleteCoupon(id: string, adminUserId: string) {
    const coupon = await Coupon.findByIdAndDelete(id);
    if (!coupon) throw new AppError('Coupon not found.', 404);
    await AuditLog.create({
      action: 'COUPON_DELETED',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: { entityType: 'Coupon', entityId: new Types.ObjectId(id) },
      details: { code: coupon.code },
    });
    return coupon;
  }

  /**
   * Support Tickets
   */
  async getSupportTickets(params: {
    status?: string;
    priority?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.max(1, Math.min(100, params.limit || 10));
    const skip = (page - 1) * limit;

    const query: any = {};
    if (params.status && params.status !== 'ALL') {
      query.status = params.status;
    }
    if (params.priority && params.priority !== 'ALL') {
      query.priority = params.priority;
    }
    if (params.search) {
      const searchRegex = new RegExp(params.search.trim(), 'i');
      query.$or = [
        { ticketNumber: searchRegex },
        { subject: searchRegex },
        { description: searchRegex },
      ];
    }

    const [tickets, total] = await Promise.all([
      SupportTicket.find(query)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'firstName lastName email')
        .populate('instituteId', 'name subdomain'),
      SupportTicket.countDocuments(query),
    ]);

    return {
      tickets,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async replySupportTicket(id: string, message: string, status?: TicketStatus, adminUserId?: string) {
    const ticket = await SupportTicket.findById(id);
    if (!ticket) throw new AppError('Ticket not found.', 404);

    ticket.messages.push({
      senderId: adminUserId ? new Types.ObjectId(adminUserId) : (ticket.userId as any),
      senderRole: 'SUPER_ADMIN',
      message: message.trim(),
      createdAt: new Date(),
    });

    if (status) {
      ticket.status = status;
    } else if (ticket.status === TicketStatus.OPEN) {
      ticket.status = TicketStatus.IN_PROGRESS;
    }

    await ticket.save();
    return ticket;
  }

  async deleteSupportTicket(id: string, adminUserId: string) {
    const ticket = await SupportTicket.findByIdAndDelete(id);
    if (!ticket) throw new AppError('Ticket not found.', 404);

    await AuditLog.create({
      action: 'TICKET_DELETED',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: { entityType: 'SupportTicket', entityId: new Types.ObjectId(id) },
      details: { ticketNumber: ticket.ticketNumber },
    });

    return ticket;
  }

  /**
   * Platform Settings
   */
  async getPlatformSettings() {
    let settings = await PlatformSettings.findOne();
    if (!settings) {
      settings = await PlatformSettings.create({});
    }
    return settings;
  }

  async updatePlatformSettings(data: any, adminUserId: string) {
    let settings = await PlatformSettings.findOne();
    if (!settings) {
      settings = await PlatformSettings.create(data);
    } else {
      Object.assign(settings, data);
      await settings.save();
    }

    await AuditLog.create({
      action: 'PLATFORM_SETTINGS_UPDATED',
      performedBy: new Types.ObjectId(adminUserId),
      targetEntity: { entityType: 'PlatformSettings', entityId: settings._id },
      details: data,
    });

    return settings;
  }

  /**
   * Categories
   */
  async getCategories() {
    return await Category.find().sort({ name: 1 });
  }

  async createCategory(data: any) {
    const existing = await Category.findOne({ slug: data.slug.toLowerCase().trim() });
    if (existing) throw new AppError('Category slug already exists.', 409);
    return await Category.create(data);
  }

  /**
   * Revenue Reports with Date Filter & Transactions
   */
  async getRevenueReports(days = 30) {
    const matchDate: Record<string, any> = {};
    if (days > 0) {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      matchDate.createdAt = { $gte: startDate };
    }

    const [timeline, byType, summary, recentTransactions, allTimeStats] = await Promise.all([
      PaymentTransaction.aggregate([
        { $match: { ...matchDate, status: PaymentStatus.SUCCESS } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            revenue: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      PaymentTransaction.aggregate([
        { $match: { ...matchDate, status: PaymentStatus.SUCCESS } },
        {
          $group: {
            _id: '$type',
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
      ]),
      PaymentTransaction.aggregate([
        { $match: matchDate },
        {
          $group: {
            _id: '$status',
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
      ]),
      PaymentTransaction.find(matchDate)
        .sort({ createdAt: -1 })
        .limit(100)
        .populate('instituteId', 'name subdomain brandColor')
        .populate('userId', 'firstName lastName email')
        .populate('planId', 'name priceMonthly priceYearly')
        .populate('courseId', 'title')
        .lean(),
      PaymentTransaction.aggregate([
        { $match: { status: PaymentStatus.SUCCESS } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$amount' },
            totalSuccessCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    return {
      days,
      timeline,
      byType,
      summary,
      recentTransactions,
      allTimeStats: allTimeStats[0] || { totalRevenue: 0, totalSuccessCount: 0 },
    };
  }
}

export const superAdminService = new SuperAdminService();
