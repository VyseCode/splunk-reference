import mongoose, { Schema } from "mongoose";

const alertRuleSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    query: { type: String, required: true, maxlength: 500, default: "" },
    severity: { type: String, required: true, enum: ["critical", "error", "warning", "info", "low"] },
    threshold: { type: Number, required: true, min: 1, max: 100_000, default: 1 },
    enabled: { type: Boolean, required: true, default: true },
    lastTriggeredAt: { type: Date, default: null },
    seedKey: { type: String, unique: true, sparse: true, index: true },
  },
  { timestamps: true, collection: "alert_rules" },
);

const AlertRule =
  mongoose.models.AlertRule ??
  mongoose.model("AlertRule", alertRuleSchema);

export default AlertRule;
