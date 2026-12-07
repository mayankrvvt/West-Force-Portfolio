const mongoose = require("mongoose");

const certificationApplicationSchema = new mongoose.Schema(
  {
    firebaseUid: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    month: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "waitlisted"],
      default: "pending",
      required: true,
    },
    seat: {
      type: Number,
      min: 1,
      max: 10,
      default: null,
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

certificationApplicationSchema.index(
  { month: 1, firebaseUid: 1 },
  { unique: true }
);

certificationApplicationSchema.index({
  month: 1,
  status: 1,
  createdAt: 1,
});

certificationApplicationSchema.index(
  { month: 1, seat: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "confirmed" },
  }
);

module.exports = mongoose.model(
  "CertificationApplication",
  certificationApplicationSchema
);
