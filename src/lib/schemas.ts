import { z } from "zod";
import { severityLevels } from "@/lib/types";

export const timeRanges = ["15m", "1h", "24h", "7d", "30d", "all"] as const;
export const severitySchema = z.enum(severityLevels);

export const eventSearchSchema = z.object({
  query: z.string().trim().max(500).default(""),
  timeRange: z.enum(timeRanges).default("24h"),
  index: z.string().trim().max(80).default("*"),
  sourcetype: z.string().trim().max(120).default("*"),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const savedSearchInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  query: z.string().trim().max(500).default(""),
  timeRange: z.enum(timeRanges).default("24h"),
  index: z.string().trim().max(80).default("*"),
}).strict();

const dashboardPanelInputSchema = z.object({
  title: z.string().trim().min(2).max(100),
  visualization: z.enum(["stat", "line", "bar", "table"]),
  query: z.string().trim().max(500).default(""),
}).strict();

export const dashboardInputSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(240).default(""),
  panels: z.array(dashboardPanelInputSchema).min(1).max(8),
}).strict();

export const alertInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  query: z.string().trim().min(1).max(500),
  severity: severitySchema,
  threshold: z.number().int().min(1).max(100_000).default(1),
}).strict();

export const alertUpdateSchema = z.object({
  enabled: z.boolean(),
}).strict();

export const caseInputSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(1_000).default(""),
  severity: severitySchema.default("warning"),
  assignee: z.string().trim().min(2).max(80).default("Unassigned"),
  eventIds: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
}).strict();

export const caseUpdateSchema = z.object({
  status: z.enum(["open", "in_progress", "closed"]).optional(),
  assignee: z.string().trim().min(2).max(80).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "Provide a case status or assignee to update.",
});
