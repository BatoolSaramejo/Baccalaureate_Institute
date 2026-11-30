import mongoose from "mongoose";

const { Schema } = mongoose;

const classSectionSchema = new Schema(
  {
    sectionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    branch: {
      type: String,
      required: true,
      enum: ["scientific", "literary"],
    },
    teacherIds: [
      {
        type: Schema.Types.ObjectId,
        ref: "Teacher",
      },
    ],
    studentIds: [
      {
        type: Schema.Types.ObjectId,
        ref: "Student",
      },
    ],
    status: {
      type: String,
      enum: ["active", "closed"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

// A section number is unique inside its branch
classSectionSchema.index({ branch: 1, sectionNumber: 1 }, { unique: true });

const ClassSection = mongoose.model("ClassSection", classSectionSchema);

export default ClassSection;