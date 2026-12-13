export type GlucoseStatus = "low" | "normal" | "elevated";

export function getGlucoseStatus(value: number): {
  status: GlucoseStatus;
  label: string;
} {
  if (value < 70) {
    return { status: "low", label: "Low" };
  }
  if (value <= 140) {
    return { status: "normal", label: "In range" };
  }
  return { status: "elevated", label: "Elevated" };
}
