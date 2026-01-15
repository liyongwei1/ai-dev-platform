db = db.getSiblingDB("aidev");

db.createCollection("designs");
db.createCollection("design_versions");
db.createCollection("code_mappings");

db.designs.createIndex(
  { project_id: 1, name: 1 },
  { unique: true }
);

db.design_versions.createIndex(
  { design_id: 1, version: -1 }
);

db.code_mappings.createIndex(
  { project_id: 1, file_path: 1 },
  { unique: true }
);

/*
designs
{
  _id,
  project_id,
  name,
  current_version,
  updated_at
}

design_versions
{
  _id,
  design_id,
  version,
  content,        // 完整 JSON 设计
  source,         // "llm" | "code_sync" | "human"
  created_at
}

code_mappings
{
  project_id,
  file_path,
  design_node_id
}
*/
