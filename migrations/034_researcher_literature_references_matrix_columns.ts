import {
  Migration,
  DbExecutor,
  tableExists,
  addColumnIfNotExists,
} from "../src/lib/migration-helpers";

/**
 * Idempotent, MySQL 8/9-compatible migration ensuring `literature_references`
 * has all matrix and relevance columns queried by the In-Silico, Literature,
 * and Evidence routes (`relevanceToCurrentResearch`, `limitations`,
 * `researchNotes`, `tags`, `studyDesign`, `plantPart`, `researchMethods`,
 * `experimentalModel`, `evidenceScope`, `updatedAt`).
 */
export const migration: Migration = {
  id: "034_researcher_literature_references_matrix_columns",
  name: "Researcher Literature References Matrix and Relevance Columns",
  domain: "researcher",
  up: async (conn: DbExecutor) => {
    if (!(await tableExists(conn, "literature_references"))) {
      return;
    }

    const cols: Array<[string, string]> = [
      ["relevanceToCurrentResearch", "TEXT NULL"],
      ["limitations", "TEXT NULL"],
      ["researchNotes", "TEXT NULL"],
      ["tags", "TEXT NULL"],
      ["studyDesign", "VARCHAR(191) NULL"],
      ["plantPart", "VARCHAR(191) NULL"],
      ["researchMethods", "TEXT NULL"],
      ["experimentalModel", "VARCHAR(191) NULL"],
      ["evidenceScope", "VARCHAR(191) NULL"],
      [
        "updatedAt",
        "DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)",
      ],
    ];

    for (const [col, def] of cols) {
      await addColumnIfNotExists(conn, "literature_references", col, def);
    }
  },
};
