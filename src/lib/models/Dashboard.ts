import mongoose, { Schema } from "mongoose";

const panelSchema = new Schema(
  {
    panelId: { type: String, required: true },
    title: { type: String, required: true, maxlength: 100 },
    visualization: { type: String, required: true, enum: ["stat", "line", "bar", "table"] },
    query: { type: String, required: true, maxlength: 500, default: "" },
  },
  { _id: false },
);

const dashboardSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, required: true, maxlength: 240, default: "" },
    panels: { type: [panelSchema], default: [] },
    seedKey: { type: String, unique: true, sparse: true, index: true },
  },
  { timestamps: true, collection: "dashboards" },
);

const Dashboard =
  mongoose.models.Dashboard ??
  mongoose.model("Dashboard", dashboardSchema);

export default Dashboard;
