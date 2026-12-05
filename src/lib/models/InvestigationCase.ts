import mongoose, { Schema } from "mongoose";

const investigationCaseSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, maxlength: 1_000, default: "" },
    severity: { type: String, required: true, enum: ["critical", "error", "warning", "info", "low"] },
    status: { type: String, required: true, enum: ["open", "in_progress", "closed"], default: "open" },
    assignee: { type: String, required: true, maxlength: 80, default: "Unassigned" },
    eventIds: { type: [String], default: [] },
    seedKey: { type: String, unique: true, sparse: true, index: true },
  },
  { timestamps: true, collection: "investigation_cases" },
);

const InvestigationCase =
  mongoose.models.InvestigationCase ??
  mongoose.model("InvestigationCase", investigationCaseSchema);

export default InvestigationCase;
