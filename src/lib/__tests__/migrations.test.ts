import { schema } from "../db/schema";
import { migrations } from "../db/migrations";

describe("WatermelonDB migrations", () => {
  it("reach the current schema version", () => {
    expect(migrations.maxVersion).toBe(schema.version);
  });

  it("migrate every upgrade path from v1 to the current version", () => {
    for (let from = 1; from < schema.version; from++) {
      const steps = migrations.sortedMigrations
        .filter((m) => m.toVersion > from)
        .flatMap((m) => m.steps);
      expect(steps.length).toBeGreaterThan(0);
    }
  });

  it("creates alert_reads exactly as the schema defines it", () => {
    const v5 = migrations.sortedMigrations.find((m) => m.toVersion === 5);
    const step = v5?.steps.find((st) => st.type === "create_table");
    if (!step || step.type !== "create_table") throw new Error("v5 has no create_table step");
    expect(step.schema.name).toBe("alert_reads");
    expect(step.schema.columnArray).toEqual(schema.tables.alert_reads.columnArray);
  });
});

describe("chw_cases.owner_id (v6)", () => {
  it("is added by the v6 migration exactly as the schema defines it", () => {
    const v6 = migrations.sortedMigrations.find((m) => m.toVersion === 6);
    const step = v6?.steps.find((st) => st.type === "add_columns");
    if (!step || step.type !== "add_columns") throw new Error("v6 has no add_columns step");
    expect(step.table).toBe("chw_cases");
    const owner = schema.tables.chw_cases.columns.owner_id;
    expect(owner).toEqual({ name: "owner_id", type: "string", isOptional: true });
    expect(step.columns).toEqual([owner]);
  });
});
