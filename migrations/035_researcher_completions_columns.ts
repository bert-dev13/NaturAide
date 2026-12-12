import {
  Migration,
  DbExecutor,
  tableExists,
  addColumnIfNotExists,
} from "../src/lib/migration-helpers";

/**
 * Idempotent, MySQL 8/9-compatible migration ensuring `research_completions`
 * has all Section 3 / Paper Submission & Completion columns (`scientificInterpretation`,
 * `biologicalInterpretation`, `evidenceAlignment`, `evidenceGaps`, approval flags,
 * `stageStatus`, `approvedVersionTag`, `approvedSubmissionId`, `updatedAt`) and
 * nullable text fields (`abstract`, `keyFindings`, `conclusion`) for strict SQL mode.
 */
export const migration: Migration = {
  id: "035_researcher_completions_columns",
  name: "Researcher Completions Interpretation, Approval, and Strict-Mode Columns",
  domain: "researcher",
  up: async (conn: DbExecutor) => {
    if (!(await tableExists(conn, "research_completions"))) {
      return;
    }

    const cols: Array<[string, string]> = [
      ["scientificInterpretation", "LONGTEXT NULL"],
      ["biologicalInterpretation", "LONGTEXT NULL"],
      ["evidenceAlignment", "LONGTEXT NULL"],
      ["evidenceGaps", "TEXT NULL"],
      ["isSynthesisApproved", "TINYINT(1) NOT NULL DEFAULT 0"],
      ["isInterpretationApproved", "TINYINT(1) NOT NULL DEFAULT 0"],
      ["isConclusionApproved", "TINYINT(1) NOT NULL DEFAULT 0"],
      ["stageStatus", "VARCHAR(50) NULL DEFAULT 'IN_PROGRESS'"],
      ["approvedVersionTag", "VARCHAR(50) NULL"],
      ["approvedSubmissionId", "INT NULL"],
      [
        "updatedAt",
        "DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)",
      ],
    ];

    for (const [col, def] of cols) {
      await addColumnIfNotExists(conn, "research_completions", col, def);
    }

    // Allow partial executive-summary inserts under MySQL strict mode
    await conn.query(
      `ALTER TABLE research_completions
       MODIFY COLUMN abstract LONGTEXT NULL,
       MODIFY COLUMN keyFindings TEXT NULL,
       MODIFY COLUMN conclusion TEXT NULL`
    );
  },
};
