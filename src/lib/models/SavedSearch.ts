import mongoose, { Schema } from "mongoose";

const savedSearchSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    query: { type: String, required: true, maxlength: 500, default: "" },
    timeRange: { type: String, required: true, default: "24h" },
    index: { type: String, required: true, default: "*" },
    seedKey: { type: String, unique: true, sparse: true, index: true },
  },
  { timestamps: true, collection: "saved_searches" },
);

const SavedSearch =
  mongoose.models.SavedSearch ??
  mongoose.model("SavedSearch", savedSearchSchema);

export default SavedSearch;
