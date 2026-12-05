import mongoose, { Schema, type InferSchemaType } from "mongoose";

const indexedEventSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    fixtureVersion: { type: String, required: true, index: true },
    timestamp: { type: Date, required: true, index: true },
    index: { type: String, required: true, index: true },
    sourcetype: { type: String, required: true, index: true },
    source: { type: String, required: true },
    host: { type: String, required: true, index: true },
    severity: { type: String, required: true, enum: ["critical", "error", "warning", "info", "low"] },
    message: { type: String, required: true },
    fields: { type: Schema.Types.Mixed, required: true, default: {} },
  },
  { timestamps: true, collection: "indexed_events" },
);

export type IndexedEventDocument = InferSchemaType<typeof indexedEventSchema> & {
  _id: mongoose.Types.ObjectId;
};

const IndexedEvent =
  mongoose.models.IndexedEvent ??
  mongoose.model("IndexedEvent", indexedEventSchema);

export default IndexedEvent as mongoose.Model<IndexedEventDocument>;
