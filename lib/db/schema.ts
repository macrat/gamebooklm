export const schemaStatements = [
  "PRAGMA foreign_keys = ON",
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL,
    current_generation_id INTEGER NOT NULL,
    intro_message_id INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS session_intros (
    session_id TEXT PRIMARY KEY,
    user_prompt TEXT,
    assistant_message TEXT NOT NULL,
    user_message_id INTEGER,
    assistant_message_id INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS generations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    parent_id INTEGER,
    created_at TEXT NOT NULL,
    note TEXT,
    FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE,
    FOREIGN KEY(parent_id) REFERENCES generations(id) ON DELETE SET NULL
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    generation_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL,
    edited_from_id INTEGER,
    FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE,
    FOREIGN KEY(generation_id) REFERENCES generations(id) ON DELETE CASCADE,
    FOREIGN KEY(edited_from_id) REFERENCES messages(id) ON DELETE SET NULL
  )`,
  `CREATE TABLE IF NOT EXISTS scene_state (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    generation_id INTEGER NOT NULL,
    in_game_date TEXT,
    time_of_day TEXT,
    location TEXT,
    notes TEXT,
    FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE,
    FOREIGN KEY(generation_id) REFERENCES generations(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    generation_id INTEGER NOT NULL,
    status TEXT NOT NULL,
    content TEXT NOT NULL,
    FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE,
    FOREIGN KEY(generation_id) REFERENCES generations(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS entities (
    uuid TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    created_generation_id INTEGER NOT NULL,
    FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE,
    FOREIGN KEY(created_generation_id) REFERENCES generations(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS entity_names (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_uuid TEXT NOT NULL,
    generation_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    FOREIGN KEY(entity_uuid) REFERENCES entities(uuid) ON DELETE CASCADE,
    FOREIGN KEY(generation_id) REFERENCES generations(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS entity_observations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_uuid TEXT NOT NULL,
    generation_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    FOREIGN KEY(entity_uuid) REFERENCES entities(uuid) ON DELETE CASCADE,
    FOREIGN KEY(generation_id) REFERENCES generations(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS relations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    from_entity_uuid TEXT NOT NULL,
    to_entity_uuid TEXT NOT NULL,
    relation TEXT NOT NULL,
    generation_id INTEGER NOT NULL,
    FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE,
    FOREIGN KEY(from_entity_uuid) REFERENCES entities(uuid) ON DELETE CASCADE,
    FOREIGN KEY(to_entity_uuid) REFERENCES entities(uuid) ON DELETE CASCADE,
    FOREIGN KEY(generation_id) REFERENCES generations(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS deletions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    generation_id INTEGER NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE,
    FOREIGN KEY(generation_id) REFERENCES generations(id) ON DELETE CASCADE
  )`,
  "CREATE INDEX IF NOT EXISTS idx_generations_session ON generations(session_id)",
  "CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id)",
  "CREATE INDEX IF NOT EXISTS idx_messages_generation ON messages(generation_id)",
  "CREATE INDEX IF NOT EXISTS idx_tasks_session ON tasks(session_id)",
  "CREATE INDEX IF NOT EXISTS idx_tasks_task_id ON tasks(task_id)",
  "CREATE INDEX IF NOT EXISTS idx_entities_session ON entities(session_id)",
  "CREATE INDEX IF NOT EXISTS idx_entity_names_entity ON entity_names(entity_uuid)",
  "CREATE INDEX IF NOT EXISTS idx_entity_observations_entity ON entity_observations(entity_uuid)",
  "CREATE INDEX IF NOT EXISTS idx_relations_session ON relations(session_id)",
  "CREATE INDEX IF NOT EXISTS idx_deletions_session ON deletions(session_id)",
];
