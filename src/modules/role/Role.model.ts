import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IRolePermission {
  module: string;
  actions: string[];
}

export interface IRole extends Document {
  instituteId: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  isSystemRole: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  permissions: IRolePermission[];
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RolePermissionSchema = new Schema<IRolePermission>(
  {
    module: {
      type: String,
      required: [true, 'Module identifier is required'],
      trim: true,
    },
    actions: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

const RoleSchema = new Schema<IRole>(
  {
    instituteId: {
      type: Schema.Types.ObjectId,
      ref: 'Institute',
      required: [true, 'Institute ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Role name is required'],
      trim: true,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    isSystemRole: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
    permissions: {
      type: [RolePermissionSchema],
      default: [],
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to guarantee unique role name per institute
RoleSchema.index(
  { instituteId: 1, name: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);

export const Role = mongoose.model<IRole>('Role', RoleSchema);
