import type { Migration } from "../src/lib/migration-helpers";
import { addColumnIfNotExists } from "../src/lib/migration-helpers";

export const migration: Migration = {
  id: "028_community_chat_conversations_and_messages_compat",
  domain: "community",
  name: "Add isArchived, currentPreparationId, PREPARATION context enum to conversations and metadata column to messages",
  up: async (conn) => {
    // 1. conversations compatibility columns
    await addColumnIfNotExists(
      conn,
      "conversations",
      "isArchived",
      "TINYINT(1) NOT NULL DEFAULT 0 AFTER title"
    );
    await addColumnIfNotExists(
      conn,
      "conversations",
      "currentPreparationId",
      "VARCHAR(191) NULL AFTER currentProductId"
    );

    // Ensure activeContextType enum supports 'PREPARATION'
    await conn.query(`
      ALTER TABLE conversations
      MODIFY COLUMN activeContextType ENUM('NONE', 'PLANT', 'PRODUCT', 'PREPARATION') NOT NULL DEFAULT 'NONE'
    `);

    // 2. messages metadata column for structured assistant context cards
    await addColumnIfNotExists(
      conn,
      "messages",
      "metadata",
      "LONGTEXT NULL AFTER content"
    );
  },
};

export default migration;
